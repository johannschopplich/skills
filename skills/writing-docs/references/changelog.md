# Changelog Entries

An entry is for the user who upgrades: what they notice, and what they do about it.

- **Symptom, then fix.** "Changed plugin asset extension from `.mjs` to `.js` for better compatibility" becomes "Some hosts serve `.mjs` files with the wrong MIME type, so the browser refused to load Copilot's AI library and generation failed. The plugin now ships its scripts as `.js`."
- **A fix says before and after once.** "The view button now fills a blocks field with an Anthropic model. Before, Anthropic rejected the request as soon as a blocks field was among the selected fields." becomes "The view button no longer fails with an Anthropic model when a blocks field is among the selected fields." A second sentence carries a fact the first lacks: the cause, the condition, damage the user has to check for, or what the user does now.
- **A feature says what is there now.** "Files you attach show as tags below the prompt. The tags replace the counter on the attachment button and the **Clear** button." becomes "Files you attach show as tags below the prompt." The earlier state takes a clause at most ("not only the published page"), and a sentence where the user has to act on the difference.
- **A dependency becomes the user's action.** "Talks to Kirby Copilot through its versioned plugin API" becomes "Update Kirby Copilot to v3.9.0 or later to keep translating with AI."
- **Internal work appears through what the user notices.** "Externalized the ModelFusion library" becomes "A smaller initial Panel bundle loads the Panel faster." A migration between internal libraries with no visible effect is no entry.
- **Detail lives in the docs.** An entry links to the page instead of carrying a code block, an option beyond the one it introduces, a caveat the user doesn't act on, or a closing line on its benefits.
- **Every line carries a fact.** "Although a minor release, this is a major release in terms of features!" and "Many more improvements and bug fixes under the hood" go.
- **A change few upgraders meet** usually gets no entry: a fix to a bug the same or the previous release introduced, or a change to an input the docs never offered, such as an undocumented option. A bug that shipped long enough to be hit, or one that exposed data, keeps its line.
- **Trimming old entries:** superseded details and facts that are no longer true go; the rest stays as it shipped.
