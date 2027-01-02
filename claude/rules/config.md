---
paths:
  - "**/package.json"
  - "**/tsconfig*.json"
  - "**/.github/workflows/*.{yml,yaml}"
---

# Config

- New config copies the sibling repos' file and drops only what this repo can't resolve. A deviation is a proposal, a CI gate included.
- No option that restates a default: TypeScript 6 is `strict` already.
- A published package has `engines` only when people run it as a tool, such as `kirbyup` or `nitro-test-utils`; an imported library has none, even with a CLI beside it.
