#!/usr/bin/env node
// PreToolUse hook on Bash.
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import process from 'node:process'
import { readHookInput } from './hook-input.mjs'
import { findGitPushes, isNoOpPush, parseCommands, pushRefspecs } from './shell-commands.mjs'

const EXEMPTION = /^#\s*no-review:\s*\S/
const ALL_BRANCH_FLAGS = new Set(['--all', '--branches', '--mirror'])

const input = await readHookInput()
const command = String(input.tool_input?.command ?? '')
const cwd = input.cwd ?? process.cwd()
const { commands, comments } = parseCommands(command)
const pushes = findGitPushes(commands, cwd)
if (pushes.length === 0)
  process.exit(0)

// The hook sees the refs before the call runs, so a commit or rebase chained ahead of the push would go out unchecked.
if (findGitPushes(commands.slice(0, 1), cwd).length === 0 || commands.slice(1).some(({ isPiped }) => !isPiped))
  deny('Run `git push` as its own Bash call, with nothing chained before or after it but an output filter.')

const closingComment = comments.at(-1) ?? ''
if (EXEMPTION.test(closingComment) && command.trimEnd().endsWith(closingComment.trimEnd()))
  process.exit(0)

// The hook can't expand a variable, so `git -C "$REPO"` points nowhere and would find no branch to check.
const directoriesWithoutRepo = pushes.map(({ directory }) => directory).filter(directory => !git(directory, 'rev-parse', '--git-dir'))
if (directoriesWithoutRepo.length > 0)
  deny(`No repo found at ${directoriesWithoutRepo.join(', ')} – a \`git -C\` path must be literal.`)

const unreviewedBranches = pushes
  .flatMap(({ directory, args }) => pushedBranches(directory, args).map(branch => ({ directory, branch })))
  .filter(({ directory, branch }) => !isReviewed(directory, branch))
if (unreviewedBranches.length > 0)
  deny(`No /code-review record covers ${unreviewedBranches.map(({ branch }) => branch).join(', ')} at its tip. Run /code-review first, or, for an exemption CLAUDE.md lists, end the push command with \`# no-review: <exemption>\`.`)

function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
  }))
  process.exit(0)
}

// `--tags` alone sends no branch; a source that isn't a local branch is checked under its own name, which has no record.
function pushedBranches(directory, args) {
  if (isNoOpPush(args))
    return []
  if (args.some(arg => ALL_BRANCH_FLAGS.has(arg)))
    return git(directory, 'for-each-ref', '--format=%(refname:lstrip=2)', 'refs/heads').split('\n').filter(Boolean)
  const refspecs = pushRefspecs(args)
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

// A branch is reviewed when its record names its tip, or when its whole diff is the recorded one's patch after a rebase or a fold.
function isReviewed(directory, branch) {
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
