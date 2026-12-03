# The new Soup website

A static, data-driven project catalogue for the Soup frontend selection task.

[Live demo of the expanded catalogue](https://souplanding-omega.vercel.app/)

## Build the submission

With Node.js 24+ and Python 3 installed, run this command from a fresh checkout.

```sh
npm ci && npm run package:submission
```

This creates `dist.zip`, with `index.html` and the unchanged supplied `site.json` at its root. No backend or rewrite rules are required. To preview:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/submission
```

Open <http://127.0.0.1:8000/>. For the expanded site development experience, `npm run dev` starts Vite on port 3113; `npm run build` produces `dist/client`.

## Checks

```sh
npm run test:contest
npm run typecheck
npm run lint
npm run test:browser:submission
node scripts/verify-submission-browser.mjs --root dist/submission --budget-only  # dense UTF-8 transfer budgets
node scripts/verify-submission-browser.mjs --root dist/submission --intro-only  # nonblocking pixel entrance
npm run test:browser
npm run test:lighthouse  # after build; Lighthouse 13.6.0, production-like local server
npm run test:lighthouse -- --strict  # after build:submission; uncompressed contest assets
```

Browser tests require a local Chromium/Chrome installation; use `CHROME_BIN` to override its path.

The Vite catalogue compiles the existing React components against pinned `preact/compat` to reduce uncompressed transfer; the legacy Astro app still uses React. The strict catalogue uses local, pre-generated Latin font subsets for normal datasets. When `site.json` exceeds 1.2 MB, it retains system fonts for the visit rather than consuming the remaining transfer budget. The expanded site retains the original Fontsource fonts. The budget test covers formatted UTF-8 JSON with 40 projects and 16 features each, including every bounded list and text field. The optional maintenance script `scripts/subset-contest-fonts.py` regenerates the subsets and checks their coverage, glyph outlines and advances; it requires FontTools 4.59.2 with WOFF2 support, not needed for the normal build.

## Design notes

I designed for visitors outside IT first, and engineers seeking technical detail second. The home page introduces the company and immediately presents every project with its purpose, audience and availability. Individual pages keep the supplied detail, relationships, links and commands. The pixel-art wordmark, Kazakh ornaments, warm palette, square geometry, local fonts and product colours preserve Soup's visual identity. The unfiltered catalogue adapts to one to forty projects, with filters for larger catalogues. Below it, compact evidence, a selectable one-plane-per-tool portfolio and practical examples follow a Bun-inspired information sequence. The header exposes English, Simplified Chinese, Arabic and Kazakh. Themes follow system settings; motion respects reduced motion.

The compiled app reads `./site.json` at runtime. The submission uses the unchanged original JSON and a strict schema marker that ignores fields outside the contest contract. The expanded local site composes additional data for the existing product illustrations, documentation archive, team, statistics and game; optional content is never inferred from project names. Route-specific artwork loads on demand. Heavy effects and the world load on interaction. Both builds share the same frontend and compiled assets.

Next I would validate first-screen understanding with non-technical readers and measure the final design across browser engines. AI tools helped adapt the existing code and artwork, refine explanations, write tests, and review the implementation.

See [extended implementation notes](docs/soup/showcase-guide.md), [provenance](docs/soup/showcase-provenance.md) and the [previous Astro landing](docs/soup/legacy-readme.md).
