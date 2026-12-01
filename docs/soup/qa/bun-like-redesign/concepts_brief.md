# Soup portfolio redesign

**Author:** Feruum · **Date:** 2026-12-01

## Intent
Use Bun's evidence-led information architecture, not its visual identity. Preserve the existing home hero, Soup's brand, the original supplied JSON, the strict/expanded boundary, routes and offline operation. Make the four tools easy to scan and remember. Only English, Simplified Chinese, Arabic and Kazakh remain selectable in the contest frontend.

## Goldfish brainstorming synthesis
Seven fresh-context reviews (design, codebase details, zoom-out, comprehension, implementation readiness, structural, inventive catalyst) identified the following constraints:
- Show the complete catalogue immediately after the hero; move decorative previews and source-bound figures further down. Keep exact supplied content and filtering for large inputs.
- The former two unexplained plates and CLI wires falsely suggested that all tools participate in training. A portfolio stack is a navigation/identity metaphor, not a runtime architecture. Every plane represents a real project. Show supplied relation text and parent links without inferred edges.
- Use a single tone/glyph presentation model, with neutral generic fallback. A product mark is one original isometric plate repeated across surfaces.
- Keep measured context, dates, source links, and actual availability; never manufacture comparisons, metrics, examples or integrations.
- The contest language allowlist must validate both URL and storage; do not remove legacy Astro translations or mutate supplied content.
- Preserve real links, keyboard/focus and reduced-motion behavior; retain static submission and transfer-budget tests. Update obsolete structure assertions rather than disabling coverage.

## Alternatives weighed
- Cosmetic changes alone leave long cards and ambiguous architecture intact.
- A plain relationship graph is accurate but loses the requested one-layer-per-tool identity.
- An exact reproduction of the reference is inappropriate; reuse Soup's original pixel geometry and palette instead.
- Selected: compact catalogue, evidence, four-layer selectable portfolio, existing CLI quickstart, resource links and community.

## Modern Web Guidance
Consulted upstream `main` guide source on 2026-12-01 (CLI cache unavailable): [card](https://github.com/GoogleChrome/modern-web-guidance-src/blob/main/guides/ui-components/card/guide.md), [navbar](https://github.com/GoogleChrome/modern-web-guidance-src/blob/main/guides/ui-components/navbar/guide.md), [icons](https://github.com/GoogleChrome/modern-web-guidance-src/blob/main/guides/ui-atoms/icons/guide.md), [tabs](https://github.com/GoogleChrome/modern-web-guidance-src/blob/main/guides/ui-components/tabs/guide.md), [carousel](https://github.com/GoogleChrome/modern-web-guidance-src/blob/main/guides/ui-components/carousel/guide.md), [size-aware styling](https://github.com/GoogleChrome/modern-web-guidance-src/blob/main/guides/css/size-aware-styling/guide.md), [scroll affordance](https://github.com/GoogleChrome/modern-web-guidance-src/blob/main/guides/ui-atoms/scrollability-affordance-hints/guide.md). Native links and select, no nested links; concise evidence with a source disclosure; native HTML tabs with keyboard fallback; existing tested navigation behavior; CSS-driven SVG tokens, static outlines and reduced motion; native scroll snap with finite named controls and visible scrollbar; responsive content that is not clipped.

## Execution checklist
- [x] Baseline checkpoint `391e071`; original work and QA evidence preserved.
- [x] Compact catalogue, evidence, portfolio stack and quickstart; conditional resources.
- [x] Shared identity and visible link states; four-language navigation.
- [x] Unit, type/lint, build and browser checks; compare unchanged hero.
- [x] Fresh-context Goldfish implementation review and fixes: [implementation review](implementation_review.md).
- [x] Separate implementation commit.
