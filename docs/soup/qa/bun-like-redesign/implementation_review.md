# Implementation review — Soup portfolio redesign

Baseline: `391e071` (includes prior work and QA artifacts). No upstream push or deployment.

## Goldfish findings and dispositions

All seven independent concept lenses completed. Three fresh implementation reviewers then checked the diff, runtime contract and visual evidence. The following actionable findings were resolved:

- **Blocker, data identity:** portfolio heading now interpolates the current runtime company name; strict/expanded replacement fixtures assert it. No invented product relationship or demonstration is inferred from IDs.
- **Major, evidence:** user requested less text. Facts and benchmarks show numbers and short supplied labels; complete original context, measurement scope (when validated), paper and validation links are available in a closed native disclosure. The actual project details remain reachable.
- **Major, product relationships:** one plane per supplied record for catalogues of two to four; explicit expanded module action labels and core parent relation link, no runtime pipeline implication. Other catalogues keep the complete catalogue.
- **Major, keyboard and mobile navigation:** language picker closes an open menu only on pointer interaction or selection, not by receiving Tab focus. Mobile product marks fit the existing 32px track. The selected panel is a predictable keyboard stop.
- **Major, resources:** archive state is separate from Research/Documentation/Website category; safe external fallback, no duplicate project cards or invented dates. Source text retains its own language direction.
- **Major, layout/motion:** fixed inherited status-note flex expansion and aligned stack leaders to the actual layer coordinates. Reduced-motion subtree has no transitions or animation. Evidence figures align at the top of their columns.
- **Minor, localization:** four supported locales across header, footer, URL and storage; invalid query/storage falls back to English, Back/Forward synchronizes the current selection. Legacy locale registry untouched.
- **Minor, tests/docs:** updated obsolete 52-language/index/looping-workflow assertions to current behavior, documented the new architecture, retained the data, transfer, and routing checks. Updated the pre-existing stale cross-browser Docs search selector to its current intro placement and separated the search and library-browse checks.

## Verified invariants

- `Hero` function byte-identical to baseline; SHA-256 `535d606ec5f7e6006c5ebf87edb097dadce7893db8627ffb03b2eac2c9e433c9`.
- Baseline and after screenshot crops matched exactly for dark/light at 1285, 1920 and 360 px. The crop excludes the intentionally changed header and below-hero catalogue; used y=77..687 on desktop and y=64..620 on mobile, excluding the scrollbar.
- Original and staged `site.json` SHA-256: `92e92947bbb25287078056efe1f70ce3189ddaf14440d6ccfba26d35ec795e7a`. Legacy source/translation resources unchanged.
- Screenshots: [hero before](hero-before-dark.png), [hero after](hero-after-dark.png), [catalogue](catalogue-dark.png), [concise evidence](evidence-dark.png), [dark stack](portfolio-dark.png), [light stack](portfolio-light.png), [mobile stack](portfolio-mobile.png), [resources](resources-dark.png).

## Verification results

- `npm run test:contest`, `npm run typecheck`, `npm run lint`: passed.
- `npm run package:submission`: passed, archive `dist.zip` 1,987,432 bytes; strict static assets and unchanged input verified.
- `npm run test:browser -- --portfolio-only`: dark/light × 1440/768/360/320 px, all layer selections, source action, keyboard, reduced motion, collapsed evidence, menu, Arabic, invalid locale and history checks; no remote requests or browser exceptions.
- `npm run test:browser -- --home-story-only`: desktop/mobile theme and carousel checks passed; screenshots recorded.
- `npm run test:browser`: complete expanded browser suite passed, including 18/40-record fixtures, all four languages, product examples, Docs/About, clipboard, chart, route, keyboard and theme checks.
- `npm run test:browser:submission`: passed for original, sparse, one, stress, 40, same-ID replacement, dense 40 and injected unknown fields. Desktop catalogue cards 451/451/409/409 px; first-screen 1440px catalogue y=698. Actual initial transfer about 562 KB, dense-forty fixture 1,466,247 bytes (below 1,500,000 limit). No heavyweight cold resources or external requests.
- Firefox 161.0 and WebKitGTK 2.54.3: functional cross-browser checks passed at 360 and 1440 px, including native inputs, navigation, theme, each project's examples, About, documentation search and anchors, missing routes, WebGL game/exit. The obsolete pre-redesign search selector was corrected and both updated suites rerun to exit 0.
