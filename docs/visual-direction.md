# Visual Direction: Obsidian Interface System

This document is the single source of the site's look. The project skill `.claude/skills/obsidian-cube-designer/` applies it to any visual change and points here instead of repeating its values.

## North Star

The visual system should feel like polished obsidian: dark, precise, reflective, quiet, and premium. It should signal engineering discipline and independent thought, not generic startup energy.

## Core Aesthetic

- Material: polished obsidian, dark glass, mineral reflection.
- Light: controlled highlights, ice-blue glints, restrained warm reflection.
- Tone: technical, editorial, serious, calm.
- Motion: deliberate, slow enough to feel intentional, never flashy.
- Sound: subtle glass/cup resonance, only after user interaction.

## Current Design Language

Name: Obsidian Technical Luxury.

The design should read as premium because it is precise, not because it is decorated. Use restraint:

- Use open surfaces: the composition's text sits on the scene over a soft dark veil, with fine hairlines between rows; reflection and glass belong to the cube, not to the panels (spec 023).
- The face accent is what marks each face: its eyebrow, labels, icons, numbers and primary button (Cube Rules). Copper is PRODUCTS' accent, not an accent of the whole interface. The panels and the dialog have no corner marks (spec 023); the cube's frame keeps its brackets.
- Ice-blue belongs to the scene's light (glints, spatial depth), not to the interface's accents.
- Avoid filling empty space with decoration unless it reinforces navigation, structure, or hierarchy.

## Cube Rules

- The cube is the **persistent focal element** of the entire experience, always visible at screen center on desktop.
- The cube is not a one-shot portal. Selecting a face updates the composition around it in place; the cube does not disappear, navigate, or fade out.
- The cube rotates on drag and snaps to the selected face on click. Audio cues stay subtle and gesture-driven.
- All six faces share the same frame: inset bevel, corner brackets, double-diamond, section label, "OBSIDIAN CUBE" subtitle, three accent dots. Inside the frame each face carries its own accent color and the silhouette of its dock icon in that accent (ADR 003). Agéntico keeps its cross and core. The inner diamond opens around the box, database, checked shield, open book and envelope. The frame, bevel, brackets and typography never change per face.
- Per-face accents (from `visual.json`, defaults in `public/content/visual.example.json`): agentic violet `#b89ad9` ("violeta propio", spec 023), products copper `#c08b5a`, systems steel blue `#8bb4dd`, security mint `#89d6c7`, research lavender `#9fa9ef`, contact sand `#f0d2b4`. The accent marks the eyebrow, the section labels, the icons and the primary button; the title stays one colour (its second line in italic).
- Material direction: deep obsidian (`#010208`), high metalness (≈0.92), low-to-mid roughness (≈0.13), strong clearcoat. Edges should catch a clean top rim highlight; the underside should bathe in violet underglow.
- Avoid postprocessing that creates instability.
- `Bloom` is prohibited for production because it caused visible flicker.

## Background

Default field (always present):

- Deep obsidian field (`#08060c`, the scene's background and fog since spec 023) with a subtle dotted grid (faint blue-violet intersections, low alpha).
- A vertical light beam descends onto the cube from above as ambient continuity.
- A wide, soft violet volumetric glow surrounds the cube and platform — this is the signature ambient. It should read as nebula/aurora, never as a generic SaaS purple gradient.
- The platform under the cube has concentric rings with chronometer-style tick marks and a small bright center point.

### Visibility rule for the vector worlds

The retention bet (`docs/decisions/001-spectacle-as-retention.md`) only works if the world is perceived. The 2026-10-09 audit found that, behind the cube and under the fog, four of the five finished worlds read as faint texture. Rules:

- Each world's primary structure must be recognizable in a static frame of the main composition, not only in the `?bg=<world>` showcase. A world that only reads in showcase mode is not finished.
- Tune fog distance, line brightness and density per world against the main camera, not against the showcase camera.
- The cube remains the focal element, but "focal" means brightest and sharpest, not "the only thing visible".
- Entering a face may give the world a short moment of prominence (a brief fog or exposure change) before settling, so the visitor registers that the scene changed.

### The worlds' colour

Every world draws with colour roles written once in the approved violet (`vector-worlds/base/theme.ts`, spec 023 §3.7). A face's world takes its accent's hue at the violet's lightness and half its chroma (*tenue*, the owner's choice, spec 023 D-4, 2026-12-02). In every case AGENTIC's world stays the approved violet, the background stays `#08060c`, CONTACT's signals stay sand, and the cube, its halo, the platform rings and the interface keep their own colours. A world takes no colour outside that rule: a new colour role goes in `theme.ts`, written in the violet.

### Wave-Field Background (Target)

Behind the cube and behind the platform, the scene includes a **violet "wave-field"**: a low-poly point-and-line mesh that occupies the lower half of the background and behaves like a calm sea.

- Visual reference: a perspective grid of small violet dots (`~#a685d6`) connected by thin segments (`~#7a52b8`, low alpha; "violeta propio", spec 023), receding toward the horizon. Brighter, denser nodes near the camera; fainter, sparser nodes far away.
- Motion: a slow, continuous wave displacement on the Z (height) axis — combine two or three sine waves of different wavelengths and phases so the surface never visually repeats. Amplitude must stay small enough that the cube reads as the focal element, not the waves.
- Tempo: think tide, not ocean storm. Period in the order of 4-8 seconds per major undulation, with finer ripples superimposed.
- Color discipline: violet/indigo only. Do not let the wave-field shift toward generic neon cyan or magenta. It is the same family as the ambient glow.
- Density: roughly poster-quality — visible structure but never crowded. Fade to black at the horizon and at the screen edges so it never competes with the composition.
- Performance: implement as a `BufferGeometry` driven by an animation loop or a shader; avoid per-frame allocations and avoid heavy postprocessing.

### Environment reflection (for the cube)

- Warmth should come from reflection, not from a busy background.
- Avoid green tint dominating the cube.
- The wave-field should contribute soft violet reflections on the cube's lower edges, reinforcing the underglow.
- Prefer high-contrast light bands, pale sky, distant dark forms, and subtle gold/ice highlights.

## Layout: Single-Screen Stage

The experience is a single-viewport composition. Selecting a face never navigates away.

Desktop composition (≈1440-1920px):

- **Center**: the cube, occupying roughly 40-50% of the horizontal frame, vertically centered.
- **Top-left**: identity block — display name and role (e.g. "Ricardo Melo / Ingeniero de productos agénticos"). This block is the top of the visual hierarchy: the most legible text on screen, AA contrast, never muted. The cube's own label must not outrank the owner's name.
- **Top-right**: language toggle (EN / ES).
- **Top bar**: the name first (the page's h1), the role and keywords under it; in the middle the button that brings the cube forward to explore it; on the right the ways to reach the owner (CONTACT, GitHub, LinkedIn) and the language.
- **The composition** (spec 011): the selected face's template, chosen in the admin, placed on a 12-column grid around the cube, which keeps the centre (columns 6 and 7) clear. Every template opens with the face's heading (eyebrow, two-line title, summary) and ends with its calls to action; between them, its own blocks: a featured case marked by a rule, steps and proofs as rows, a list with screenshots, a before/after with a status map, a console of controls, a reading column.
- **Dock**: keep all six face names readable in full. On desktop, show the one-line taglines as a set only when all six fit. If any would truncate, hide the set and center the icon and name in each control. Restore the set when space permits. Reassess after fonts load, on resize and on language change. Stacked layouts keep names without taglines.
- **Reading over motion**: soften the moving mesh under both text columns with a feathered night-colour veil. Keep the center clear and fade the reading veil away in exploration mode. Preserve the cube's lettering, resolution and lighting. Check the last words of each line against the moving world.
- **Copy and evidence**: in both languages, distinguish the author's decisions and checks from work delegated to agents. For a changing metric, display the count from one maintained source. Link related faces to the same supporting evidence. Label a dated run with its scope and date, and update the reference when the result changes. Distinguish a passing run from a publicly visible count.

Hard constraints:

- The entire composition must fit in a single viewport at standard desktop widths without scrolling. Treat each face as a poster, not a page.
- The composition per face is minimal: short paragraph, list of named items, one or two CTAs. No long-form essays inside the cube experience.
- Switching faces is a soft cross-fade of the composition; the cube animates in place.

Responsive collapse (≤900px):

- Cube remains the visual anchor, scaled down.
- The cube is the hero on top; the composition follows below in its reading order, one column; the dock is fixed at the bottom (two rows of three on phones and portrait tablets, one row on landscape tablets; every name in full, design review 2026-10-21).
- Maintain the no-scroll-on-desktop rule only for desktop; mobile may scroll, but the first fold must include the cube and the face's headline.

Surface rules (for the composition's blocks; spec 023, which supersedes the glass panels and the one-level card nesting the owner set on 2026-10-14):

- Panels are open: no glass, border, blur or shadow. The text sits on the scene over a radial veil of the night colour that fades before the panel's edge; contrast is measured over the real scene (`scripts/check-stage-contrast.mjs`).
- Repeated items (proofs, steps, catalog entries, ledger lines, channels) are rows separated by a hairline, not boxes. A featured item, a callout or a selected entry is marked by a 2 px rule on its left in the accent.
- Chips are text: dot-separated, in the tertiary colour. Numbers are tabular figures in the accent, without a circle. A status is a word in its colour, not a badge.
- Icons are line icons at 16 px with a 1.5 px stroke, in the accent, with no tile, border or circle; the AGENTIC face's icon is its own cube glyph, not Sparkles. Activating a dock item lifts and enlarges its icon briefly, then settles it in place. Skip this motion when reduced motion is requested. Brand logos keep their shapes.
- Repeated rows share one interaction model and visual grammar.
- The top bar's links and the dock keep their glass: they are controls over the scene, not reading surfaces, so the panel rule does not reach them (spec 023, §3.3).

## Detail Dialogs (spec 025)

When more content lies below the visible area, show a small downward chevron in the bottom padding. Fade it out at the end and restore it on scrolling back up. Recheck after resize and deferred content changes. Keep this cue decorative, clear of the text and outside the tab order. Preserve keyboard scrolling and focus return.

The dialog scrolls inside its panel. The title, summary and points come first, then the optional blocks, then the links. Only a dialog with blocks widens to at most 58 rem and grows to `min(88vh, 56rem)`. Three or more blocks bring a sticky index. Its underlined entry tracks the current section, and selecting an entry moves focus to the heading below the index. On narrow screens the index scrolls sideways, clear of the close button.

Hairlines separate sections. Headline figures sit side by side, two per row on narrow screens. A vertical timeline shows periods, numbered steps explain a method and each case follows the sequence problem, action, result. Steps and case details stack on narrow screens.

### Charts

- Horizontal bars compare magnitudes from zero. They rank values from largest to smallest unless the author chooses the original order. Each 14 px bar has its value at the tip. On narrow screens the category moves above the bar.
- A single 2 px line shows change over time against three horizontal gridlines starting at zero. The final point carries its value. Hovering over any point reveals its label and value. The chart measures the available width and the labels, then omits intermediate axis labels as needed to keep the last one visible. Type stays at least 12 px.
- In the dialog, numbers and labels use ink. The face accent marks data, timeline ticks and the current index entry. Below 3:1 against `--color-night-800`, those marks use `--color-violet-300`. When one bar is highlighted, its label and value are semibold and the other bars use `--color-chart-context`. Marks stay flat and still.
- Each chart's accessible name gives the heading, minimum and maximum. The “View as table” button reveals all rows for keyboard, touch and screen-reader users. Both the name and the table identify the highlighted bar.

### Evidence images

Each image keeps its aspect ratio and has a visible caption below it. The optional explanation sits beside it on desktop and below it on narrow screens. The alternative text describes the evidence. The owner's privacy review covers all four together, including the text that appears in the machine-readable profile.

## Deep-dive Pages (Secondary)

One exists: the methodology page (spec 022; `src/methodology/methodology.css`). A face's long form otherwise opens in its detail dialog. Any other (the project archive, the full research index) is its own decision. They are reached from the face's calls to action and follow these rules.

- These pages may use the existing static obsidian page styling.
- They are not part of the single-screen experience and may scroll.
- They should still feel like the same system: same typography (the display face for the headings), same palette, same surface vocabulary.
- The cube is not required to be present on these pages.

## Color Tokens

The palette lives in `src/styles/tokens.css`, the single source: page and abyss, obsidian and night surfaces, ink text (tertiary text solid at `#a6afbc`, 9.1:1), the violet signature ("violeta propio" since spec 023: shifted towards red, less electric), steel and ice. `npm run check:tokens` fails on a colour literal outside it and on a token nothing uses. Per-face accents are presentation content (`public/content/visual.json`, ADR 003).

## Typography

- Two families (spec 023): Instrument Sans for reading and interface; Newsreader, a magazine serif, for the name, the eyebrow above each face's title (italic, 0.95 em, never under 12 px), the face titles, the dialog's title and the methodology page's headings. The second title line is Newsreader italic in the title's colour. Self-hosted, weight axis only (ADR 006). The cube's lettering (face label and «OBSIDIAN CUBE») is Instrument Sans too, the same on every system.
- Sentence case everywhere, labels, buttons and the dock included; no tracked uppercase. The dock shows the cube face's label (capitals) in sentence case with CSS, so a label with an acronym would need a field of its own.
- The audited scale, in the stage's base size `s` with pixel floors: labels and metadata max(12 px, 0.8 s); section headings, buttons and dock names max(13 px, 0.87 s); body max(14 px, 0.935 s); row titles max(15 px, s). Nothing below 12 px on any layout.
- Avoid oversized marketing headlines except on true section entrances.
- Use tight, readable editorial blocks.
- Contrast: body text and any label that carries meaning (name and role, eyebrows, dock, CTAs) must meet WCAG AA, 4.5:1 against what is behind it; small text in a custom colour aims for 7:1. Tertiary text is solid `#a6afbc` (9.1:1).
- On high-density desktops, prefer editorial density over spectacle. A 5K display at 250% scaling behaves like a roughly 2048px CSS viewport; the page must not look zoomed-in at that size.
- Desktop content should use wide containers before oversized typography. Keep section H1s below roughly 94px on large CSS viewports unless a specific visual review approves a larger scale.

## Responsive Density

- Review desktops from 1280×720 to 2048×1152, with 1366×768, 1600×725 and 1920×1080 as the reference sizes (the layout check's matrix, `scripts/check-layout.mjs`).
- Use wide page containers, not giant centered blocks.
- Keep first-screen content high enough that the structure is visible without excessive scrolling.
- Avoid using `vw` alone for major typography; always cap with conservative `clamp()` limits.
- Validate with browser scale/DPR combinations, not only raw monitor resolution.

## Motion

- Give the opening to the cube. Reveal the identity after landing, once the content is ready. Reserve the first-click invitation for idle exploration after the intro. Entering a face cancels both a pending invitation and a visible one. Keep it off during reading, direct face visits and dialogs. Respect reduced motion and skipped intros without delaying access to content.

- Use 400-900ms transitions for page/cube shifts.
- Use smooth cubic easing.
- No bounce effects.
- No permanent distracting motion.
- With reduced motion, keep each world in a static pose without pointer parallax, including in the art gallery. Leave manual rotation and face selection available.

### Press feedback

- Every enabled button and link must visibly respond when pressed, even if the pointer was already hovering. Include icon-only controls, text links, the dock, dialogs, contact rows, email and external links. Keep the hit area, layout and focus indicator stable.
- Show a brief change in brightness while held. On the interactive site, a short tap or keyboard activation also gets a smooth release (220 ms, ease-out, at most 3% compression). With reduced motion use brightness alone. Keep the script-free pages CSS-only.
- Let the browser handle mail, new tabs, modifier keys and navigation immediately. Reserve loading indicators for actual pending work. Disabled controls stay quiet.

### Pending actions

- A mail or external link gives its icon a single short movement and opens immediately. A face change uses the dock selection and cube turn. Keep the previous language visible until its replacement arrives, then fade the translated content in place.
- Block duplicate submissions immediately while work is pending. Swap the icon for a fine ring after 140 ms so fast actions skip it. Keep labels and dimensions stable. Use the face accent on dark surfaces and dark ink on filled buttons. Reduced motion keeps the ring still.
- Put the ring where the visitor is waiting. An open dialog keeps its summary and close control available while extra content loads. The art view can show the ring behind the transition once its veil is dark. Restore controls on success, cancellation or failure. Confirm a successful clipboard write with a check mark.

## Harmony Rules

The nine rules every visual change is judged against. They were written in the palette and style labs (2026-11-26 to 28; the lab notes are not in the repository) and are reconstructed here from those notes and from the findings of spec 023 (§1). The outside design audits (spec 023, §9 and `audit-2.md`) applied rules 1 and 3 to 9; rule 2 is set aside by the owner's standing choice to keep the amount of violet for now (spec 023, T-3). The wording of rules 1, 5 and 6 is pending the owner's confirmation.

1. Premium on dark: low saturation, little colour, deep tones for the ambient, no neon glow, no gradient on text, solid fills.
2. Colour means something (an action, a state, the face) rather than decorating, about a tenth of the interface. Not applied today: the owner keeps the current amount of violet as part of the look (spec 023, T-3).
3. One colour per title: no two-tone titles. The second line of a face title is set apart by italic, not by colour.
4. No generic AI-interface look: the patterns listed under Prohibited Visual Patterns, and one even spacing everywhere.
5. Spacing with rhythm: what belongs together sits close, and groups have more air between them; the spacing scales with the screen height so nothing scrolls inside a column.
6. Few typefaces and a clear scale: weight and size carry the hierarchy; no light weights at small sizes.
7. Legibility: nothing below 12 px on any layout; text that carries meaning meets 4.5:1 against what is really behind it (over the scene, not over a flat colour; `scripts/check-stage-contrast.mjs` enforces 4.5:1 at the 5th percentile), and small text in a custom colour aims for 7:1.
8. Consistency: one capitalisation convention (sentence case), one icon language (same size and stroke), alignment that shows hierarchy.
9. Every label says something true and does not repeat what sits next to it.

## Prohibited Visual Patterns

- Generic purple gradients used as decoration (the violet ambient must read as volumetric/nebula light, not as a flat SaaS gradient).
- The generic AI-interface look (spec 023): glass panels framing the content, line icons inside rounded tiles, numbered circles, pill chips, tracked uppercase labels, two-colour titles, gradient or glowing buttons, Sparkles as the AI symbol.
- Decorative orb/bokeh backgrounds.
- Excessive cards.
- Cards nested more than one level deep, or floating outside a block's panel.
- Busy sci-fi dashboards.
- Hero sections that look like a SaaS template.
- Bloom-driven glow.
- Stock-like imagery that does not reveal useful meaning.
- Gold ornament used as luxury decoration without structural purpose.
- Per-face divergence beyond accent color and inner glyph: the frame, bevel, brackets and typography are shared by all six faces (ADR 003).
- Six identical compositions. Each face picks its template (spec 011) so the walk across the cube does not feel like the same poster six times.
- Full-page section overlays that hide the cube (the cube must remain visible in the primary experience).

## Tailwind Implementation

Tailwind is the implementation layer for the whole interface: the home page's chrome, static pages and the admin UI (ADR 006, which supersedes the earlier "static pages and future admin UI" scope; the home migrates by phases, see `docs/architecture.md`). It must follow the Obsidian Interface System above.

Setup:

- Tailwind v4 installed via `@tailwindcss/vite`.
- Tokens defined in `src/styles/tokens.css` using Tailwind v4 `@theme`: colours (page, obsidian, night, ink, violet, steel, ice), type roles (`text-name`, `text-face-title`, `text-label`…), spacing, motion and the layout-mode variants (`desktop`, `desktop-short`, `stacked`, `narrow`…). `npm run check:tokens` fails on a colour literal outside it.
- Three.js scene styling stays controlled by scene code and focused CSS — Tailwind does not improvise around the cube material or 3D scene.

Token rules:

- Use project tokens first (`src/styles/tokens.css`); there is no other palette, Tailwind's default one is removed.
- Avoid arbitrary colors unless there is a documented design reason.

Usage rules:

- Use Tailwind for layout, typography, spacing and states across the interface; hand-written CSS only where utilities are poor (canvas, scrims, keyframes), commented with why.
- Prefer reusable React components for repeated page patterns (planned components tracked in `docs/roadmap.md`).
- Do not introduce generic SaaS/landing-page visual patterns.
- Keep pages semantic and readable for recruiters and AI parsers.
