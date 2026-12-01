# Soup: product art concepts v1

Built-in ImageGen, 1 December 2026. Original preview artwork, not shipped to the site. No existing UI or third-party artwork is copied.

## References

- [IBM Design Language — illustration overview](https://www.ibm.com/design/language/illustration/overview/) — contrast, geometric silhouettes and purposeful illustration.
- [IBM technical diagrams](https://www.ibm.com/design/language/infographics/technical-diagrams/design/) — visible paths, consistent grid, clarity without color alone.
- [Vercel AI Gateway](https://vercel.com/ai-gateway) — routing as a product narrative, not proprietary UI.
- [Teenage Engineering EP–133](https://teenage.engineering/products/ep-133) — tactile visual instrument character, not its physical design or branding.

## Concepts

1. Layer streaming — a four-layer RAM bank, empty slot, one active layer in GPU; pixel trail communicates movement.
2. Soup Wall — golden gate, allowed mint route, blocked coral route. In production, the short coral route should terminate at the gate with a textual BLOCK label to reinforce the meaning.
3. Soup Zero — lavender local workbench, icons of files, model check, dialogue. Label it CONCEPT until the product is released.

## Possible integration

Use one wide image per hero example, with a compact real-HTML caption / labels derived from site.json. No clicks, no required animation, no full-page redesign; static art appears immediately. Export lightweight WebP for production, keep the existing strict/expanded data policy.

## Final prompts

Generated as three independent built-in ImageGen requests, in order.

### Layer streaming

```text
Use case: stylized-concept / infographic-diagram.
Asset type: original landscape editorial product illustration for the existing Soup "Layer streaming" webpage, a preview concept rather than a screenshot of the website. Design for a wide shallow banner (2.4:1 composition, keep all essential artwork in central 65% of height, safe cropping).
Primary request: a memorable visual metaphor of layer streaming on a small GPU: one large bank of frozen model weights in ordinary RAM, a single active layer delivered over a data bus into one reusable GPU memory slot. Make it immediately understandable without a click.
Composition: large RAM weight stack on the left constructed from four visible thick horizontal pixel-pattern layer slabs and one visibly empty layer position; in the right, one smaller GPU chip with a single bright matching weight tile already seated in its memory slot. Between them, a sweeping directional short trail of stepped square teal pixels, like an editorial frozen frame of transfer, NOT another floating full layer. The objects should feel deliberately designed in a bold, flat technical cutaway, not a generic UI wireframe, not a literal realistic full computer motherboard. Draw chunky retro pixel-art silhouettes, large simplified geometric forms, refined grid-based cut-away details, limited small circuit etching, pixel-perfect dither shadows and highlights. Slight flat dimensional edge highlights are fine, but no interactive 3D model, no photorealistic 3D render.
Palette: near-black #111010 backdrop, deep blue-green #145451, warm charcoal, muted cyan #74d4d0, pale icy mint on the one active layer. Excellent contrast, modern premium developer-tool brand. Large meaningful focal object and generous breathing space. Keep a consistent taste inspired by precise engineered illustration and retro hardware instrument graphics, wholly original design. Non-decorative pixels signal motion; no excessive circuit noise, no frame, cards, faux dashboard, gradient neon glow, cyberpunk, generic stock art or game screenshot.
Text: no letters, numbers, wordmarks, logos, or text. Real UI headings RAM and VRAM will be added in HTML later. No watermark. Clean dark background extended to the edges. No website header or surrounding copy.
```

### Soup Wall

```text
Use case: stylized-concept / infographic-diagram.
Asset type: original editorial illustration for Soup Wall, a concept preview of the product's defensive policy gate. Landscape composition for a shallow wide 2.4:1 banner; contain all meaningful elements in the central horizontal band, strong readable silhouettes.
Primary request: depict a benign request reaching a local policy checkpoint. Two simultaneous visual routes through the scene: an approved stream is allowed to cross an obvious central gate to a safe destination; a rejected stream visibly stops at the barrier. Make the two outcomes understandable at a glance, without interaction or waiting.
Composition: left a compact abstract AI application/agent represented by a stylized pixel terminal with two small geometric request tokens entering two horizontal tracks; center a substantial architecturally designed WALL made of blocky golden bricks and a shield-shaped open passage for the allowed route; right a simple muted model/workspace destination symbol. The upper green-tinted route passes through the open gateway, completing visibly with a check shape; lower coral-tinted route is stopped by a closed solid part of the wall, ends in a large clear X and a few harmless scattered pixel fragments, no line continues behind the barrier. No text needed. Asymmetry and bold focal shield, rich precise pixel craftsmanship. Strong large shape first, fine dotted stipple, flat technical cutaway, retro instrument graphics with premium editorial composition; not a table, UI cards, dashboard, realistic 3D, or security how-to illustration. This is only a high-level conceptual graphic, absolutely no payloads, code, attack methods, instructions, real credentials or actual exploit details.
Palette: near-black #111010, warm brass #e0bd85, deep brown #6b4826, accent pale amber, subdued mint and coral only to distinguish the two route outcomes. Dark background edge-to-edge. No logos, no words, no headings, no watermark, no random decorative text, no heavy neon or photorealism. Original design consistent with a warm pixel-art developer-tool website.
```

### Soup Zero

```text
Use case: illustration-story / stylized-concept.
Asset type: original pixel editorial product illustration for Soup Zero (a desktop AI workbench still in development), concept preview for a wide shallow banner, landscape 2.4:1 composition with all meaningful elements contained in central 65% height for safe crop.
Primary request: visually communicate a person's local AI workbench bringing Teach, Check and Run together. One inviting original workstation device/screen in a cohesive composed scene, not three lookalike web UI cards and not a fake screenshot of a released product. 
Composition: a striking abstract retro-modern slim desktop computer/workbench drawn in flat 2D pixel editorial style, central large screen, its screen shows three simple icon-like modules integrated into a continuous sequence: a document/sample with a small label mark flows toward a tiny model chip with a check mark, then produces a clean dialogue bubble. Behind/around the device, a tasteful few stacked sample-paper pixels at the input side and one large speech-bubble result at the output side, connected through one clear stepped pixel path. A local machine, not servers or cloud. Include one carefully detailed main workstation silhouette and restrained accent elements; communicate the workflow in one glance, no person has to click. Crisp large pixel-art shapes, limited tones, subtle dither texture, tactile instrument-panel cues, refined retro-futuristic product editorial style. Not realistic 3D, not a generic infographic of rectangular boxes, no giant dashboard, no mock proprietary interface, no marketing slogans. 
Palette: near-black #111010 backdrop, deep plum #524075, lavender #bdabea, pale lilac highlights and very limited warm neutral slate. Unifying grid and dark surface with a memorable distinctive silhouette, bright meaningful elements, polished but not flashy. No words, numbers, logos, fake text, watermark, or outer website header. Real labels Teach, Check, Run will be added as HTML later. Dark backdrop extended to edges.
```
