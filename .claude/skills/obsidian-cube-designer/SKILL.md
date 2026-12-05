---
name: obsidian-cube-designer
description: Design discipline for this repository's site (Obsidian Cube). Use it before any visual or UI change here, even a small one: the stage and its face templates, the top bar and dock, the cube and its lettering, the background worlds, the detail dialogs, charts and images, the art mode, the methodology page, icons, type, spacing or colour tokens. Also use it to review captures of the site or to answer "does this look AI-made?". It keeps changes authored rather than generic and ends with the repository's own visual checks.
---

# Obsidian Cube designer

The site was once read as "very Claude": an interface any model would produce by default. Spec 023 replaced that look with an authored one that the owner chose by eye, in labs, decision by decision. This skill keeps the next change from sliding back. Defaults are the most probable output, which is exactly why they read as machine-made.

## The single source

`docs/visual-direction.md` holds the rules: the surface rules, the type scale, the Harmony Rules, and the Prohibited Visual Patterns. `src/styles/tokens.css` holds the values (colours, type roles), and `npm run check:tokens` refuses any colour literal outside it.

This skill points to both and does not restate them. Where it quotes a number, the number is only there for orientation; the document wins. Read the sections your change touches before you design. If a rule you need is missing, add it to the document, not here.

Also read the spec behind the area you touch: spec 023 (the current look and its audits, `specs/023-visual-direction/`), spec 011 (templates and layout budgets), ADR 003 (accent and glyph per face). ADR 003 carries a note (2026-12-05) that titles are one colour since spec 023, T-2. A change that contradicts a dated decision needs the owner, not a silent override.

## The author's decisions, and why

Read the values in the document. These are the reasons, which keep a new surface consistent with the old ones.

- **"Violeta propio" as the identity.** The site was born violet. When that violet turned out to be the AI-interface default, the owner tried eight palettes live and kept a violet shifted towards red and less electric, because it fits the original idea (2026-11-27). He keeps today's amount of violet for now (spec 023, T-3). Not adding more on a new surface is this skill's proposal, not his decision.
- **One accent per face,** for the eyebrow, labels, icons and primary button, never the title (ADR 003, spec 023).
- **Worlds in their face's hue at half chroma ("tenue"), AGENTIC in the exact violet.** Each face reads by its world, and the first screen keeps its harmony (spec 023, D-4). A new world colour is a role in `vector-worlds/base/theme.ts`.
- **Instrument Sans to read, Newsreader for the name, eyebrows and titles.** An editorial pairing replaced Inter, the most common AI-interface typeface. The second title line is italic in the same colour (spec 023, T-2).
- **The cube's lettering is Instrument Sans,** the same on every system.
- **Open structure.** No glass panels, hairline rows, a veil over the scene. Glass and reflection belong to the cube; boxes around the text made it a dashboard. The top bar's links and the dock keep their glass because they are controls, not reading surfaces.
- **Fine line icons without tiles, and AGENTIC's own cube glyph.** The owner likes icons and kept them; the generic part was the rounded tile and Sparkles. On 2026-12-05 he chose fine line icons over icons drawn in the cube glyph's geometry.
- **A 12 px floor, and contrast measured over the real scene.** Small, faint labels were the most-cited flaw, and text over a moving 3D scene cannot be judged against a flat colour.
- **The cube stays visible, and each face is a poster.** Long form goes to the face's detail dialog or a deep-dive page, never as scrolling inside the stage.

## What is prohibited

See Prohibited Visual Patterns in the document; Harmony Rule 4 points there too. These patterns read as AI-made because they are what a model produces when nobody decides.

Glow is prohibited on the interface: buttons, panels and text. The scene's volumetric ambient and the cube's underglow are the exception, because they are light in the 3D world, not decoration.

If a request asks for a prohibited pattern, name the rule it breaks, offer the authored equivalent (italic instead of a second colour, a hairline row instead of a card), and let the owner decide.

## Contradictions: decided and open

Never resolve a contradiction silently. When the documents disagree, follow the line below and take anything new to the owner.

Decided by the owner on 2026-12-05:
- **Icons.** Fine line icons win. The prohibition of «icon styles that do not match the cube glyph geometry» is gone from the document; AGENTIC keeps its own cube glyph.
- **Reduced motion.** For visitors who ask for reduced motion, the worlds will stop or nearly stop. That is decided but pending its own change: today, spec 018 measured the scene still animating at about 53.6 frames a second under `prefers-reduced-motion`. Until that change lands, anything new that moves must respect the preference itself.
- **Copper and ice.** The document now says what the site does: the face accent marks each face; copper is PRODUCTS' accent, and ice-blue belongs to the scene's light.

Open:
- **Harmony Rules 1, 5 and 6.** They stay marked as reconstructed until the owner confirms their wording, especially «no light weights at small sizes». Apply them, and flag a case where they decide the outcome.

## Procedure

1. **Read** the parts of the document and the spec your change touches.
2. **Propose two or three directions,** one sentence each. Name the one a model would produce by default and drop it, unless it is genuinely the best, and say why.
3. **Score each survivor** in one line: «rules 1–9: ok / broken (which, why); prohibited list: clear / which».
4. **Build with the tokens and type roles that exist.** A new colour, role or spacing step goes into `tokens.css` and the document first, with its reason.
5. **Verify** with the checks below. Then look at the result at the document's reference sizes (Responsive Density), scene included, in captures: `node scripts/walkthrough.mjs` or the capture approach of spec 023's audits.
6. **Record.** If the change creates or reverses a rule, update the document in the same change. A large change follows `AGENTS.md`, Working Method: a spec, an independent audit, then the build.

## Checks

Run them after `npm run build`. They are the evidence; a description of the look is not.

- `npm run check:layout`: the default matrix of viewports and layout modes, the fonts really loaded, and axe on the AGENTIC page at each viewport and language. `-- --full` gives the full matrix; `-- --worlds` checks the name and role over every world.
- `npm run check:layout -- --content=stress`: every content field at its budget. CI runs it. It was missed locally once, on spec 023, and the deploy waited for the fix. Run it whenever spacing, type or a template changes.
- `node scripts/check-stage-contrast.mjs`: stage text over the real scene, with WebGL in software. It is local, not in CI. Run it after changes to colour, veils, type or a world.
- `npm run check:tokens` and `npm run check:budget`.
- axe on any other face, the dialog or the methodology page: run it yourself on what you changed.

## Charts, figures and images: a proposal

This section is the builder's proposal, pending spec 025 and the owner's decision. Nothing here is binding yet:

- charts drawn by the site in inline SVG, with the tokens, hairline axes, the face accent for the data, a text equivalent, and no gradients or glow;
- figures as plain tabular numbers;
- images as evidence with a caption and alt text, with personal data redacted;
- all of it loaded when the dialog opens.

When spec 025 is decided, its rules go into the document and this section becomes a pointer.

## The apple-design skill is a reviewer

The owner's `apple-design` skill critiques a result against Apple's guidelines and a design-craft lens. It is never the source of the style. Where the two disagree, this site's documented decisions win; take the disagreement to the owner if it seems worth his time.
