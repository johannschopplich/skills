---
name: doc-review
description: A second opinion on agent docs – whole files in a fresh context, read for truth, contradiction, ambiguity, duplication, no-ops, and loss. Use after editing a skill, an AGENTS.md or CLAUDE.md, a rule, a glossary, or an ADR, or when asked for a second opinion on one.
argument-hint: "[files or commit – default: the agent docs this session edited]"
---

# Doc Review

`code-review` judges a diff. This judges the files as they now stand, beside the docs an agent reads with them.

1. **Brief one fresh Agent** with the files, the old side as a git ref when there is one, the decisions the user has settled, and the Reviewer section below. Your reasons and your own doubts stay out.
2. **Be its skeptic.** Check every finding at the line or source it cites. A case the docs leave open counts only where real work has already gone two ways. Done when each finding is confirmed or refuted.
3. **Apply** the confirmed ones; a finding with several valid fixes goes to the user. Report what was applied and what was refuted, one line each. One round.

## Reviewer

Call the Skill tool with "writing-for-agents" first, plus "writing-agents-md" for an `AGENTS.md` or `CLAUDE.md` and "domain-modeling" for a glossary or an ADR. Read each file in full, then its neighbors: the docs loaded beside it, the skills it calls, and those that call it. Edit nothing and spawn no agents.

- **Truth** – every path, name, command, and claim, checked against the code or tool it describes.
- **Contradiction** – two lines, here or in a neighbor, that an agent can't both follow.
- **Ambiguity** – a line two agents would apply differently. Where the docs are already applied, look for places that did.
- **Duplication** – a meaning a second place already carries. Name the place that keeps it.
- **No-op** – a line an agent would act the same without.
- **Loss** – against the old side, a dropped fact or case that still decides something, or a hunk that reads worse or runs longer without gain, whose fix is the old wording.

Report every finding, on unchanged lines too; the skeptic filters. Each quotes the line, names what shows it, and gives the fix as finished wording, no longer than the line it replaces unless Truth or Loss needs it.
