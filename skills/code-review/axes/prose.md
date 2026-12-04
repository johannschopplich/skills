# Prose Axis

Judge the changed Markdown on the `Prose files:` line of your prompt. Done when every touched paragraph has **keep**, **cut**, or **rewrite**, with every fact a cut would lose named.

Sources, by file; name a missing one in `note` and carry on:

- A skill's Markdown, `AGENTS.md`, `CLAUDE.md`, or a rule: `~/.agents/skills/writing-for-agents/SKILL.md` and `~/.claude/rules/agent-docs.md`, plus `~/.agents/skills/writing-agents-md/SKILL.md` for an `AGENTS.md` or `CLAUDE.md`.
- `GLOSSARY.md` or an ADR: `~/.agents/skills/domain-modeling/SKILL.md`.
- Any other doc, README, or changelog: `~/.agents/skills/writing-docs/SKILL.md`.
- The repo's own `AGENTS.md` lines on docs; they beat the skills.

Judge each hunk against the diff's old side. A hunk worse than the old text, or longer without gain, is a finding whose fix is the old text. A rewrite that drops a fact the reader needs got worse, and so did one that states something the code or the repo contradicts – both are major; everything else is minor at most.
