# Lighthouse audit — 2026-12-02 (Asia/Almaty)

The baseline was the committed and pushed redesign (`3836193`). The same Lighthouse 13.6.0 release was used for the before/after audit. Chrome stable, local expanded build, standard simulated mobile and desktop presets, cold runs. These are lab measurements, not live field data or a claim about every network/device.

## Production-like audit

`npm run build && npm run test:lighthouse` reproduces the results. The audit's local static server uses precompressed Brotli/gzip, immutable cache headers on hashed assets, and no-cache on HTML/data. The existing Vercel preview's JS asset was independently verified via authorized `vercel curl`: HTTP 200, `Content-Encoding: br`, `Cache-Control: public, max-age=31536000, immutable`. Vercel Preview is protected, so the Lighthouse numbers are from a production-like local build rather than a public live Lighthouse run.

| Surface          | Performance | Accessibility | Best practices | SEO |    LCP |
| ---------------- | ----------: | ------------: | -------------: | --: | -----: |
| Desktop homepage |         100 |           100 |            100 | 100 | 0.62 s |
| Mobile homepage  |          97 |           100 |            100 | 100 | 2.64 s |
| Mobile Soup CLI  |          96 |           100 |            100 | 100 | 2.78 s |

Full local numbers are in `summary.json`. A plain, uncompressed Python static server is not representative of Vercel; the before/after raw-server results are preserved separately in `raw-server-comparison.json` rather than conflating the two serving modes.

## Changes

- Prepare the expanded runtime parser and direct-route code in parallel with the actual JSON request. Commit the supplied core data without waiting for unrelated homepage quickstart/resource modules. Do not mount the closing teaser/footer until the optional home content is resolved, so the footer game cannot start and then shift. The new browser test deliberately stalls HomeStory: red on the redesign baseline, green on the optimized build.
- Supply a generic initial meta description and replace it with the current runtime company/project facts, not a hardcoded Soup description for replacement catalogues.
- Increase carousel marker hit areas to at least 24px, and adjust light-theme decorative YAML keyword contrast. No hero markup, appearance, or content changes; its function remains byte-identical to `3836193`.
- Keep `site.json` pristine, static offline route behavior, layout, and existing product interactions.

Reports are repeatable with `npm run test:lighthouse`; detailed JSON is generated in ignored `dist/lighthouse/` by default. `LIGHTHOUSE_OUTPUT` can select another directory. The CLI is pinned but not a runtime dependency.
