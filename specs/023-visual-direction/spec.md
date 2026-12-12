# 023: Visual Direction, an Authored Look

**Status:** accepted (2026-11-29): revised after its audit (`audit-1.md`); the owner took D-1 to D-3 as recommended the same day. It is a large change: it amends ADR 006 (typography), raises the first-view budget, changes the kernel's eyebrow fallback and a gate (`check-layout.mjs`), and touches every stage template. §3.7, the worlds in each face's colour, was added on 2026-12-02 at the owner's request; he took its decision, D-4 (*tenue*), the same day.
**Builds on:** ADR 001 (spectacle as retention), ADR 003 (per-face accent and glyph), ADR 006 (frontend architecture: tokens, Inter), spec 011 (stage compositions), spec 022 (the methodology page), `docs/visual-direction.md`. Pending-work panel, item dt-51.
**Evidence:** the style lab the owner used (a local clone, not in the repository), its captures, and four rounds of an external design audit (§9).
**Units:** KiB (1,024 bytes) throughout, as `check:budget` prints them.

## 1. Problem

A friend's first reading of the live site was that it "looks very Claude": an AI-made interface. The owner agreed (dt-51). Measured against nine harmony rules, the AGENTIC face showed the generic AI look in concrete places:

- an electric violet (`#7a6dff`, `#b8aeff`, `#7445ff`) that is the default colour of AI interfaces, in the scene and in the interface;
- a two-colour title (white line, violet line);
- glass panels framing the content, cards inside cards, line icons inside rounded tiles, numbered circles, pill chips;
- tracked uppercase labels everywhere (eyebrows, dock, labels, buttons) and a Sparkles icon as the AI symbol;
- one even spacing throughout, so related things are not closer than unrelated ones;
- text that is too small or too faint: tertiary text at 60 % opacity (5.3:1), labels and the language switch near 10 px;
- labels that repeat what is next to them ("Specification" above "Project specs").

## 2. Outcome

The same site, structure and content, with a look that reads as authored:

1. **Palette "violeta propio"**: a violet shifted towards red and less electric, in the scene and in the interface (§3.1).
2. **Typography "Editorial"**: Newsreader (a magazine serif) for the name and face titles, the second title line in italic in the same colour; Instrument Sans for everything else (§3.2).
3. **Structure "Abierto"**: no glass panels; the text sits on the scene with a soft dark veil; rows with hairlines instead of boxed cards; chips as dot-separated text; numbers as plain tabular figures (§3.3).
4. **Icons "fine, without tile"**: 16 px, 1.5 px stroke, in the face accent, no tile or circle; the AGENTIC face uses its own glyph from the cube instead of Sparkles (§3.4).
5. **Legibility and labels** as the external audit approved them: a type scale with floors, solid tertiary text at 9.1:1, sentence case, no redundant labels, a solid primary button (§3.5).
6. **Spacing with rhythm** that scales with the screen height, so nothing scrolls inside the columns on short screens (§3.6).

## 3. Design

### 3.1 Palette

The values are the lab's, which the owner approved by eye (T-1). One row per token or literal, with its real current value. Other per-face accents do not change (ADR 003).

| Where | Today | New |
|---|---|---|
| `--color-violet-deep` (`tokens.css`) | `rgb(116 69 255)` | `#7a52b8` |
| `--color-violet-haze` (`tokens.css`; the page glow in `shell.css`) | `rgb(120 90 200)` | `#7a52b8` |
| `--color-abyss` | `#08050d` | `#08060c` |
| `--color-abyss-glow` | `#100820` | `#140c1c` |
| `--color-violet-300` (accent tint used by the dialog, the nudge, the art mode) | `#b8aeff` | `#b89ad9` |
| `--color-violet-200` (light tint, filled button) | `rgb(196 188 255)` | `#d6c4ec` |
| `--color-violet-500` (focus ring, faint borders, dialog glow) | `#7a6dff` | `#9f75cd` |
| World theme `lineColorRgb` (`vector-worlds/base/theme.ts`) | `0x7445ff` | `#7a52b8` |
| World theme `particleColor` | `#9d7bff` | `#a685d6` |
| World theme `horizonGlowColor` | `#7956ff` | `#7a52b8` |
| World theme `background`, canvas background and fog (`CubeScene.tsx`) | `#08050d` | `#08060c` |
| Cube halo layers, landing ring (`CubeScene.tsx`, `LandingRing.tsx`), sparks | `#b8aeff`, `#8a7eff`, `#6b66ff` | `#c9b3e6`, `#a685d6`, `#7a52b8` |
| Scene lights (`CubeScene.tsx`): key, two fills, spot | `#7a6cff`, `#5a5cff`, `#9387ff`, `#9aa0ff` | `#7a52b8`, its mix with black at 15 %, `#a685d6`, `#a685d6` mixed with white at 25 % |
| Tick ring (`tickRing.ts`), major and minor | `#dcd6ff`, `#8d82ff` | `#c9b3e6` mixed with white at 30 %, `#a685d6` |
| Cube face glow and shine (`PremiumCube.tsx`) | `rgb(140 130 255)`, `rgb(132 123 255)`, `rgba(170,160,255,.6)` | from `#7a52b8` and `#c9b3e6`, same alphas |
| AGENTIC accent: `visual.example.json`, and the owner's `visual.json` (§4) | `#b8aeff` | `#b89ad9` |
| `theme-color` (`renderSeo.ts`) | `#08050d` | `#08060c` |
| Fallback page link (`public/seo-fallback.css`) | `#b8aeff` | `#b89ad9` |

Mixed values are computed once and written as literals in scene code (scene code may hold colour literals, `tokens.css` header). Tests that assert the old colours change with them: `visualContent.test.ts` (the AGENTIC accent) and `tickRing.test.ts` (the tick colours).

Kept, as non-goals (§5): the baked environment reflection (`obsidian-hall.cubeuv.webp`), the share image and the favicon (`favicon.svg`, `#7a6dff`).

### 3.2 Typography and its weight

- **Families.** `--font-sans` becomes Instrument Sans; a new `--font-display` is Newsreader. Both self-hosted from `@fontsource-variable`, Latin subset, as Inter is today (ADR 006). Inter is removed from `src/main.tsx` and `src/methodology/methodology.css`.
- **Where the display face goes:** the name in the top bar, the eyebrow above each face's title (italic, 0.95 em of the stage text, so never under 12 px; the lab's Editorial option, which the owner approved), the face titles, and on the methodology page its `h1` and `h2`, so the deep-dive page stays the same system (`docs/visual-direction.md`, Deep-dive Pages). Everything else is Instrument Sans.
- **The cube's lettering** (each face's label and «OBSIDIAN CUBE», drawn into the face textures by `PremiumCube.tsx`) is Instrument Sans 400, drawn again once the font is ready, since a canvas does not wait for web fonts. Added on 2026-12-02: the dt-52 inventory found that the canvas had always asked for «Inter», a family the page never declared under that name, so every system drew its own fallback (Arial on Windows, Helvetica on a Mac); the owner chose Instrument Sans over Newsreader and over leaving it, from a comparison of the three.
- **Weight-only files.** The lab used Newsreader with its optical-size axis (132,000 bytes upright, 146,872 italic). The owner chose the weight-only files on 2026-11-29 (T-5): 58,084 upright, 64,520 italic. The cost is that the 40–80 px title is drawn from the text-size master, a little heavier than in the lab; §7 compares them.
- **Files on every first view** (Latin, woff2, already compressed):

  | File | Bytes |
  |---|---|
  | Instrument Sans, weight axis, upright | 30,092 |
  | Instrument Sans, weight axis, italic (D-3) | 31,828 |
  | Newsreader, weight axis, upright | 58,084 |
  | Newsreader, weight axis, italic (the second title line) | 64,520 |
  | **Total** | **184,524** |
  | Inter, removed | −48,256 |
  | **Difference** | **+136,268 (+133.1 KiB)** |

  With the optical-size files it would have been +285.7 KiB with the Instrument Sans italic and +254.6 KiB without it.
- **All four are preloaded.** `check:budget` requires every built file in `alwaysLoaded` to be announced by each page (`check-budget.mjs`, "Not preloaded from"), and the italic Newsreader draws the title's second line on every face, so loading it late would only shift the title (layout shift) after the first paint. `preloadLatinFont` in `vite.config.ts` matches the four file names instead of Inter's. `font-display: swap` stays.
- **The budget** (`scripts/checks/budget.json`) only goes up by a spec. Today the heaviest first view is 452.8 KiB against a 457.0 KiB limit (last measured 2026-11-24). This spec replaces Inter's entry in `alwaysLoaded` with the four files and raises `limitBytes` by the measured difference plus the usual 1 %, with the reason in `raises`. The performance gate (spec 019) is a draft and not in force; when it lands it measures this build.
- **Type roles: two layers, as today.**
  - The **stage** (top bar, compositions, dock) is sized in `stage.css` in em of `s = clamp(13px, min(1.1vw, 1.95vh), 19px)` (`stage.css`, `.stage`). That is where the approved scale goes, with pixel floors:

    | Role | Size |
    |---|---|
    | Labels, metadata, chips, the counter (weight 500), the dock's second line, the top bar's keywords | max(12 px, 0.8 s) |
    | Section headings, buttons, dock names, proof numbers, the top bar's links | max(13 px, 0.87 s) |
    | Body: summary, row descriptions | max(14 px, 0.935 s) |
    | Row titles | max(15 px, 1 s) |
    | Face title | 2.8 em, Newsreader 500; second line italic 400, same colour |
    | Name | 1.95 em, Newsreader 500 |

  - The **rem roles in `tokens.css`** (`text-label`, `text-cta`, `text-hint`, `text-strip`, `text-rail-title`…) used by `DetailDialog`, `PillButton`, `SegmentedControl`, `RotateHint`, the nudge and the art mode keep their sizes where they are at least 12 px and rise to 0.75 rem (12 px) where they are smaller; all lose `letter-spacing` above 0.02 em and the uppercase. The comment "Labels are uppercase and tracked" goes. `check-tokens.mjs` keeps forbidding arbitrary sizes in components.
- **Phones.** Today's stacked floors (`stage.css`, `max(11px, 0.68em)` for labels, 16 px for body) rise to the same 12 px label floor; the body floors stay. So the 12 px floor holds on every layout. The dock's labels are 12 px on phones; at 320 px the dock hides its icons so «Investigación» still fits in full (dp-08).
- **ADR 006 is amended** in its Typography line: Instrument Sans and Newsreader, self-hosted, Latin subset, weight axis only, all four files preloaded. `docs/architecture.md`'s font row follows.

### 3.3 Structure

What the lab built for the Showcase template (AGENTIC), applied to the six templates by the same rules. Spec 011 keeps each face's template; only the surface vocabulary changes:

- **No glass panels.** `.st-panel` loses its border, blur, shadow and corner marks; a radial veil of `--color-night-950` at 82 % keeps the text legible over the scene.
- **Rows, not boxed cards.** Repeated items (proofs, steps, catalog entries, ledger lines, reading notes, channels) are rows separated by a hairline (`--hair`), not boxes inside the panel. A featured item is marked by a 2 px accent rule on its left, not a box.
- **Chips as text**: dot-separated, tertiary colour, no pill.
- **Numbers as text**: tabular figures in the accent; the numbered circles (`.st-tile`, `sh-steps`, and their equivalents in the other templates) go.
- **One-colour titles.** The second title line (`.st-title__accent`, `stage.css`) keeps the title's colour in italic, with no gradient fill.
- **Column caps** on wide screens: the left block `clamp(34em, 28vw, 44em)`, the right block `clamp(36em, 28vw, 46em)`, so lines stop stretching on ultra-wide screens. Templates without two blocks cap their reading measure the same way.
- **Stacked and phone layouts.** The composition already scrolls in one column under the cube; the veil there is a vertical gradient of the same colour behind the column, the rows and hairlines are the same, and contrast is measured at 390×844 (§6).
- **What else the rules reach**: the detail dialog (`DetailDialog.css`: its glass, gradient and glow follow the panel rule), the nudge (`cubeNudge.css`) and the art mode controls (`src/app/artMode.css`) take the new palette and the sentence-case labels; their shapes stay.
- **What keeps its glass**: the top bar's links and the dock. They are controls over the scene, not reading surfaces, so the panel rule does not reach them (the audit of the built change, I-9).

The five templates the lab did not design (Case, Catalog, Ledger, Reading, Channels) get these rules applied by the builder and are shown to the owner face by face before the merge (D-1, §7).

### 3.4 Icons and the AGENTIC glyph

- Every functional icon in the stage, the top bar, the dock, the dialog, the nudge, the rotate hint and the art mode: 16 px, 1.5 px stroke, `currentColor` (in the face accent inside a face), no tile, border or circle. Brand logos (GitHub, LinkedIn) keep their own shapes. One exception: the arrow between the before and after columns of the case template is a 20 px separator, not a control (1.5 px stroke too).
- `StageIcon`'s `sparkles` entry draws the AGENTIC face's own glyph, the same geometry `drawFaceGlyph` (`PremiumCube.tsx`) paints on the cube: a double diamond with a cross and a core. This is what `docs/visual-direction.md` asks ("Icon styles that do not match the cube glyph geometry" is a prohibited pattern). The icon name in `visual.json` stays `sparkles`, so no content changes; a later rename is out of scope.

### 3.5 Legibility, case and labels

- **Tertiary text** (`--ink-3` in `stage.css`) becomes solid `#a6afbc` (a new token in `tokens.css`): 9.1:1 on `#08060c`, 7.9:1 on the violet haze `#1c1530`, instead of 60 % of `--color-ink-300` (5.3:1). Secondary text stays at 8.3:1, the accent `#b89ad9` is 8.3:1, dark text on the primary button 8.4:1.
- **Sentence case comes from removing CSS.** The interface dictionaries (`copy.ts`) are already in sentence case ("Explorar el cubo", "Contemplar"); the uppercase comes from `text-transform: uppercase` in about thirty rules across `stage.css`, the template sheets, the dialog, the nudge and the art mode. They go, with their letter spacing.
- **The dock and the cube face share `label`**, which is uppercase because the cube face draws it in capitals. The dock shows it in sentence case with CSS (`text-transform: lowercase` plus `::first-letter` uppercase). That breaks an acronym inside a label ("I+D" would read "I+d"). Today's six labels are single words without acronyms; `docs/visual-direction.md` will say that a label with an acronym needs the dock to read a separate field, a later change.
- **The proof's kind label** ("Specification", "Decision", "Quality gate") is a required slot of the Showcase schema (`compositions.ts`, `proofs[].kind`) and the composition test checks that every slot is in the rendered text (`StageComposition.test.tsx`). It stays in the markup as text for screen readers (a visually hidden class), so the sighted reader does not read it twice and the slot, the schema and the test do not change. The external audit found it redundant next to the proof title, which already names the artefact.
- **The primary button is solid**: the accent as background, dark text, no gradient, no glow.
- **An eyebrow can be absent** (D-2). The schema already allows it (`siteContent.ts`, `eyebrow` is optional, with a minimum length of 1), and the admin's form already drops an optional text field left blank (`server/admin/form.js`). What prevents it is the fallback: `normalizeSections` fills a missing eyebrow from the example even when the face is published. The change: a face present in the published content takes its eyebrow from there only, and an absent eyebrow renders nothing; a face missing from the published content still takes the whole example. `Heading` (`blocks.tsx`) and `Catalog.tsx` skip the eyebrow paragraph and its mark when it is empty; the counter keeps its line. Tests: `siteContent.test.ts` gains the case of a published face without an eyebrow; `StageComposition.test.tsx` checks the eyebrow only when the face has one.

### 3.6 Spacing that holds on short screens

The floors of §3.2 stop the text from shrinking with the screen height, and a fixed 32 px gap made the left column scroll internally on short screens (89 px at 2000×675, 53 px at 1280×720, measured in the lab). Gaps scale with the height instead:

- between groups: `clamp(14px, 2.3vh, 32px)` left, `clamp(12px, 2.2vh, 28px)` right;
- inside a section heading: `clamp(4px, 0.8vh, 8px)`;
- a row's minimum height: `clamp(22px, 3.2vh, 28px)`; a proof row's vertical padding `clamp(8px, 1.5vh, 14px)`.

Measured in the lab on AGENTIC: no internal scroll at 1280×720 (1 px), 1366×768, 1536×864, 1920×1080, 2000×675 and 2560×864. The other templates follow the same rule and are measured the same way (§6).

On a short desktop (the `desktop-short` mode, under 900 px tall) the gaps, the row padding and the panel's top and bottom shrink faster with the height: between groups `max(8px, 5.4vh − 27.9px)`, a row's padding `max(6px, 3.1vh − 14.4px)`, both equal to the values above at 900 px; the panel's padding `clamp(0.7em, 5.2vh − 24px, 1.6em)` on top and `clamp(0.65em, 4.4vh − 20px, 1.35em)` below; the SECURITY console's rows `clamp(0.2em, 2.2vh − 12px, 0.5em)` and its body a little tighter; the face title `clamp(2.2em, 2.8em + 3.2vh − 28.8px, 2.8em)`, 2.8em at 900 px and about 2.25em at 675 px. On a 320 px phone the case template's legend wraps instead of running past its block. Added on 2026-12-05, after CI found that every field at its budget overflowed PRODUCTS, SECURITY and AGENTIC at 1600×725 and PRODUCTS at 1366×768, and the full matrix also AGENTIC and SECURITY at 2000×675, AGENTIC at 1280×720 and SYSTEMS at 320×568 (audit-2.md). Body, label and row text sizes do not change.

### 3.7 The worlds in each face's colour (D-4)

The owner asked on 2026-11-26 (dt-51) that the background worlds take each face's colour instead of the violet, and that it be tried before deciding («hay que hacer pruebas»). The look of §3.1 to §3.6 was approved with violet worlds; this section adds the face colour as an option the owner takes by eye (D-4), built and measured so that his choice is the only step left.

- **One source.** Every colour a world draws with is a role in `vector-worlds/base/theme.ts`, written once in the approved violet of §3.1: the line work, particles, horizon glow and lamps of every world; the point and glow sprites; PRODUCTS' boxes (body, edges, corners, beam, dust, the floor's reflection); SECURITY's impact flashes and sparks; CONTACT's signals. Before, PRODUCTS, SECURITY and CONTACT held their own violet literals.
- **How a face's world takes its colour.** Each role's hue turns in OKLCH by the difference between the face accent's hue and AGENTIC's approved accent (`#b89ad9`), at the same OKLab lightness, so a copper or a sea-green world sits at the light level of the violet one and the text over it keeps its contrast (§6, item 9). Out of the sRGB gamut the chroma comes down at the same hue; no channel is clipped, which would shift the hue.
- **Three tints.** *violeta*: every world in the violet, as approved; *cara*: the face's hue at the violet's chroma; *tenue*: the face's hue at half the chroma.
- **What does not turn.** AGENTIC's world: it is the reference and stays the approved violet in every tint, whatever accent is typed for it in the admin. The background and fog `#08060c`. CONTACT's signals, which stay sand (CONTACT's own colour; turned with the rest they would go cyan). The cube, its halo, the platform and landing rings, the scene lights and the interface (§3.1).
- **Where it reaches.** The embedded world (`VectorWorldStage`, from `CubeScene`) and the art-mode gallery (`ArtModeCanvas`) take the face and its accent from the resolved sections; a React context (`worldTheme.ts`) scoped to the world's subtree hands the theme to the world's components. `worldThemeFor` keeps one theme object per accent and tint, so a world rebuilds its materials only when its colour changes, and in the violet tint never.
- **The choice.** The tint is one constant, `CHOSEN_TINT`: *tenue* since D-4 (2026-12-02). `?mundos=violeta|cara|tenue` overrides it for the visit in development builds only (`import.meta.env.DEV`); the owner compared the three with it in a preview before deciding.

## 4. What the owner changes in the admin

Content is the owner's (ADR 005); this spec changes the committed examples to match and gives the owner the list. After the deploy:

1. AGENTIC accent in `visual.json`: `#b89ad9`.
2. AGENTIC eyebrow: left blank, which removes it (D-2), since "Ingeniería agéntica" repeats the title "Productos agénticos".
3. Titles in sentence case, both locales: "Productos agénticos" / "Agentic products", and the other five faces the same way.
4. Role: "Ingeniero de productos agénticos" / "Agentic product engineer".
5. Eyebrows and calls to action in sentence case where they are not proper names (GitHub stays).

The cube faces' `label` stays uppercase. In the committed Spanish example the AGENTIC eyebrow becomes «Posicionamiento», as the English one («Positioning»), so the example keeps an eyebrow on every face for the faces the owner has not written.

## 5. Non-goals

- The cube's geometry, materials and its intro; the worlds' shapes and motion. Only their colour changes: the violet of §3.1 and, if the owner takes a face tint (D-4), the face's hue of §3.7.
- The baked environment reflection, the share image (`og-image.jpg`) and the favicon: they keep the old violet; a later item if the difference shows.
- Two sets of old values stay on purpose: the cube's neutral highlights in `PremiumCube.tsx` (the inner glow's middle stop `rgba(60, 50, 140, 0.08)` and the shine's `rgba(214, 214, 255, 0.95)`), part of its material rather than of its violet; and the development showcase page (`src/features/dev/VectorWorldShowcase.css`), which only a development build loads and never ships.
- Other faces' accents (ADR 003).
- The admin's interface (`server/admin/`).
- The amount of violet (rule 2 of the audit): the owner keeps it as part of the look for now (T-3).
- Reduced motion: unchanged (`stage.css` and the scene already honour it); nothing here adds motion.
- New content, new sections or new features. This is polish (owner: «pulir, no agregar cosas nuevas»).

## 6. Acceptance

1. `npm run build`, `lint`, `typecheck:server`, `npm test`; `check:budget` (new limit, four fonts preloaded), `check:privacy`, `check:docs`, `check:tokens`, `check:layout -- --full --worlds`, `check:layout -- --content=stress` (every field at its budget, default and `--full`, as CI runs it), `check:admin`.
2. **The layout check grows** (`scripts/check-layout.mjs`, a gate):
   - `FULL_VIEWPORTS` adds 2000×675 and 2560×864, the wide and short screens the owner uses;
   - `font-not-loaded` checks each family and style it needs (Instrument Sans upright, Newsreader upright and italic) after the face is shown, with `document.fonts` faces whose `status` is `loaded`, not `fonts.check`, which passes for a family no face declares; a test with a missing file makes it fail;
   - internal scroll in a stage column is already a failure (`block-N-overflows`, a block whose `scrollHeight` passes its `clientHeight` by more than 1 px), so the two new viewports put the short screens under it.
3. **Contrast over the scene.** The layout check runs without WebGL, so it cannot see the scene behind the text. A local script (`scripts/check-stage-contrast.mjs`, run with WebGL by the builder before the merge, not in CI) renders each face at 1366×768, 2000×675 and 390×844, samples the pixels behind every stage text element with the text hidden, and reports the worst contrast per element. Per element it reports the worst pixel and the 5th percentile, so one anti-aliased line of a world crossing a glyph does not decide alone. Pass: the 5th percentile at 4.5:1 or more for every element (the 7:1 of the audit is the flat-background value of the tokens, §3.5). The result goes into `audit-2.md`.
4. No text below 12 px on any layout.
5. axe (WCAG AA) clean on the six faces at 1366×768 and 390×844, and on the methodology page.
6. The art mode controls and the detail dialog keep AA contrast and use the new type.
7. The external design audit, rules 1 and 3–9, passes on the six faces (§9).
8. The owner reviews captures of the six faces at 1366×768, 2000×675 and 390×844 before the merge.
9. **The worlds' colour** (§3.7): unit tests of the theme (`theme.test.ts`: the violet reproduced exactly, the lightness kept, the gamut, the half chroma of *tenue*, AGENTIC's world and CONTACT's signals unchanged); the contrast over the scene (item 3) and `check:layout -- --worlds` measured with each face tint (`QUERY=mundos=tenue`, `QUERY=mundos=cara`, while a production build still read the override), results in `audit-2.md`; the owner compares the three tints before D-4. Since D-4 a production build draws *tenue*, which the default runs of both checks measure; another tint is measured with `check-stage-contrast.mjs` against a development server.

## 7. Validation

- Captures of the six faces at 1280×720, 1366×768, 1920×1080, 2000×675, 2560×864, 768×1024 and 390×844, before and after.
- The title with the weight-only Newsreader beside the lab's optical-size version, at 1366×768 and 2560×864.
- The walkthrough (`scripts/walkthrough.mjs`), the art mode, the dialog and the methodology page.
- After the deploy, `check:live` once.

## 8. Decisions

Taken by the owner:

- **T-1** (2026-11-27): palette "violeta propio".
- **T-2** (2026-11-28): the combination Editorial + Abierto + fine icons, with the corrections the external audit required (round 3 approved 2026-11-28; round 4, after the spacing change, approved 2026-11-29).
- **T-3** (2026-11-28): the amount of violet stays for now.
- **T-4** (2026-11-29): the AGENTIC eyebrow goes; English titles in sentence case; the cube's mip bias stays at −1 (as live).
- **T-5** (2026-11-29): weight-only font files (+133.1 KiB instead of +285.7 KiB).

Superseded by T-2: the owner's decision of 2026-10-14 on panels ("one level of nesting", black glass surfaces as the card language) in `docs/visual-direction.md`.

Taken by the owner on 2026-11-29, each as recommended (a):

- **D-1. Scope.** (a) All six faces in this change, the five templates the lab did not cover designed by the same rules and reviewed face by face before the merge; (b) the global part (palette, type, icons, legibility) on all faces and the open structure on AGENTIC only, the other templates later. Recommended: (a). The fonts and the palette change every face anyway, and two surface vocabularies side by side contradict "same system" (`docs/visual-direction.md`).
- **D-2. The eyebrow fallback.** (a) A published face with no eyebrow shows none (§3.5); (b) keep the fallback and add a "hide eyebrow" switch to the schema. Recommended: (a): the field is already optional and the admin already drops it when blank; the fallback exists for faces the owner has not written at all, which keep it.
- **D-3. Body italic.** The owner's summaries use emphasis in italic ("*impacto real*"). (a) Ship Instrument Sans italic (+31.1 KiB, counted above); (b) let the browser slant the upright (no bytes, a cruder shape). Recommended: (a).

- **D-4. The worlds' colour** (§3.7). (a) *tenue*; (b) *cara*; (c) *violeta*, as approved. Recommended: (a). **Taken: (a), on 2026-12-02**, by eye from the comparison of the three in the preview; the owner confirmed the same day that AGENTIC's world stays in the exact approved violet in *tenue* rather than at half chroma like the others. Each face is recognised by its world's colour, while AGENTIC, the first screen, stays the one world in the full approved violet: the owner's concern (2026-11-26) was that six colours could break the harmony AGENTIC sets. At half chroma the five other worlds read as tinted rather than coloured, at the violet's light level; *cara* makes them as saturated as the violet, the copper of PRODUCTS reading close to red; *violeta* keeps one colour everywhere and gives up the face cue.

## 9. External design audit

The AGENTIC face of the lab was audited by an outside model (OpenAI Codex, images only, no code) against the nine rules of §1, rule 2 excluded by T-3:

- round 1: did not pass (two-tone title, tile icons, uppercase, small and faint text, redundant labels);
- round 2: did not pass (a gradient and glow on the primary button; title case in Spanish titles);
- round 3: passed (2026-11-28);
- round 4: passed after the spacing change of §3.6, at 1280×720, 1366×768, 2000×675 and 2560×864 (2026-11-29).

The audit of the six built faces is acceptance item 7, and its answer is summarised in `audit-2.md`. The lab rounds' prompts and answers stay in the owner's lab notes, not in the repository (they show placeholder content and a local build).

## 10. Files and documents that change

- **Code:** `src/styles/tokens.css`, `src/index.css`, `src/main.tsx`, `src/methodology/methodology.css`; the stage: `stage.css`, `blocks.tsx`, `StageIcon.tsx`, `StageTop.tsx`, the six template sheets and the templates `Case.tsx`, `Catalog.tsx`, `Ledger.tsx`, `Reading.tsx`; `src/features/faces/DetailDialog.css` and `DetailDialog.tsx`; `src/features/navigation/cubeNudge.css`, `CubeNudge.tsx`, `RotateHint.tsx`; `src/app/artMode.css`; `src/ui/PillButton.tsx`, `SegmentedControl.tsx` and `ornaments.css`, with `Eyebrow.tsx`, `GlyphTile.tsx`, `NumberBadge.tsx` and the `.glyph-tile` style removed (nothing used them; the owner's yes, 2026-12-03); the scene files of §3.1, with `PremiumCube.tsx` and the new `labelFont.ts` for the cube's lettering; `src/kernel/siteContent.ts`, `src/kernel/seo/renderSeo.ts`, `public/seo-fallback.css`, `public/content/*.example.*`, `vite.config.ts`, `package.json` and `package-lock.json` (the two font packages in, Inter out).
- **Tests:** `siteContent.test.ts`, `StageComposition.test.tsx`, `visualContent.test.ts`, `tickRing.test.ts`, `edgeHeaders.test.ts` (it names Inter's file to check its cache header; it takes one of the new files); new: `scripts/checks/fonts.test.ts`, `theme.test.ts`, `labelFont.test.tsx`.
- **Gates:** `scripts/check-layout.mjs` and its known list `scripts/checks/layout-known.json` (empty today; any new entry needs a reason), `scripts/checks/budget.json`; new: `scripts/checks/fonts.mjs` (the fonts the layout check requires) and the local `scripts/check-stage-contrast.mjs` (with its `QUERY` option, for a dev server).
- **The worlds (§3.7):** `src/features/scene/vector-worlds/base/theme.ts`, and new: `worldTheme.ts`, `useDisposable.ts`, `theme.test.ts`; `materials.ts`, `textures.ts`, `plexusGpu.ts`, `VectorPlexusField.tsx`, `VectorWorldStage.tsx`; the worlds that hold colour (`productsWorld.tsx`, `systemsWorld.tsx`, `arrowShieldWorld.tsx`, `researchWorld.tsx`, `contactWorld.tsx`, `contactNetwork.ts`); `CubeScene.tsx`, `ArtModeCanvas.tsx`, `src/app/ArtModeLayer.tsx`, `src/app/Experience.tsx`.
- **Documents:** ADR 006 (Typography); `docs/visual-direction.md`: Visual Identity and Surface rules (glass, obsidian cards, corner marks, the 2026-10-14 nesting rule), Cube Rules (the AGENTIC accent; the default lives in `visual.example.json`, not in `faces.ts`), Color Tokens, Typography (the sans-serif line, the eyebrow, the cube's lettering, the contrast line: muted text is now at least 7:1), Prohibited Patterns (tracked uppercase labels, tile icons, numbered circles), Deep-dive Pages (the display face), The worlds' colour; `docs/architecture.md` (the font row, the ui primitives, the world palettes); `docs/assets.md` (the fonts' licences); `specs/README.md`; `AGENTS.md` only if a rule there names Inter or the old colours.
