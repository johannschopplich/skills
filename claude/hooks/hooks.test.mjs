import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, describe, it } from 'node:test'
import { findGitPushes, isNoOpPush, parseCommands, pushRefspecs } from './shell-commands.mjs'

const hooksDirectory = import.meta.dirname
const temporaryDirectories = []
after(() => temporaryDirectories.forEach(directory => rmSync(directory, { recursive: true, force: true })))

describe('findGitPushes', () => {
  const cases = [
    ['git push', [{ directory: '/repo', args: [] }]],
    ['git -C "my dir" push origin main', [{ directory: '/repo/my dir', args: ['origin', 'main'] }]],
    ['git -C ~/repo push', [{ directory: join(homedir(), 'repo'), args: [] }]],
    ['FOO=1 git --no-pager -c a=b push -u origin feat', [{ directory: '/repo', args: ['-u', 'origin', 'feat'] }]],
    ['git status\ngit push --force-with-lease', [{ directory: '/repo', args: ['--force-with-lease'] }]],
    ['echo "git push" && grep -n "git push" notes.md', []],
    ['cat <<\'EOF\' > notes.md\ngit push\nEOF\necho done', []],
    ['cat <<< x\ngit push\nx', [{ directory: '/repo', args: [] }]],
    ['echo $((1 << 2))\ngit push', [{ directory: '/repo', args: [] }]],
    ['cat<<\'END-X\' > notes.md\ngit push\nEND-X', []],
    ['git push # no-review: rename', [{ directory: '/repo', args: [] }]],
    ['git push origin feat 2>&1 | tail -5', [{ directory: '/repo', args: ['origin', 'feat'] }]],
    ['git push 2>&1 origin other 3>&- > out.log', [{ directory: '/repo', args: ['origin', 'other'] }]],
    ['git push \\\n  origin feat > /dev/null', [{ directory: '/repo', args: ['origin', 'feat'] }]],
  ]
  for (const [command, expected] of cases)
    it(`finds ${expected.length} push${expected.length === 1 ? '' : 'es'} in ${JSON.stringify(command)}`, () => assert.deepEqual(findGitPushes(parseCommands(command).commands, '/repo'), expected))
})

describe('parseCommands', () => {
  it('marks a filter after a pipe as piped', () => assert.deepEqual(
    parseCommands('git push 2>&1 |& tail -5 || echo failed && echo ok').commands.map(({ isPiped }) => isPiped),
    [false, true, false, false],
  ))
})

describe('pushRefspecs', () => {
  it('skips the values of push options', () => assert.deepEqual(pushRefspecs(['-o', 'ci.skip', 'origin', 'feat']), ['feat']))
})

describe('isNoOpPush', () => {
  it('counts deletions and dry runs only', () => {
    assert.equal(isNoOpPush([]), false)
    assert.equal(isNoOpPush(['--force-with-lease']), false)
    assert.equal(isNoOpPush(['origin', ':feat']), true)
    assert.equal(isNoOpPush(['origin', ':old', 'feat']), false)
    assert.equal(isNoOpPush(['--dry-run']), true)
  })
})

describe('status-block', () => {
  const toolTurnTranscriptPath = writeTranscript([
    { type: 'user', message: { content: 'do it' } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: '1', name: 'Bash', input: {} }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: '1', content: 'ok' }] } },
  ])
  const answerOnlyTranscriptPath = writeTranscript([{ type: 'user', message: { content: 'why?' } }])
  const metaRowTranscriptPath = writeTranscript([
    { type: 'user', message: { content: 'do it' } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: '1', name: 'Bash', input: {} }] } },
    { type: 'user', isMeta: true, message: { content: 'skill body' } },
  ])
  const cases = [
    ['a working turn ending on Nothing open', toolTurnTranscriptPath, 'Pushed.\n\nNothing open.', false],
    ['a working turn followed by an isMeta user row', metaRowTranscriptPath, 'All done.', true],
    ['a working turn without the block', toolTurnTranscriptPath, 'All done.', true],
    ['a Needs you question with backticks', toolTurnTranscriptPath, '**Needs you**\n- Q1 a/b: Push `x`? Recommendation a.', true],
    ['a working turn naming a heading mid-sentence', toolTurnTranscriptPath, 'Left it **Done** in the tracker.', true],
    ['a working turn with the block', toolTurnTranscriptPath, 'Text\n\n**Done**\n- Fixed it.', false],
    ['an answer without tools', answerOnlyTranscriptPath, 'Because.', false],
    ['a plain Needs you question', toolTurnTranscriptPath, '**Needs you**\n- Q1 a/b: Push the fix now? Recommendation a.', false],
    ['a Needs you question with a path', toolTurnTranscriptPath, '**Needs you**\n- Q1 a/b: Keep ~/Projects/x/y? Recommendation a.', true],
    ['a skill brief table and tray', toolTurnTranscriptPath, '**Needs you** · `Q1 a, ship 1`\n| Q1 a | `x` | b |\n- 1. `push 3 commits to feat/x`', false],
  ]
  for (const [name, transcriptPath, message, isBlocked] of cases) {
    it(`${isBlocked ? 'blocks' : 'passes'} ${name}`, () => {
      const output = runHook('status-block.mjs', { transcript_path: transcriptPath, stop_hook_active: false, last_assistant_message: message })
      assert.equal(output.includes('"decision":"block"'), isBlocked)
    })
  }
  it('passes a stop with stop_hook_active', () => assert.equal(
    runHook('status-block.mjs', { transcript_path: toolTurnTranscriptPath, stop_hook_active: true, last_assistant_message: 'All done.' }),
    '',
  ))
})

describe('review-before-push', () => {
  const isDenied = (repo, command) => runHook('review-before-push.mjs', { cwd: repo, tool_input: { command } }).includes('"deny"')

  it('denies a push without a record', () => assert.equal(isDenied(createRepo(), 'git push 2>&1 | tail -5'), true))
  it('passes a push only when # no-review: rename closes it', () => {
    const repo = createRepo()
    assert.equal(isDenied(repo, 'git push -u origin feat # no-review: rename'), false)
    assert.equal(isDenied(repo, '# no-review: rename\ngit push -u origin feat'), true)
    assert.equal(isDenied(repo, 'git push -u origin feat # no-review:'), true)
    assert.equal(isDenied(repo, 'git -C "$REPO" push # no-review: rename'), false)
  })
  it('passes a deletion and a tags-only push', () => {
    const repo = createRepo()
    assert.equal(isDenied(repo, 'git push origin --delete feat'), false)
    assert.equal(isDenied(repo, 'git push --tags'), false)
  })
  it('passes a tag pushed by name', () => {
    const repo = createRepo()
    git(repo, 'tag', 'v1')
    assert.equal(isDenied(repo, 'git push origin v1'), false)
  })
  it('denies a branch pushed along with tags', () => assert.equal(isDenied(createRepo(), 'git push origin feat --tags'), true))
  it('passes --all for a recorded branch sharing its name with a tag', () => {
    const repo = createRepo()
    writeRecord(repo)
    git(repo, 'checkout', '-q', '--detach')
    commit(repo, 's.txt', 's')
    git(repo, 'tag', 'feat')
    git(repo, 'checkout', '-q', 'feat')
    assert.equal(isDenied(repo, 'git push --all'), false)
  })
  it('passes a tip recorded under review/feat', () => {
    const repo = createRepo()
    writeRecord(repo, 'review/feat')
    assert.equal(isDenied(repo, 'git push'), false)
  })
  it('denies a push from an unexpanded "$REPO"', () => assert.equal(isDenied(createRepo(), 'git -C "$REPO" push'), true))
  it('passes a chained command without a push', () => assert.equal(isDenied(createRepo(), 'git status && echo ok'), false))
  it('passes an already pushed branch', () => {
    const repo = createRepo()
    git(repo, 'push', '-q', '-u', 'origin', 'feat')
    assert.equal(isDenied(repo, 'git push'), false)
  })
  it('denies a recorded push chained to another command, but not one piped to a filter', () => {
    const repo = createRepo()
    writeRecord(repo)
    assert.equal(isDenied(repo, 'git push 2>&1 | tail -5'), false)
    assert.equal(isDenied(repo, 'git commit --allow-empty -m x && git push'), true)
    assert.equal(isDenied(repo, 'git push && git commit --allow-empty -m x'), true)
    assert.equal(isDenied(repo, 'git commit --allow-empty -m x | git push'), true)
    assert.equal(isDenied(repo, 'git commit --allow-empty -m x && git push # no-review: rename'), true)
  })
  it('denies an unrecorded branch other than the checked-out one', () => {
    const repo = createRepo()
    writeRecord(repo)
    git(repo, 'checkout', '-q', '-b', 'other')
    commit(repo, 'o.txt', 'o')
    git(repo, 'checkout', '-q', 'feat')
    assert.equal(isDenied(repo, 'git push'), false)
    assert.equal(isDenied(repo, 'git push origin other'), true)
    assert.equal(isDenied(repo, `git push origin ${git(repo, 'rev-parse', 'other')}:refs/heads/other`), true)
    assert.equal(isDenied(repo, 'git push --all'), true)
  })
  it('passes the same patch after a rebase onto a moved main, and denies a later commit', () => {
    const repo = createRepo()
    writeRecord(repo)
    git(repo, 'push', '-q', '-u', 'origin', 'feat')
    // Without `origin/HEAD`, the merge-base falls back to `origin/main`.
    git(repo, 'remote', 'set-head', 'origin', '--delete')
    git(repo, 'checkout', '-q', 'main')
    commit(repo, 'm.txt', 'main')
    git(repo, 'push', '-q', 'origin', 'main')
    git(repo, 'checkout', '-q', 'feat')
    git(repo, 'rebase', '-q', 'main')
    assert.equal(isDenied(repo, 'git push --force-with-lease'), false)
    commit(repo, 'b.txt', 'b')
    assert.equal(isDenied(repo, `git -C ${repo} push origin feat`), true)
  })
})

function writeTranscript(rows) {
  const path = join(createTemporaryDirectory(), 'transcript.jsonl')
  writeFileSync(path, rows.map(row => JSON.stringify(row)).join('\n'))
  return path
}

function createTemporaryDirectory() {
  const directory = mkdtempSync(join(tmpdir(), 'hooks-test-'))
  temporaryDirectories.push(directory)
  return directory
}

function runHook(file, input) {
  return execFileSync('node', [join(hooksDirectory, file)], { input: JSON.stringify(input) }).toString()
}

function createRepo() {
  const directory = createTemporaryDirectory()
  const remote = join(directory, 'remote.git')
  const repo = join(directory, 'work')
  git(directory, 'init', '-q', '--bare', '-b', 'main', remote)
  git(directory, 'clone', '-q', remote, repo)
  // The patch-id comparison must hold even when the user's diffs are colored.
  git(repo, 'config', 'color.diff', 'always')
  git(repo, 'checkout', '-q', '-b', 'main')
  commit(repo, 'init.txt', 'init')
  git(repo, 'push', '-q', 'origin', 'main')
  git(repo, 'remote', 'set-head', 'origin', 'main')
  git(repo, 'checkout', '-q', '-b', 'feat')
  commit(repo, 'a.txt', 'a')
  return repo
}

function writeRecord(repo, branch = 'feat') {
  const recordPath = join(repo, '.git/code-review', `${branch}.txt`)
  mkdirSync(dirname(recordPath), { recursive: true })
  writeFileSync(recordPath, `${git(repo, 'rev-parse', 'HEAD')}\n${git(repo, 'merge-base', 'origin/main', 'HEAD')}\n`)
}

function git(directory, ...args) {
  return execFileSync('git', ['-C', directory, ...args], { stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim()
}

function commit(repo, file, content) {
  writeFileSync(join(repo, file), content)
  git(repo, 'add', file)
  git(repo, '-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-q', '-m', content)
}
