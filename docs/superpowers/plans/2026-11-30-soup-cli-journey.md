# Soup CLI interactive journey

**Goal:** Extend the canonical Soup CLI product page with a scroll-driven workflow, a five-step guide, replayable terminal, job selector, and searchable recipe catalogue.

**Approach:** Add a lazy-loaded React section between the existing project overview and capabilities. Preserve supplied features, navigation, site data, and the canonical source-matching guard. Use original isometric SVG, existing pixel glyphs and themes; animation explains state, never executes commands. No new dependencies or remote assets.

- [x] Add domain tests for guide data, command selection, scroll step resolution and the recipe snapshot (171 rows from saved v0.77.0 docs, including two unavailable entries).
- [x] Implement source-bound data and filtered/paginated recipe inventory; label the older saved reference separately from current product highlights.
- [x] Build the sticky desktop journey with five accessible scroll targets, readable mobile steps, and scroll-controlled illustrated configuration, training and adapter states.
- [x] Build replayable terminal transcripts and feature-derived task selection; provide full copyable commands without executing them or implying live results.
- [x] Render searchable recipe inventory on demand with task filter, pagination, availability and local documentation links.
- [x] Run contest tests, typecheck, build, browser checks at desktop/mobile/light/reduced motion, and regenerate the submission archive.

**Review focus:** non-Soup replacements must not inherit the section; no fake recipes or measurements; user can interrupt / skip animation; no horizontal overflow on mobile; preserve old feature links and local document routes.

**Verification:** 117 unit tests passed; typecheck and production build passed. Targeted browser checks passed at 1440, 1285, 390 and 360 px in both themes, including playback and reduced motion. General browser checks passed all five canonical viewport suites; the stress-fixture mega-menu frame-width assertion fails identically in a temporary pre-journey baseline (1269px), unrelated to the new component. Home transfer is 762.8 KB, below the 1.5 MB limit. Archive regenerated and checked.

**User revision:** the duplicate command navigator was removed at the user’s request; the guide, copyable command examples, and recipe explorer remain. The original implementation and verification above are retained as history.
