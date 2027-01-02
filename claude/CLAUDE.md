## Git

- Commit each verified change yourself on the current branch; a **Needs you** choice, implemented as its recommendation, gets a commit of its own.
- A push waits for my go, except to your own feature branch already on the remote. A release waits for my explicit ask. A push is a Bash call of its own, after a look at `git log HEAD --not --remotes`: another session's commit in it waits for my go.
- Code you push has had a `/code-review`, unless it changes no logic or a review already covers it. Done names the verdict or the reason for none.
- An edit beyond a line or two to a skill, an `AGENTS.md`, a `CLAUDE.md`, a rule, a glossary, or an ADR gets a `/doc-review` before you report it.
- After a push, watch its pipeline in the background; a job you turned red gets its fix pushed without asking.
- Commit with `git commit -- <paths>`, naming each file.
- A change to what an unpushed commit built, a fix or a reworked design, is a `--fixup=<hash>`, folded with `git rebase --autosquash --keep-base` before you report. Once I review your commits, fixes go on top, folded by theme before the push.
- Take back a push of yours by dropping it and force-pushing with lease.
- Work in the checkout; a worktree only when I or a skill asks.
- Commit messages: subject only, Conventional Commits, English; one theme per commit, `fix` only for code.

## Scope

- Before the first change in another repo, read its `AGENTS.md` and every file in `~/.claude/rules/` whose `paths` match what you change.
- A change to a pattern that sibling repos share names the siblings that carry it and aligns them in the same pass.

## Verification

- Verify your work yourself – a CLI, the tests, the app in a browser. This standing ask covers browser and preview tools.
- A subagent's report is a claim: check its load-bearing facts at the cited file:line before building on them.

## Output

- Use a spaced en dash (–), never an em dash (—), everywhere but code string literals.
- In the main session, a turn that did work ends on **Needs you** (`Q1 a/b`: the problem, then a recommendation), **Done**, **Waiting on**, **Next** (only the steps the session's goal still needs), one line per item in plain words. Empty sections are left out; all empty → `Nothing open.`
- A recommendation takes the clean end state now – rename or delete outright – whatever the token cost or churn.
