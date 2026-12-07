# Release Notes

Release notes go on the GitHub release page of a minor or major release, above the changelog the release workflow generated. The changelog already lists every commit; the notes pick the few changes a user upgrades for or has to act on. A patch release keeps the generated changelog alone.

Before the first draft, read the prose of one or both exemplars – `gh release view <tag> -R <repo> --json body -q .body | sed '/^## 👉 Changelog/q'` – for their voice and for what they chose to tell:

- `nuxt/nuxt` `v4.7.0` – a framework's scale, every section below.
- `johannschopplich/nitro-test-utils` `v4.0.0` – a library's scale: opening, three highlights, upgrading.

Two parts are firm: the Opening and the Steps. The sections are a direction – their names, order, heading levels, and emoji, and how much each highlight carries. Take the ones this release has material for, merge two in a small release, and let a release with its own story tell it.

## Opening

The first lines carry what the reader must not miss: a break most users hit, a security fix to upgrade for, or a major's theme with its migration guide link. The tag already names the version and its kind, so the opening starts on what they mean for the reader, and a release without such news opens on its first highlight.

## Sections

Nuxt's sections, in its order:

- **📣 Some News**: news beyond the code, such as a companion release, an end of life, or a preview to try.
- **Highlights**, one H3 each, headed as [Headings](../SKILL.md#headings) forms them.
- **🧰 For Module Authors**, or whichever second audience the release has, as bullets.
- **🛠️ And More**, one line per smaller feature whose changelog line leaves out what the user gains.
- **🩹 Fixes**, for a fix many users waited for or a contributor made, with their name.
- **🔒 Security**, one bullet per advisory: its title in bold, the GHSA link, the severity, who is affected. An `[!IMPORTANT]` callout holds what the upgrade leaves to the user, such as purging a cache.
- **⚠️ Heads-Up**, one bullet per change in a minor that breaks or surprises: the change as a bold claim, then the action in a sentence. A major's breaks live in its migration guide; the opening, or a highlight with a diff, names the ones most users hit.
- **✅ Upgrading**, where it holds more than the install command: changed version floors in a `[!NOTE]`, the migration guide link with what else it covers, a step such as deduping the lockfile.

A release with more than highlights and Upgrading groups its sections under H2s, such as `## 👀 Highlights` and `## ⚠️ Heads-Up`, with each highlight an H3; a smaller one sets them all at H3.

## Highlights

A highlight is a change a user upgrades for: a new capability, a visible change, a measured speed-up, a preview to try. Order them by how many users each reaches. Each opens on what the user can do now, with its PR in parentheses where there is one: "Any value in `runtimeConfig` can now be a [Standard Schema](https://standardschema.dev) ([#36905](…))". Then, as the change has them:

- **The smallest example** of its shape, or a diff block for code the user changes. A speed-up shows a table of before, after, and the bold difference, with a bullet per change behind it.
- **What happens then,** as behavior the user sees: "if anything is missing or invalid, the server doesn't start, and you get one error listing all of it."
- **The switch, named exactly:** "Turn them off with `experimental.templateDiagnostics: false`."
- **A screenshot** where the change is something the user sees.
- **The docs link** to close it: "👉 Read the [WebMCP guide](…)."

An experimental feature carries a `[!CAUTION]` that says where to try it: "Please try it on a branch, not in production."

## Voice

- **"You" for the reader, contractions welcome** – this overrides Wording: "There's no config to change. Just add `nitro` to your dependencies."
- **Credit inline** to every contributor besides the maintainer: "thanks to [@atinux](…), [#37194](…)". Someone who shaped a feature gets a closing line: "Thank you, Sarah! 💚"
- **Warmth in asks and thanks,** each carrying a fact: "If something breaks for you (and it might), please [open an issue](…) and mention Nitro v3. ❤️" Emoji sit in headings, before the docs link, and at the end of such a line.
- **Every bullet follows [Changelog Entries](changelog.md);** a highlight carries its example on top.

## Steps

1. **Collect.** Read the generated changelog (`gh release view <tag> --json body -q .body`), the commits in its compare range, and the migration guide's section for this version. Done when every change has a verdict: told in the notes, or left to its changelog line.
2. **Draft**, every identifier, example, and number checked against the released source. Done when every claim has its number, identifier, or link, and every section tells something its changelog lines do not.
3. **Publish** after the user's go: the notes, then `## 👉 Changelog`, then the generated changelog as it stands, with `gh release edit <tag> --notes-file <file>`.
