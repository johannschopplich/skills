#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import process from 'node:process'
import { readHookInput } from './hook-input.mjs'

// A push the hook can check: alone, with an optional `-C <path>`, options, refspecs, and an exemption comment.
const OWN_CALL_PUSH = /^git(?:[ \t]+-C[ \t]+(?<quote>["']?)(?<directory>[^\s"';&|<>`()#]+)\k<quote>)?[ \t]+push(?<argText>(?:[ \t]+[^\s;&|<>`$()#]+)*)[ \t]*(?<exemption>#[ \t]*no-review:[ \t]*\S.*)?$/
// A push at a command's start. Accepted gaps include a push behind another command (`sh -c`, `env`), through a git alias, or
// behind a long option with a separate value (`--git-dir x`) goes unchecked, and a quoted `git push <args>` after a
// separator or backtick is denied.
const ANY_PUSH = /(?:^|[;&|(`\n])\s*(?:\w+=\S*\s+)*git(?:\s+(?:-[Cc]\s+\S+|-{1,2}\w[\w-]*(?:=\S*)?))*\s+push(?=\s|$)/
const NO_OP_FLAGS = new Set(['--delete', '-d', '--dry-run', '-n'])
const OPTIONS_WITH_VALUE = new Set(['-o', '--push-option', '--repo', '--receive-pack', '--exec', '--recurse-submodules'])
const ALL_BRANCH_FLAGS = new Set(['--all', '--branches', '--mirror'])

const input = await readHookInput()
const command = String(input.tool_input?.command ?? '').trim()
const cwd = input.cwd ?? process.cwd()

// The hook sees the refs before the call runs, so a commit or rebase chained ahead would go out unchecked.
const push = command.match(OWN_CALL_PUSH)
if (!push) {
  if (ANY_PUSH.test(command))
    deny('Run `git push` as its own Bash call, in this form only: `git [-C <path>] push [<options>] [<remote> <refspec>…] [# no-review: <exemption>]`.')
  process.exit(0)
}

const { directory: directoryArg = '.', argText, exemption } = push.groups
if (exemption)
  process.exit(0)

// The hook can't expand a variable, so `git -C "$REPO"` points nowhere and would find no branch to check.
const directory = resolve(cwd, directoryArg.replace(/^~(?=\/|$)/, homedir()))
if (!git(directory, 'rev-parse', '--git-dir'))
  deny(`No repo found at ${directory} – a \`git -C\` path must be literal.`)

const unreviewedBranches = pushedBranches(argText.trim().split(/\s+/).filter(Boolean)).filter(branch => !isReviewed(branch))
if (unreviewedBranches.length > 0)
  deny(`No /code-review record covers ${unreviewedBranches.join(', ')} at its tip. Run /code-review first, or, for an exemption CLAUDE.md lists, end the push command with \`# no-review: <exemption>\`.`)

function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
  }))
  process.exit(0)
}

// A source other than a local branch or a tag finds no record.
function pushedBranches(args) {
  const [, ...refspecs] = args.filter((arg, index) => !arg.startsWith('-') && !OPTIONS_WITH_VALUE.has(args[index - 1]))
  if (args.some(arg => NO_OP_FLAGS.has(arg)) || (refspecs.length > 0 && refspecs.every(refspec => refspec.startsWith(':'))))
    return []
  if (args.some(arg => ALL_BRANCH_FLAGS.has(arg)))
    return git(directory, 'for-each-ref', '--format=%(refname:lstrip=2)', 'refs/heads').split('\n').filter(Boolean)
  if (refspecs.length === 0) {
    if (args.includes('--tags'))
      return []
    const branch = git(directory, 'symbolic-ref', '--short', '-q', 'HEAD')
    return branch ? [branch] : []
  }
  return refspecs
    .map(refspec => refspec.replace(/^\+/, '').split(':')[0])
    .filter(Boolean)
    .map(source => git(directory, 'rev-parse', '--symbolic-full-name', source).replace(/^refs\/heads\//, '') || source)
    .filter(source => !source.startsWith('refs/tags/'))
}

// A rebase or a fold keeps the recorded patch, so a whole diff matching it counts as reviewed.
function isReviewed(branch) {
  const tip = git(directory, 'rev-parse', `refs/heads/${branch}`)
  if (!tip)
    return false
  const defaultBranch = git(directory, 'symbolic-ref', '--short', 'refs/remotes/origin/HEAD')
    || ['origin/main', 'origin/master'].find(ref => git(directory, 'rev-parse', '--verify', '-q', ref))
  const upstream = git(directory, 'rev-parse', '--abbrev-ref', '--symbolic-full-name', `${branch}@{upstream}`) || defaultBranch
  if (upstream && git(directory, 'rev-list', '--count', `${upstream}..${tip}`) === '0')
    return true
  const records = readRecords(join(resolve(directory, git(directory, 'rev-parse', '--git-common-dir')), 'code-review'))
  // A branch can be reviewed under another name, like a worktree branch fast-forwarded into `main`.
  if ([...records.values()].some(([reviewedHead]) => reviewedHead === tip))
    return true
  const [reviewedHead, reviewedBase] = records.get(branch) ?? []
  if (!reviewedHead)
    return false
  // code-review records its base as the merge-base with the default branch, not the upstream.
  const mergeBase = git(directory, 'merge-base', defaultBranch || upstream, tip)
  const reviewedPatch = reviewedBase && patchId(directory, reviewedBase, reviewedHead)
  return Boolean(reviewedPatch && mergeBase) && reviewedPatch === patchId(directory, mergeBase, tip)
}

// Records sit at `<branch>.txt`, so a branch name with a slash nests them.
function readRecords(recordDirectory) {
  try {
    return new Map(readdirSync(recordDirectory, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile() && entry.name.endsWith('.txt'))
      .map((entry) => {
        const path = join(entry.parentPath, entry.name)
        return [relative(recordDirectory, path).slice(0, -'.txt'.length), readFileSync(path, 'utf8').trim().split('\n')]
      }))
  }
  catch {
    return new Map()
  }
}

function git(directory, ...args) {
  try {
    return execFileSync('git', ['-C', directory, ...args], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  }
  catch {
    return ''
  }
}

function patchId(directory, from, to) {
  try {
    const diff = execFileSync('git', ['-C', directory, 'diff', '--no-color', '--no-ext-diff', from, to], { maxBuffer: 256 * 1024 * 1024 })
    return execFileSync('git', ['-C', directory, 'patch-id', '--stable'], { input: diff }).toString().split(' ')[0] || null
  }
  catch {
    return null
  }
}
