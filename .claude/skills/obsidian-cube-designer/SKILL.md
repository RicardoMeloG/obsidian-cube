---
name: obsidian-cube-designer
description: The Obsidian Cube site's own design discipline. Use it before any visual or UI change to this repository, even a small one, such as the stage and its six face templates, the top bar and dock, the cube and its lettering, the background worlds and their colours, the detail dialogs, charts, figures and images, the art mode, the methodology page, icons, type, spacing, colour tokens, or a new component's look. Also use it to review captures of the site, to answer "does this look AI-made?", or when a request says "design", "style", "look", "polish", "modal", "chart", "make it prettier" about this site. It keeps changes authored rather than generic, points to docs/visual-direction.md as the single source of values, and ends with the repository's own visual checks.
---

# Obsidian Cube designer

The site was once read as "very Claude": an interface any model would produce by default. Spec 023 replaced that look with an authored one that the owner chose by eye, in labs, decision by decision. This skill exists so the next change does not slide back to the default. Defaults are the most probable output, so they are what makes a site look machine-made.

## The single source

`docs/visual-direction.md` holds the look: the values, the surface rules, the type scale, the harmony rules, and what is prohibited. `src/styles/tokens.css` holds the colours and type roles, and `npm run check:tokens` refuses any colour literal outside it. This skill does not repeat values. Read the sections of `docs/visual-direction.md` that your change touches before you design. If a rule you need is missing, add it there, not here, so there is never a second, drifting copy.

Also read the spec behind the area you touch. Spec 023 covers the current look and its audits (`specs/023-visual-direction/`), spec 011 covers the stage templates and layout budgets, and ADR 003 covers the per-face accent and glyph. Each decision there has a date and a reason. If a change contradicts one, it needs the owner's decision, not a silent override.

## The author's decisions, and why

Each line names a decision and the reason the owner gave or accepted for it. Read the values in the document; the reasons are what keep a new surface consistent with the old ones.

- **"Violeta propio" as the identity.** The site was born violet. When that violet turned out to be the AI-interface default, the owner tried eight palettes live and kept a violet shifted towards red and less electric, because it fits the original idea (2026-11-27). The amount of violet stays as it is (spec 023, T-3).
- **One accent per face.** Each face is recognised by its accent, which marks the eyebrow, labels, icons and the primary button, never the title (ADR 003).
- **The worlds take their face's colour at half chroma ("tenue"), and AGENTIC keeps the exact violet.** Each face reads by its world, while the first screen keeps the harmony it sets (spec 023, D-4, 2026-12-02). A new world colour is a role in `vector-worlds/base/theme.ts`, written in the violet.
- **Instrument Sans for reading, Newsreader for the name, eyebrows and titles.** An editorial pairing replaced Inter, the most common AI-interface face. The second title line is italic in the same colour, which is how a title shows two parts without two colours (spec 023, T-2).
- **The cube's lettering is Instrument Sans,** drawn again once the font loads, so it is the same on every system.
- **Open structure.** No glass panels; text sits on the scene over a soft veil, and rows are separated by hairlines. Reflection and glass belong to the cube, which is the object; boxes around the text made it a dashboard.
- **Fine icons at 16 px with a 1.5 stroke, no tile, and AGENTIC's own cube glyph.** The owner likes icons and kept them. What looked generic was the icon inside a rounded tile, and Sparkles as the AI symbol.
- **A 12 px floor and contrast measured over the real scene.** The old small, faint labels were the most-cited flaw. Text sits over a moving 3D scene, so contrast against a flat colour proves nothing.
- **Sentence case everywhere,** no tracked uppercase.
- **The cube stays visible, and each face is a poster.** The face shows the summary. Long form goes to the face's detail dialog or a deep-dive page, never as scrolling inside the stage.

## What is prohibited, and why

These patterns read as AI-made because they are what models produce when nobody decides. `docs/visual-direction.md` keeps the full list under Prohibited Visual Patterns:

- two-colour or gradient titles, and gradient or glowing buttons;
- tracked uppercase labels and eyebrows;
- icons inside rounded tiles, numbered circles, pill chips, status badges (a status is a word in its colour);
- glass panels framing content, and cards inside cards;
- glow, bloom, orbs and bokeh as decoration;
- Sparkles, or any stock "AI" symbol;
- a generic palette (indigo-violet 500, purple-to-blue gradients, neon on black) instead of the project tokens;
- one even spacing everywhere;
- labels that repeat what sits next to them.

If a request asks for one of these, say which rule it breaks, offer the authored equivalent (for example, italic instead of a second colour, or a hairline row instead of a card), and let the owner decide.

## Procedure

1. **Read.** Read the parts of `docs/visual-direction.md` and the spec your change touches, and look at the current captures of the area if there are any.
2. **Propose two or three directions,** each a sentence plus what it changes. Name the one a model would produce by default and discard it, unless it is genuinely the best, and say why.
3. **Score the survivors** against the nine harmony rules in `docs/visual-direction.md` and the prohibited list. Pick one, and say how it satisfies rules 3, 4, 7 and 9, the ones most often broken.
4. **Build with the tokens and type roles that exist.** A new colour, type role or spacing step goes into `tokens.css` and `docs/visual-direction.md` first, with its reason.
5. **Verify** with the checks below, then look at the result in captures at the reference sizes, scene included, before calling it done.
6. **Record.** If the change creates or reverses a rule, update `docs/visual-direction.md` in the same change. Large changes follow the repository's process: a spec, an independent audit, then the build (`AGENTS.md`, Working Method).

## Checklist

- [ ] The nine harmony rules hold (`docs/visual-direction.md`, Harmony Rules).
- [ ] No prohibited pattern, including in new icons, charts or images.
- [ ] Nothing under 12 px at any layout. The type roles come from the audited scale.
- [ ] Contrast of 4.5:1 over what is really behind the text (7:1 for small text in a custom colour).
- [ ] Fits the stage without inner scrolling, also with every field at its budget, the stress content mode.
- [ ] The face accent marks meaning, not decoration. Titles are one colour.
- [ ] The first-view budget holds: anything heavy loads when it is opened, not on arrival.
- [ ] Reduced motion is respected for anything new that moves.

## Verifying with the repository's own checks

Run them after `npm run build` (or let them build). They are the evidence; a description of the look is not.

- `npm run check:layout` runs the default matrix of viewports and layout modes, with axe on the page it opens and the fonts really loaded. Add `-- --full` for the full matrix, including 2560×864 and 2000×675, and `-- --worlds` for the name and role over every world.
- `npm run check:layout -- --content=stress` puts every content field at its budget. CI runs it. It was missed locally once, on spec 023, and the deploy waited for the fix. Run it whenever spacing, type or a template changes.
- `node scripts/check-stage-contrast.mjs` measures the stage text over the real scene, with WebGL in software. It is local, not in CI. Run it after any change to colours, veils, type or a world.
- `npm run check:tokens`: no colour literal outside the tokens, and no unused token.
- `npm run check:budget`: the first view against its limit.
- `node scripts/walkthrough.mjs` photographs every face, layout and language, so a person can look. `--content=example` produces captures that are safe to share.
- axe on other faces, the dialog or the methodology page: check:layout covers only the page it opens, so run axe on what you changed.

## Charts, figures and images (pending spec 025)

The detail dialogs will hold figures, small charts, cases and evidence images (spec 025, being drafted on 2026-12-05). Until it is decided, treat these as provisional and follow whatever the spec settles:

- Charts are drawn by the site as inline SVG, with the project tokens, hairline axes, the face accent for the data, and no gradients or glow. Each one has a text equivalent.
- Figures are tabular numbers in the accent, with a plain label. No circles or badges.
- Images are evidence, not decoration. Each has a caption and alt text, and personal data such as ID numbers, signatures and client names is redacted.
- Everything loads when the dialog opens, so the first-view budget does not move.

When spec 025 is accepted, its rules go into `docs/visual-direction.md`, and this section shrinks to a pointer.

## The apple-design skill is a reviewer

The `apple-design` skill installed for the owner reviews a design against Apple's guidelines and a design-craft lens. Use it to critique a result, never as the source of the style; the source is `docs/visual-direction.md`. Where the two disagree, this site's documented decisions win, and the disagreement goes to the owner if it seems worth his time.
