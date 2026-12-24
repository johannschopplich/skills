---
name: dependencies
description: Upgrade a repo's Node dependencies with taze. Use when asked to upgrade dependencies, or when pnpm's release-age or trust gate blocks an install.
---

# Dependencies

1. `npx taze major -w -r -x typescript --ignore-paths '{vendor,site/plugins}/**'` – TypeScript stays on 6 while typescript-eslint or vue-tsc doesn't support 7. A plugin the repo tracks in `site/plugins/` gets its own `npx taze major -w -x typescript` from its folder.
2. Delete every `node_modules` and `pnpm-lock.yaml` in the repo, then `pnpm install` and `pnpm dedupe`.
3. Run lint, typecheck, and tests; done when they pass, or when a break a major bump caused is fixed or raised to the user.

A release that `trustPolicy` or `minimumReleaseAge` blocks is never pinned or held back with an override. Diff its tarball against the last trusted version and compare its publisher and provenance; when it holds up, add the exact version to `trustPolicyExclude` or `minimumReleaseAgeExclude` and keep the caret range; when it doesn't, stop and raise it to the user. `minimumReleaseAgeExcludePrune: true` stays even with no excludes left – `@antfu/eslint-config` lints it.

Composer stays `composer update`.
