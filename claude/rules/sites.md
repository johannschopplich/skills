---
paths:
  - "**/src/styles/**/*.css"
  - "**/app/assets/**/*.css"
  - "**/prose*.css"
  - "**/site/{snippets,templates}/**/*.php"
---

# Sites

- The base `prose.css` is byte-identical across the Kirby sites (`~/Projects/*/src/styles/base/prose.css`) and, in a version of its own, across the Nuxt sites (`~/Projects/*/app/assets/*/prose.css`). A change goes into every copy, one site's needs into `src/styles/components/prose.css` or `prose-overrides.css`.
- An unused entry in a shared base file, config, or theme stays while a sibling carries it.
- A recurring gap takes the spacing token that has its role; a one-off position may take a free rem value.
