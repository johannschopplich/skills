---
name: code-review
description: Review a diff or branch in fresh contexts along six axes – standards, spec, prose, comments, tests, correctness – refute every finding, and end on a ship, fix, or incomplete verdict. Use when asked to review or debloat the user's own changes or a branch; a teammate's MR or PR goes through mr-shepherd.
argument-hint: "[fixed point: sha, branch, or HEAD for uncommitted] [spec: ticket URL or path]"
---

# Code Review

The review reports; fixing belongs to the caller, except in Own Work.

## Run

Every command runs in the repo or worktree root.

1. **Pin the diff.** `head` is `git rev-parse HEAD`; report dir: `$TMPDIR/code-review-<short head sha>/`. Without an argument, `git fetch` first. The fixed point, first match:

   | Argument | Fixed point |
   |---|---|
   | `HEAD` | `HEAD` – the diff is the uncommitted changes, untracked files included, index untouched |
   | a sha or branch | the argument |
   | none, and the branch's record (step 5) holds the current merge-base and a head that still resolves | the recorded head, with `compare: 'trees'` |
   | none | the merge-base with the default branch's remote |

   On the recorded head with no spec argument, drop `spec` from `axes` and say in `context` that the diff is only the delta since the recorded review. A bad ref or an empty diff ends the run with one line.
2. **Find the spec.** The argument; else a ticket linked from the commits, the branch name, or the MR; else a spec file under `.scratch/`, `docs/`, or `specs/` matching the branch or feature; else none. Fetch a tracker ticket with its comments into `<report dir>/ticket.md` and pass that path. A failed fetch is no spec; carry on.
3. **Run the deterministic checks.** Run the repo's format check, lint, typecheck, and test scripts, with full output to `<report dir>/checks.txt`. Mark each check `✓`, `✗`, or `–` (no script); the axes never see them. Then `node <this skill's dir>/scripts/added-comments.mjs <fixed point> [--trees] > <report dir>/added-comments.txt`.
4. **Run the axes.** Workflow tool with `script` set to the text of `<this skill's dir>/code-review.workflow.js`; it refuses the file as `scriptPath`. Its `args`: `skillDir`, `repo` (absolute root), `base` (the fixed point), `head`, `spec`, `proseFiles` (the diff's changed `.md` and `.mdx` files), `commentsFile`, `reportDir`, and:
   - `compare` – `'merge-base'` unless step 1 or Own Work set `'trees'`
   - `redChecks` – checks red on changed files, tests red anywhere
   - `axes` – optional, an array
   - `context` – what the diff can't show (whose code it is, product decisions already accepted)

   Without the Workflow tool: one Agent per axis in a single message, each started with a fresh context window, with the script's prompts, then one skeptic per axis with findings or comment keeps, the verdicts merged as the script's `refuteAxis` merges them, and the verdict per Report.
   Wait for the workflow, or every fallback Agent, to return – an axis still running is pending, not empty – then write the result to `<report dir>/verdicts.json`.
5. **Record.** Only for a run whose fixed point is the merge-base with the default branch's remote or the recorded head, that covered every axis (`spec` and `prose` optional – they need their input), ended on a verdict other than `incomplete`, and ran on a branch, never a detached HEAD. Then overwrite `$(git rev-parse --git-common-dir)/code-review/<branch>.txt` with the reviewed head SHA and its merge-base, one per line; `mkdir -p` the parent. The push hook in `claude/hooks/review-before-push.mjs` reads this file, so its path and two lines stay as they are.
6. **Report.**

Review at boundaries – a finished slice, an MR, a release – and pass `axes` for a subset (a comment-only commit: `['comments']`).

## Report

Write `<report dir>/report.md`:

```
code-review <verdict> · <base>..<head> · <N> findings (<H> blocker/major) · <R> refuted
checks: lint ✗ · … · axes: spec – (no spec) · comments ✓ (unrefuted) · …
### [Standards](standards.md)
- ST3 [major · high · confirmed] `path/file.ts:42` – one-sentence finding. Fix: the change. (single)
note: <axis note>
…
nits: comments 14 (CM8, CM11, …) · refuted: SP2, TS4 – reasons in verdicts.json
PM: <each axis's PM: line>
```

Axes in the workflow's order. A `CK` finding is a keep its skeptic refuted. An axis whose skeptic failed is `(unrefuted)`, its findings `plausible`. Axes stay separate: a finding never moves to another axis or gets reranked against one.

Chat, shaped like `push-right`'s brief:

- **In a brief** – one line: `**Review** <verdict> → re-review <verdict> · <N> findings, <R> refuted · <report dir>/report.md`, the re-review only after Own Work.
- **Report only** – verdict, range, red checks; per axis, a line per blocker, major, and minor finding; nit and refuted counts; the path.

Verdict: `incomplete` when an axis returned nothing or was unknown – name it; else `fix` when a blocker or major survives or `redChecks` holds a check; else `ship`.

## Own Work

When the diff is the user's own branch and nobody asked for the report alone, call the Skill tool with "push-right", then fix what the review confirmed; its hard failures here are step 1's bad ref and empty diff.

- **Weigh.** Before a fix adds a guard, a state, or a message, name who would miss it: the user and their situation, as in "a developer whose browser blocks site data". Its Done line carries that name. A fix for a situation no user or attacker can reach, or only through a chain of rare steps, has nobody to name and costs more than the risk it removes.
- **Decide.** A finding that is only `plausible`, or whose fix costs more than the risk it removes, is a Decision when it is a blocker or major, else its line in `report.md` ends on `not applied: <reason>`.
- **Land.** A fix folds into the unpushed commit it corrects; a pushed commit, or one the user has reviewed, gets a new commit on top. A `choice` is always a commit of its own. A fold that would rewrite a commit this run neither reviewed nor made goes on the tray.
- **Re-review once**, over the fixes: report dir suffixed `-re-review`, `axes` without `spec`, and `compare: 'trees'` from the first review's head with the `context` "this diff is only the fixes for the previous review; judge only what it changes, and report a hunk that leaves the code worse than its old side even when it is right on its own"; for edits in place, `HEAD` without that `context`. Fix or undo what it confirms, without a third round.
- **Record.** Where step 5 wrote a record, write the final HEAD into it, unless HEAD carries a commit this run neither reviewed nor made.

End on the push-right brief; when a skill that loaded `push-right` invoked it, return the Review line, Done lines, Decisions, and any fold item instead.
