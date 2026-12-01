# Baseline до EGM remediation

HEAD 6d51662b61c6d00d207094244c68901fadd09ed2; branch feat/soup-landing

## Hashes

- `frontend-kit.zip`: 43f8242e85f45bd9b804f0ed4d6137662576e723dc1d90bbb8c15c8e6f81b7cc
- `contest/public/site.json`: 92e92947bbb25287078056efe1f70ce3189ddaf14440d6ccfba26d35ec795e7a
- `dist.zip`: 701b698ba387566dce0458901f942ec182b5a11bbfb0edb5d59931c5d76e7d3f

## Pre-existing working status

```text
 M .github/workflows/pages.yml
 M .github/workflows/refresh-manual.yml
 M .github/workflows/sync-workstations.yml
 M .gitignore
 M README.md
 M eslint.config.js
 M package.json
 M src/soup/PixelIcon.tsx
 M src/soup/motion/scroll-motion.test.mjs
 M src/soup/motion/scroll-motion.ts
 M src/soup/motion/useScrollMotion.ts
 M vercel.json
?? contest/
?? docs/soup/legacy-readme.md
?? docs/soup/qa/about-editorial/
?? docs/soup/qa/about-motion/
?? docs/soup/qa/egm-full-site-audit-2026-12-01/
?? docs/soup/qa/egm-submission-audit/
?? docs/soup/qa/soup-ascii-background-concept.png
?? docs/superpowers/
?? frontend-kit.zip
?? scripts/package-submission.py
?? scripts/refresh-popularity.py
?? scripts/verify-contest-browser.mjs
?? scripts/verify-submission.mjs
```

См. аудит 2026-12-01: 122/122 tests, build/typecheck/lint PASS, browser stress menu FAIL, normal cold home 1 646 017 bytes, 131 docs, 7 interaction suites PASS. Original assets and code remain in same working tree; no git reset/staging or publish.
