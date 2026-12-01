# Extended Soup website — implementation notes

The extended local/live site shares exactly the same compiled application as the contest submission. Staging restores the original site.json bytes and switches the HTML schema marker to strict, so unlisted data fields cannot activate expanded modules. Dev and the extended build keep the expanded marker.

## Run and build

- `npm ci` (Node.js 24+).
- `npm run dev` — extended local preview at http://127.0.0.1:3113/.
- `npm run build` — extended static files at `dist/client`.
- `npm run package:submission` — build once, stage identical assets with the original supplied JSON in `dist/submission`, then create `dist.zip` (Python 3).
- `npm run test:browser` — extended interactions; `npm run test:browser:submission` — core input contract and cold-transfer gate.
- `npm run test:browser:firefox` and `npm run test:browser:webkit` check native input in Firefox and Linux WebKitGTK. They require the corresponding browser and, for WebKitGTK, MiniBrowser and WebDriver.

Original `contest/public/site.json` remains byte-identical to the kit. The local composer combines it with `contest/data/showcase-extras.json`, product-specific data, the refreshed local popularity snapshot and archive manifest. The app gets the resulting content solely from `./site.json`; archived article bodies are a separate on-demand resource. If optional data is absent, the same components use the supplied core fields without the original company's special facts or interactive examples.

## Design notes

**Brand invariant:** preserve Soup's pixel-art identity in every future page, component and animation: original bitmap wordmark, square geometry, crisp 16-grid icons, pixel ornaments, and the warm Soup palette. Adapt external motion references using these materials rather than replacing the site's brand with imported artwork or rounded generic UI.

The audience is a visitor who may not work in IT. The first screen says what the company does; the catalogue gives every project equal access to its name, plain-language summary, audience, status, and details. The project view reveals the complete supplied information without forcing technical material onto the home page.

The homepage hero is unchanged from baseline `391e071`, including the original Soup pixel field, bitmap wordmark, company text, copyable released-project install command and catalogue action. The unfiltered catalogue follows immediately: compact two-column desktop cards and single-column mobile cards show each supplied name, summary, audience, status, status note and real detail link. Search, status and category filters with reset appear for more than eight projects. Text wraps and absent fields do not create placeholders.

The homepage follows an evidence-led sequence: catalogue, supplied highlights and public activity, selectable product portfolio, optional CLI quickstart, documentation resources, then community and footer. Evidence cards lead with the supplied figures; full source descriptions, measured conditions and links are in a native disclosure instead of repeating long paragraphs. The portfolio has one original isometric plate for each record in catalogues of two to four projects. The selected plate fills with its theme-aware product tone and moves slightly; its labelled control and panel work with keyboard and touch. This is a portfolio, not a runtime pipeline; only supplied parent relations are linked, and the CLI example stays separate. One plate mark and identity resolver now serve navigation, catalogue, resource art and product pages. Unknown categories have a neutral mark, and no extra renderer is enabled by a name or category. Larger or empty catalogues retain their data-driven list/empty state. No new third-party artwork or dependencies were introduced.

The existing CLI hardware/terminal panel remains expanded-data-only. The resource carousel uses actual safe documentation, research and site links rather than repeating project cards; an archive indicator is separate from resource type. Its native scroll and finite controls respect reduced motion. The documentation hub remains a direct route to all resources. Run `npm run test:browser -- --home-story-only` to check the homepage in both themes, or `npm run test:browser -- --portfolio-only` (the old `--workflow-motion-only` alias also works) for selection, focus, accessibility, language and viewport coverage.

The contest interface exposes exactly English, Simplified Chinese, Arabic and Kazakh through a native header selector and compact footer links. URL `?lang=kk` and local storage persist the selection, with English fallback for removed languages. Native labels and mixed-direction text are preserved. Company/project facts and archived source content remain as supplied; the legacy Astro locale catalogue is unchanged.

On scroll, text sections use masked entrances, product examples and diagrams reveal horizontally, and the cumulative download line and its filled area draw together once. The graph remains fully available on focus or pointer interaction; reduced-motion users receive the complete static chart. With optional showcase data the About page uses a dedicated editorial layout with the original Soup mark split into 25 animated pixel panels that repeatedly assemble and separate, a scroll-linked ASCII field, staggered team and contribution entrances, and community links. The logo can be paused and automatically stops offscreen; reduced-motion users receive the static, fully assembled mark and visible content.

Each of the four supplied project pages groups its overview, audience, install command and highlights in a single product section. Layer streaming preserves the turquoise pixel stage and shows one illustrated active layer in VRAM and the remaining layers in RAM on a single isometric circuit board. A brief transfer and memory-cell animation plays in view, restarts on re-entry, respects reduced motion, and requires no controls. Soup Wall uses an original, theme-aware isometric SVG policy boundary with both allow and block paths visible immediately. The supplied cases for Agent and Gateway remain in the feature sections, not repeated beneath the illustration. A short packet-transport and policy-cell animation plays only in view, stops after two passes, and is absent under reduced motion. Soup Zero keeps the original purple pixel stage and displays Teach, Check and Run as a single static isometric illustration of a local workstation, with the supplied model answer shown on its display. Supplied file and result labels are visible immediately without controls. Short file, packet, screen and check animations play only in view, restart on re-entry, and are absent under reduced motion; the detailed examples remain in the feature sections. CLI retains its command picker, and the more detailed feature examples below remain available. Other catalogue projects retain their supplied textual fields without invented product models. Community links use 16-cell destination-matched platform glyphs.

### Documentation and project resources

Soup CLI includes a six-chapter illustrated workflow sourced from the archived v0.77.0 guide. Prerequisites and an explicit Check chapter precede use of the adapter. Code is copyable and clearly illustrative; no command is executed in the browser. The archived recipe-catalog article is available among the 131 guides; the separate interactive recipe explorer source is retained but not mounted in the current UI.

The Documentation navigation item opens `#/docs`, a project-resource hub with original links from the current `site.json`. When a validated archive descriptor is supplied, the 131 saved Soup CLI guides in `src/soup/docs/pages/` are loaded on demand on `#/docs/<slug>`; nested heading links use `#/docs/<slug>#<heading>`. The original search index supports full-text search locally. The reader preserves code blocks, tables and navigation links; no remote document content is fetched. Articles identify the saved English source and retrieval date. Soup Wall's supplied repository and Soup Zero's supplied guide are external resources rather than invented local manuals. A replacement catalogue without an archive descriptor keeps the supplied external links; no local archived text is inferred from product IDs.

Layer streaming includes documented memory flow, the recorded benchmark using the supplied highlights, configuration and correctness/limitations. Soup Wall and Soup Zero include their current availability and deployment/development status, respectively. The original supplied features are preserved; additional feature explanations are attached to the matching original projects.

### Popularity data

The popularity dashboard uses daily PyPI downloads from [PyPI Stats](https://pypistats.org/packages/soup-cli) (excluding known mirrors) and repository statistics from GitHub. The historical total covers the explicit date range shown on the chart, not lifetime downloads. The chart shows cumulative downloads; pointing at a date or exploring it with the keyboard reveals the daily count as well. Stars and contributors are point-in-time counts. The local snapshot in `contest/src/popularity.snapshot.json` is merged into the extended runtime dataset by the composer and associated only with matching links in the supplied project data. A replacement catalogue without those links shows its own record counts instead. No external statistics request occurs when the site loads. To update the snapshot before a future build, run `npm run refresh:popularity` with internet access; a failed download leaves the previous snapshot intact.

React and Vite produce a small static bundle without adding dependencies. Next, I would validate comprehension with non-technical readers and improve the site based on their feedback. AI tools helped adapt the existing design, implement the data-driven views, and write and run checks.

Font licenses are included in `contest/public/licenses/`. The project image is from the supplied frontend kit.

## Previous landing (preserved)

The [previous README](legacy-readme.md) describes the earlier Astro landing in `src/` and `public/`. Use `npm run dev:legacy` to preview it and `npm run build:legacy` to rebuild it. Both apps write to `dist/client`. The submission command builds the contest app before staging its archive. Vercel serves the expanded catalogue. The legacy maintenance workflows use the Astro build.

The extended footer retains Soup World as a static preview with explicit Play and Exit. It lazily mounts its renderer, saves local progress, stops offscreen/hidden, and restores keyboard focus.
