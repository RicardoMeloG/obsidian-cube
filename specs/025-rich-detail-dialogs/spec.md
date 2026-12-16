# 025: Rich Detail Dialogs, the Place of the Evidence

**Status:** draft (2026-12-05), revised after its first audit (`audit-1.md`, the same day); brought up to date with `main` on 2026-12-12 (spec 019's `check:perf` landed, and the first view's headroom is measured, §3.5); revised after audit 2 (`audit-2.md`, the same day, aXet with GPT-6.1 Terra and Claude Sonnet 5.5); accepted by the owner on 2026-12-12 with every recommendation, (a) in D-1 to D-10. A large change: it extends the kernel's content contract (`detail`), the admin's generated form and its media upload, the publish rules, two gates (`check-layout.mjs`, `check-budget.mjs`) and the machine layer.
**Builds on:** ADR 002 (evidence before spectacle), ADR 003 (per-face accent and glyph), ADR 005 (content is the owner's; a pure kernel), ADR 006 (frontend architecture, tokens), spec 011 (compositions, the detail dialog, layout budgets, the admin's form and media, AD-01, AD-03), spec 023 (the authored look: palette, type, open structure, the 12 px floor), spec 019 (`check:perf`, what a visitor waits for), `docs/visual-direction.md`, the obsidian-cube-designer skill (written on its own branch, dt-51 of the owner's pending-work panel).
**Prototype:** a scratch page outside the repository renders the SEGURIDAD dialog with invented content (§3.12); nothing of it ships.
**Units:** KiB, as `check:budget` prints them.

## 1. Problem

The owner, on 2026-12-05: «los modales los pensé para precisamente mejorar lo rígido que es ahora el sitio y ampliar el contenido que ahora mismo el sitio quería reducirlo a solo títulos, esto ocurre con los demás modales, la idea es mantener la estética o filosofía de diseño que ahora tenemos con nuestra skill pero ampliarla a otros aspectos como implementar gráficos, imágenes, diseño siguiendo la misma filosofía».

Today a face's detail dialog (`src/features/faces/DetailDialog.tsx`) holds a title, a summary, a list of points and link tiles (`detail` in `src/kernel/siteContent.ts`). The single-screen stage is right to keep each face to a summary; what is missing is the place for the evidence a reader asks for next: figures, a method, cases, a timeline, the image of a certificate. SEGURIDAD, which the owner wants to refocus on ethical hacking (method, anonymised cases, teaching), cannot carry that in a paragraph and bullets.

**Why typed blocks here, when spec 011 AD-01 rejected free blocks.** AD-01 rejected a page builder for the stage: one screen, no scroll, a template per face with a budget per slot. The dialog is the opposite case: it is the long form and scrolls inside its own panel (`docs/visual-direction.md`, Deep-dive Pages). What keeps it from becoming a page builder is that the blocks are a closed set of typed kinds, at most twelve, each with its own budgets, drawn by the site, never free HTML or layout.

## 2. Outcome

1. The detail dialog of every face can hold **blocks** the owner fills in the admin: figures, ranked bars, a line, a timeline, method steps, cases (problem, action, result), evidence images with caption, and text (§3.1).
2. Charts are **drawn by the site** from the owner's numbers, without a chart library, in spec 023's language (§3.6).
3. A long dialog gets an **index**, scrolls inside its panel, and works on a phone (§3.4).
4. The **first view grows only by the schema** the kernel already parses at load, measured and recorded; the blocks' text (D-10), their renderer, its styles and images load when a dialog opens (§3.5).
5. Every chart has a **text equivalent**, every image an alternative text, text at 4.5:1 and marks at 3:1 over the dialog surface (§3.7).
6. Uploaded images carry **no metadata**, enforced by the server; evidence images pass a **publish reminder** (§3.8).

## 3. Design

### 3.1 The content model

`detail` keeps its four fields (`title`, `summary`, `points`, `links`), so every published document parses and renders as today. The blocks live apart, in `detail.{en,es}.json` (D-10 (a)): per face, an ordered list of typed blocks (a discriminated union on `kind`, which the admin already renders as a select, §3.10). `site.{en,es}.json` does not change.

**Where the rules live** (as spec 011 does for the stage): the schema in `src/kernel/detailBlocks.ts` holds only the shape (kinds, required fields, numbers as numbers). Everything that bounds an amount is a publish rule, as `AGENTS.md` asks of item counts: the list lengths and the length budgets go in `src/kernel/layoutBudgets.json` under `blocks.kinds`, by kind and slot as the compositions' do (`bars` → `items[].label`, …); and `detailRules.ts` checks them with what a schema cannot (`value ≥ 0` and at most two decimals and under 10⁹, the `highlight` index inside `items`, at most twelve blocks). Rich-text budgets count visible characters (`visibleLength`).

**One bad block never costs the document.** The site parses the whole document at load and falls back to the example when any field fails (`loadSiteContent`, `src/features/content/loadContent.ts`), so a strict union there would send the whole document to its fallback over one block of a kind this build does not know (content written by a newer admin before the deploy) or one malformed block. The load-time schema therefore parses each block on its own and drops the ones that fail (`z.catch` to a dropped entry, filtered before rendering); the admin checks the same blocks with the strict union before it publishes, an error in both phases like the rest of the shape. A test publishes a document with an unknown kind and a malformed block and finds every other block and face rendered.

**One source for both forms.** One module, `src/kernel/detailBlocks.ts`, holds a schema per kind and their strict union, with the admin's metadata, so the form renders from it. The load-time schema wraps each block of that union in `z.catch`, and the content service validates the blocks with the strict union in the same step as the shape. Both forms are built from the same per-kind schemas, so they cannot drift; a test parses one document with both.

Every block has a `heading` (up to 32 characters, plain text): the section's title in the dialog and its entry in the index. A chart's heading is its title; there is no second title field.

| `kind` | Fields: limits, plain (P) or rich (R) text | Renders as |
|---|---|---|
| `figures` | `items`: 2 to 4 of `value` (P, up to 10: «12», «100 %», «4,2 s») and `label` (P, up to 60) | A row of figures separated by hairlines |
| `bars` | `unit` (P, optional, up to 12); `items`: 2 to 8 of `label` (P, up to 28) and `value` (number ≥ 0); `highlight` (optional index); `order` (`value` by default, or `given` for an order of its own); `caption` (P, optional, up to 160) | Horizontal bars from one baseline, the value printed at each tip |
| `line` | `unit` (P, optional, up to 12); `points`: 3 to 12 of `label` (P, up to 10) and `value` (number ≥ 0); `caption` (P, optional, up to 160) | One series from a zero baseline; the last point marked and labelled |
| `timeline` | `items`: 2 to 10 of `when` (P, up to 16), `title` (P, up to 60), `text` (R, up to 200 visible) | A vertical list joined by a hairline, a short accent tick at each period |
| `steps` | `items`: 3 to 6 of `title` (P, up to 32) and `text` (P, up to 140) | Columns on a desktop, a list on a phone; plain tabular numbers |
| `cases` | `items`: 1 to 4 of `title` (P, up to 48), `context` (P, up to 64: sector · system · role), `problem` and `action` (R, up to 220 visible each), `result` (R, up to 160 visible) | Rows with hairlines; problem, action and result side by side on a desktop |
| `evidence` | `image` (the admin's media reference, AD-03), `caption` (P, up to 160), `text` (R, optional, up to 300 visible), `redacted` (the `src` of the image the owner confirmed, §3.8) | The image with its caption beside a short text |
| `text` | `body` (R, up to 900 visible) | A paragraph section |

No block takes HTML other than the rich text the rest of the content allows (`sanitizeRichText.ts`). Numbers are written with the locale's format when rendered (`Intl.NumberFormat`, `es` or `en`, `maximumFractionDigits: 2`), so with the publish rule above a printed value never rounds to something the owner did not write.

**Defensive rendering.** The renderer never trusts the publish rules alone (a stale document, an older admin): `highlight` indexes `items` as written, before any sorting, and one out of range is ignored; a negative value draws as zero; every list is cut to its count's maximum, and a block under its minimum (a line with fewer than two points, an empty list) is skipped; one bar or all zeros still draw (bars at zero with their values printed); blocks after the twelfth are dropped; an unknown `kind` is skipped.

### 3.2 Example content and the entry bundle

`siteContent.ts` imports `site.example.{en,es}.json` statically and parses them at load (they fill faces the owner has not written), so whatever they hold is in the entry bundle, and `normalizeSections` copies an example face's `detail` into an owner face that has none.

- **The bundled examples carry no blocks.** An owner face never inherits example blocks, and the entry bundle does not grow by example content.
- **The all-kinds content is a fixture** outside the bundle (`scripts/checks/fixtures/detail-blocks.json`, invented text, `/examples/` images, which need no evidence box, §3.8), used by the kernel and renderer tests and by `stressContent.mjs` (§3.9).
- **The schema is not in the entry** under D-10 (a): the site parses the blocks only when their document arrives, so `detailBlocks.ts` travels with the blocks' chunk. S1 measured no growth (587.8 KiB with the example, 2026-12-12); the first view grows only by the lazy import and the accent (§3.5), and D-9 is unlikely to apply.

### 3.3 The dialog's size and accent

A dialog with blocks is `min(58rem, 100vw − 2·edge)` by `min(88vh, 56rem)`; without blocks it keeps `46rem` by `min(76vh, 46rem)` (D-1). The panel, surface, border and close button are spec 023's. The dialog receives the active face's accent as `--section-accent` from `Experience.tsx` (today only the stage and the dock set it), which the charts and ticks use.

### 3.4 Order, index and scroll

- **Order:** eyebrow, title, summary, points, the index, the blocks, the links.
- **Index:** shown when three or more blocks exist (D-6; «Enlaces» does not count towards the three); one entry per block heading, plus «Enlaces» when the dialog has links (their section takes that heading from `copy.ts`). It is a `nav` named from `copy.ts`. It sits in the flow after the points and, once scrolled past, sticks to the top of the scroll area, with right padding that clears the close button (the close button stays in the panel's corner, outside the scroll area, as today).
- **Navigation:** an index link prevents the default jump, scrolls the panel to its section and moves focus to the section's heading (`tabindex="-1"`, `focus({ preventScroll: true })` so it does not fight the scroll), so keyboard and screen-reader users land where sighted users do. Headings and links share ids built from the block's position (`detail-block-1`, …); one dialog is open at a time. The index's height is measured (`ResizeObserver`) into a custom property set through the CSSOM, and `scroll-margin-top` reads it, so a wrapped index on a desktop or its single row on a phone never covers the heading. The current entry is the last section whose heading has passed the index's bottom edge (the first before any has; the last at the end of the scroll, so a short last block still becomes current; a click sets it at once); it carries `aria-current="true"` and a 2 px underline in the accent, a mark at 3:1 like the charts' (§3.6).
- **Scroll:** the panel's own (`overscroll-behavior: contain`, the page locked). Smooth scrolling only without `prefers-reduced-motion`.
- **Focus trap:** today's contract (`checkBehaviour`). Its focusable list gains the index links and the «Ver como tabla» buttons and now skips elements that are hidden, inert or not rendered (`element.closest('[hidden], [inert]')`, or no client rects), so a loading or collapsed block never traps focus. The trap moves to its own hook, `src/features/faces/useFocusTrap.ts`, with its tests, so `DetailDialog.tsx` stays under the 250-line rule. It wraps by document position, not only from the first or last control: today only the title counts as a boundary (`active === titleRef.current`), so Tab from a section heading the index focused, with no control after it, would leave the dialog. With no focusable element after the active one, Tab goes to the first; with none before it, Shift+Tab goes to the last.
- **Phone:** one column for every block; figures two per row; the index scrolls sideways.

### 3.5 Loading and the budget

- **The blocks' renderer** (charts, timeline, cases, evidence, index) is a chunk loaded with `React.lazy` when a dialog with blocks opens; meanwhile the shell shows the title, summary and points it already has, and the blocks' region is `aria-busy`. If the chunk fails to load (offline, a deploy that replaced it), an error boundary shows one line from `copy.ts` with a retry button in place of the blocks; the rest of the dialog keeps working.
- **The blocks' text (D-10).** Under D-10 (a), the blocks live in their own document per locale, `/content/detail.{en,es}.json`, written by the admin, parsed with the tolerant schema of §3.1 and fetched once per visit on the first hover, focus or press of a control that opens a detail, never during the first view. Until it arrives the dialog opens at the size without blocks and widens when they come (at once under `prefers-reduced-motion`). The deploy's build fetches it with the other documents for the machine text (`deploy.yml`). Under D-10 (b) they stay in `detail.blocks` of `site.{en,es}.json`, which every visit fetches, and a publish rule caps each face's blocks at 4,000 visible characters.
- **Its styles** live in its own stylesheet, `src/features/faces/blocks/blocks.css`, imported by the chunk, written with the tokens and no Tailwind utilities (the layout modes through `@reference` and `@variant`, as `stage.css` does, so the layout-modes test still holds), so they ship with the chunk and not in the entry stylesheet (Tailwind compiles every utility it finds into the entry). This is a named exception to `AGENTS.md`'s styling rule (Tailwind utilities first, hand-written CSS only where utilities express poorly): utilities in a lazy component would grow the first view by styles it never shows. The stylesheet still sits next to its components, in the `components` layer, commented with why, and S5 writes the exception into the rule and `docs/architecture.md`. `DetailDialog.css` gains only the wider size.
- **Images** use `loading="lazy"`, `decoding="async"` and their stored `width` and `height` (the media reference requires both, AD-03); the stress check verifies the three attributes on every image in the open dialog.
- **The measure.** Before the build, `check:budget` on `main` gives the baseline (recorded in the build's audit). The headroom is small: on 2026-12-12, at spec 019's gates, the heaviest first view measured 588.3 KiB against a limit of 591.0 KiB (`limitBytes` 605134), so 2.7 KiB. `check:budget` measures whole files, not the schema alone, so the acceptance is about the first view as a whole, measured with the committed example as CI builds it (the owner's blocks never enter the first view's HTML, §3.9): after the build, it grows by at most 2 KiB over the baseline (the schema, the lazy import and the accent, which are the only first-view changes), with the entry chunk's size before and after recorded in the build's audit. `--update` cannot lower the limit here: it sets the measured size plus 1 %, never above the current limit, and with 2.7 KiB of headroom that is the current limit. If the growth does not fit in the headroom left, the raise is a dated entry in `budget.json` (D-9).
- **What a visitor waits for** (`check:perf`, spec 019). S3 changes the app shell (`src/app/Experience.tsx`, which passes the accent) and the dialog the shell imports, so `npm run check:perf` runs after S3, and `npm run check:perf -- --all --runs=5` before the acceptance. No scenario of it opens a dialog, so the blocks chunk never loads while it measures and no metric should move; a raised limit in `scripts/checks/perf.json` would need this spec to say why, and none is planned.
- **No page may reference the blocks.** `check-budget.mjs` gains two checks: the build must emit a separate chunk and stylesheet named `DetailBlocks-*` (a static import that merged them into the entry fails here, not only as growth), and no page's preload or stylesheet links name them. Their gzip size gets its own ratchet in `budget.json` (`lazyLimitBytes`), so the code a dialog waits for cannot grow unseen either.

### 3.6 Charts in spec 023's language

The method is the dataviz skill's, with the site's parameters:

- **Form by job.** Figures for headline numbers; ranked horizontal bars to compare magnitudes; one line for change over time; a timeline for periods. No pie or donut, dual axis, area fill, stacked or multi-series chart (§4).
- **Colour.** The emphasis form: the face's accent for the data; one context gray, a new token `--color-chart-context` (`#5b6472`), for the bars that are not the point when `highlight` is set (without `highlight`, every bar is in the accent). The highlighted bar is not told by colour alone: its label and value are semibold, and its table row and the chart's accessible name say which one it is. Text never wears the accent: values in `--color-ink-50`, labels and axes in `--color-ink-400`; the accent appears only in marks, the timeline's ticks and the index's underline. Gridlines are hairlines, solid.
- **Validated, not eyeballed** (the skill's `validate_palette.js`, dark mode, surface `#0c0e1e`, each example accent against the context gray): separation under colour-vision deficiency from ΔE 17.4 (PRODUCTS, protan) to 36.7 (CONTACT), normal vision from 21.2 to 38.8, marks at 3:1 or more. Its lightness-band and chroma-floor checks fail for these accents: they are checks for categorical palettes, and spec 023's accents are muted on purpose; the emphasis form does not need them. The owner's own accents (`visual.json`) are not known to the repository: a unit test runs the contrast check on the example accents; the admin warns on publish when an accent falls under 3:1 against the dialog surface; and the renderer computes the same ratio and draws the marks in `--color-violet-300` when the face's accent falls under it, so a low-contrast accent never ships an unreadable chart (a unit test). The renderer reads the surface and the fallback from the computed tokens (`getComputedStyle`), never from a literal, and the unit test reads them from `tokens.css`. The same test holds the context gray at 3:1 or more against the surface: it measures 3.20:1 on `#0c0e1e`, a thin margin a token change could break. The admin also warns when an accent is within ΔE 15 of the context gray; the semibold label keeps the highlight readable even then.
- **Marks.** Bars 14 px thick at every size (under the skill's 24 px cap), square at the baseline, 4 px rounded at the data end, separated by space (they never touch, so the skill's 2 px surface gap is not needed); lines 2 px with round joins; the end point 8 px with a 2 px ring in the surface colour.
- **Text never scales with the drawing.** A chart is drawn at its real pixel width (measured, redrawn on resize), never by stretching a `viewBox`, so its labels stay at 12 px on a phone. Bars are HTML rows (label, track, value) whose label moves above the bar on narrow screens. The prototype's first capture shrank the labels to about 9 px through a scaled `viewBox`; that is how the rule was found.
- **Labels.** Bars print their value at the tip (at most eight bars); the line labels only its last value; x labels are thinned to every k-th, with k the smallest step that keeps them 48 px apart at the drawn width (the last label always shown, and its neighbour dropped if they collide); three horizontal gridlines on clean values from zero. A single series needs no legend box: the heading names it.
- **Interaction.** The line's points answer hover with their label and value (D-3). They are not keyboard stops: inside an SVG with `role="img"` the points are presentational to assistive technology, so keyboard, touch and screen-reader users read the values in the table, which the «Ver como tabla» button opens (`aria-expanded`, `aria-controls`). Machines that read no script get the same rows from the machine text (§3.9). Bars have no tooltip, a named deviation from the skill: every value is printed. Each chart has a «Ver como tabla» button that shows its data as a real table below it.
- **Numbers.** Figures and axis values in tabular figures, except the large headline values of `figures`, which keep proportional figures (the skill's rule); step numbers are plain tabular figures in the ink, without the accent.
- **Icons.** The dialog's icons (link arrows, the table toggle) are the fine line icons of the rest of the interface (16 px, 1.5 px stroke), as the owner decided on 2026-12-05 for the whole site.
- **No decoration.** No gradients, glow, shadows, 3D or animation of the marks.
- **Styles under the CSP.** `style-src 'self'` has no `'unsafe-inline'`. React's `style` prop goes through the CSSOM, which the policy allows (the stage already sets `--section-accent` that way, `StageView.tsx`); bar widths and chart sizes are set through it or through classes, never as `style` attributes inside HTML or SVG strings.

### 3.7 Accessibility

- Each chart's SVG has `role="img"` and an accessible name with what it shows and its extremes; its table is the complete equivalent.
- Every evidence image has an alternative text (AD-03) and a visible caption.
- Text at 4.5:1 over the dialog surface (the ink tokens: `#a6afbc` is 9.1:1); marks at 3:1 (§3.6).
- One `h3` per block under the dialog's `h2`.
- axe finds no violation in an open dialog with every block kind (§3.9).

### 3.8 Images: metadata and the evidence reminder

Images come only from the admin's media library (`MediaRefSchema`, `/content/media/`), so the CSP does not change. The admin's page re-encodes uploads to WebP through a canvas, which writes no metadata; but the server only checks the RIFF/WEBP header and stores the bytes, so a request that bypasses the form could store an EXIF or XMP chunk, or an ICC profile with descriptive text.

- **The server enforces it:** both upload paths, the image and its thumbnail (`storeImage` and `storeThumb` in `server/media/mediaStore.ts`, through their shared `check`), parse the WebP chunks and accepts only the image chunks (`VP8 `, `VP8L`, `VP8X` and `ALPH`) and one colour profile, the generic sRGB profile Chromium's canvas encoder writes into every WebP (456 bytes, no personal data, matched by its SHA-256; found in S2: the committed examples carry it, so refusing every `ICCP` would refuse every upload): `EXIF`, `XMP `, any other `ICCP`, animation and any unknown chunk are refused with a message (the form never produces one, so only a bypass meets it). An allow-list, not a deny-list, so a chunk type nobody thought of is refused too. The parser walks every chunk to the RIFF size (today `readWebpSize` reads only the first): a chunk that runs past it, a list that stops short of it, or bytes after it are refused as malformed. A file holds exactly one image chunk; a `VP8X` header whose flags announce EXIF, XMP, animation, or a profile the file does not carry, is refused, and its canvas size must match the image chunk's, so the size limits cannot be met by the header alone. If another browser's encoder writes another profile, or a Chromium update changes this one, the refusal says so and names the browser the end-to-end test uses (Chromium, which the owner's Edge is); the end-to-end test catches a changed profile first. The future admin Lambda (ADR 004) uses the same code.
- **The library from before the rule.** Files uploaded before the check were never parsed. On publish, the content service passes every image a block references through the same parser, in both phases (a privacy rule, like the evidence box); one that fails is refused with a message to upload it again. The library marks the files that fail («con metadatos: volver a subir»), so an old file is not picked again.
- **The test:** a unit test feeds the media store a WebP with each refused chunk (`EXIF`, `XMP `, `ICCP`, an unknown one: refused) and plain lossy, lossless and alpha files (stored); an end-to-end check uploads a GPS-tagged JPEG through the form's `toWebp` path and finds only image chunks in the stored bytes; a publish test refers to a stored file with an `EXIF` chunk and is refused.
- **The evidence reminder (D-5):** an `evidence` block has `redacted`, a box the owner ticks to confirm the image shows no RUT or other identity number, no signature, no third person's name or face, no client name, logo or confidential system detail. The box stores the `src` of the image the owner looked at, and it counts only while that is still the block's image: a new image, from the form, a hand-edited file or a request that bypasses the form, leaves the box unticked on the server's own check, since media files are named by their content's hash. An owner document with an unticked box is refused. The criterion is the image's path: an image under `EXAMPLE_MEDIA_PREFIX` (`/examples/`, `src/kernel/compositions.ts`), which only the committed neutral images use, needs no box; every other image does, since only the owner's uploads live in `/content/media/`. The box covers what the block publishes beside the image too: its caption, its text and the image's alternative text, which machines index, carry no client name or identity number either (the admin's list says so). **The phase matters:** the publish rules block only in production and are warnings in development (`publishRulesBlock`, `server/appEnv.ts`), and development is the owner's phase today (`APP_ENV=development` on 2026-12-12). The box guards a privacy rule, not a layout budget, so under D-5 (a) it blocks in both phases, like the content's shape: the content service (`server/content/content.service.ts`) runs it apart from the phase-dependent rules, in the validation step every publish goes through, with its own test. Drafts stay unchecked, as today: they are never public. The future admin Lambda (ADR 004) reuses the service. The rule checks nothing about the image itself: it makes the owner look, and the admin shows the same list beside the box. **A new image needs a new look:** when the owner picks or uploads a different image for an `evidence` block, the box shows unticked (its stored `src` no longer matches), and for every image field the form clears the alternative text, which is required, so neither a confirmation nor a description given for the old image carries over to the new one (today `form-media.js` keeps `alt: current.alt`); `check:admin` tests both. Cases follow the idea in text: sector, kind of system and role, never the client or an exploitable detail (the admin's hint).

### 3.9 The machine layer and the gates

- **Machine text.** `src/kernel/seo/faceText.ts`, which both renderers use, gains the blocks as plain text entries: figures as «value label», a chart as its rows, a case as its three lines, a timeline as its periods, an image as its alternative text and caption; every block string passes through `toPlainText`, as the detail's text does today. They appear in the profile pages (`renderProfilePage` renders every face through `htmlFace`, which reads `faceText`) and `llms.txt` (D-4). Only `renderMachine` reads `faceText`: each face's own page is the first view's HTML (`renderStaticBody`), so it carries no blocks, and D-4's «face pages» means these, not in `renderStaticBody` (the first view's HTML), so the first view does not grow.
- **`check:layout --content=stress`.** `stressContent.mjs` gives SEGURIDAD's `detail` the twelve-block maximum from the fixture, every kind present, every field at its budget, and a call to action without a target, which opens the detail. A new check clicks it and, with the dialog open:
  - at 1366×768, 1600×725 and 390×844, in both locales;
  - fails on horizontal overflow of the scroll area (`scrollWidth > clientWidth`);
  - fails when any text node inside the dialog has a computed font size under 12 px;
  - fails when two chart labels' bounding boxes intersect, or a label leaves its chart's box (labels carry `data-chart-label`);
  - runs axe on the open dialog;
  - scrolls to the end and checks the last block is reachable.
- **`checkBehaviour`** keeps its pass on AGENTIC with the built content, and gains a second pass on the stress SEGURIDAD dialog: focus trap with the index links, Escape, focus return. The second pass routes the stress content into its own browser context (`serveContent`) in every run, whatever `--content` the run uses. The fixture's images keep their `/examples/` paths: they need no evidence box (§3.8) and the check already serves them.
- **Known failures** start empty for the new check (`scripts/checks/layout-known.json`).
- **`check:budget`** as §3.5; **`check:tokens`**: the context gray is a token, no colour literal in the blocks.

### 3.10 The admin

The generated form (`server/admin/form.js`, `form-kit.js`, `form-media.js`) renders the blocks with these fixes:

- the union's label comes from the schema's metadata title (today it is hard-coded as «Plantilla»);
- the union's per-option stash and the list's open items (`state.stash` and `state.open`) follow an item when the list is reordered or an item removed (today both are keyed by path, so a fold or a stash lands on the item that took the old place);
- number inputs take `min`, `max` and `step` from the schema; clearing an optional number removes the key, and clearing a required one leaves it empty and refused by the shape, instead of writing 0 in both cases (today `Number('')`);
- a `description` metadata field shows a hint under any field (today only `wrap` takes one, for rich text): under the label of a plain field and under the legend of a group, list, union or image, used for the cases, the evidence box and the figures;
- folded list items preview the block's kind and heading;
- a validation error inside a folded item opens it, by the same item key as `state.open`, for warnings in development as for errors in production;
- a failed library or upload request shows an error line with a retry (today `browse` awaits `media.list()` with no `catch` and stays on «Cargando…»);
- uploads keep the server's limits (3 MiB, `MEDIA_LIMITS`); evidence images load only when their dialog opens, so they never weigh on the first view.

### 3.11 Each face's intended use

Content stays the owner's (ADR 005); these are the uses the kinds were chosen for.

| Face | Blocks |
|---|---|
| SEGURIDAD | The ethical hacking method (`steps`); figures (assessments, critical findings closed before production, teaching cohorts); findings by category (`bars`); time to fix (`line`); anonymised cases; the teaching certificate (`evidence`); the links to the Panel Operativo's assessment report and threat model |
| PRODUCTOS | Figures of Iron Bastion and the Panel Operativo; a case per product; screenshots as `evidence` |
| SISTEMAS | The trajectory (`timeline`); figures; a migration as a case |
| AGÉNTICO | The method's loop (`steps`); figures from the repository (specs, audits, tests) |
| INVESTIGACIÓN | The preprint's argument (`text`); its timeline |
| CONTACTO | Usually none; the face already is the action |

### 3.12 The prototype

A scratch page outside the repository renders the SEGURIDAD dialog with invented content (no real client, figure or certificate) over a capture of the real face: the index, five method steps, four figures, ranked bars with one highlighted category, a line, two cases, a covered certificate and the links. It showed two faults this revision fixes: chart labels shrinking with a scaled `viewBox` (§3.6), and the sticky index running under the close button (§3.4). The build follows this spec, not the scratch page.

## 4. Non-goals

- Multi-series, stacked, categorical, pie or donut charts; maps; animated charts.
- Images from outside the admin's library; video.
- A separate deep-dive page per face.
- The owner's text, figures and images: his, in the admin after the build.
- The CV request form (sg-02).

## 5. Risks

- **Overloaded dialogs.** Twelve blocks can become a dashboard, which `docs/visual-direction.md` prohibits. The closed kinds, the limits and the skill's review keep it an editorial page; the owner sees the stress capture.
- **Unverifiable figures.** A number without a source reads as marketing; the admin's hint asks for figures the owner can back, and the design script (dt-52) records where each comes from.
- **Confidentiality.** §3.8: the box makes the owner look; it does not prove the image is clean. Cases' `context` (sector · system · role) can name too much as well; only the admin's hint and the owner guard it.
- **The chunk on a slow connection.** The shell shows title, summary and points at once.

## 6. Stages

| Stage | Content | Exit |
|---|---|---|
| S1 | Kernel: `detailBlocks.ts` (strict and tolerant, the document of D-10 (a)), budgets, `detailRules.ts` (counts, lengths, values, highlight, the evidence box), defensive limits; the fixture; `faceText.ts` and the build's machine input; acceptance 1's snapshots, committed. **Built 2026-12-12.** The accent warning moved to S2: it needs the dialog surface, which lives in `tokens.css` and only the server reads | Kernel tests; the bundled examples unchanged |
| S2 | Admin: the accent warnings of §3.6 (3:1 against the surface, ΔE against the context gray); the form fixes of §3.10; the server's metadata refusal on both upload paths and on publish; the evidence box bound to its image and blocking in both phases (§3.8); the blocks' document in the admin under D-10 (a), and in the deploy's fetch (`deploy.yml`, optional until the owner publishes one). **Built 2026-12-12.** The new fields live in `form-fields.js`, so `form.js` stays under the 250-line rule; the ΔE warning against the context gray moves to S3, where `--color-chart-context` is born (`check:tokens` refuses a token nothing uses) | `check:admin` round-trips every kind; media store and content service tests |
| S3 | Rendering: the lazy chunk and its stylesheet, its error boundary, charts, index, wider dialog, accent, `useFocusTrap.ts`; the blocks' document fetch under D-10 (a) | Unit tests (geometry, scales, label thinning, tables, accessible names, defensive cases); `check:perf` without a raised limit; captures |
| S4 | Gates: `stressContent.mjs`, the dialog check, `checkBehaviour`'s second pass, `check-budget.mjs`'s chunk check, `budget.json` | Every gate green, including `--content=stress` with `--full` |
| S5 | Documents: `AGENTS.md` (the styling rule's exception), `docs/visual-direction.md` (charts and images), `docs/architecture.md`, spec 011's note on the dialog, `specs/README.md` | `check:docs` |

### Local build review, 2026-12-16

S3 and S4 are implemented on the feature branch. S5 records the design and the styling exception in the technical documents. The repository instruction file still needs its corresponding note. The owner review and the release checks in §7 remain open.

With the committed examples and the same local toolchain, the S2 build at `8b8e969` measured 587.8 KiB gzip on its heaviest page, including 346.9 KiB for the entry script. The S3 build at `92c93fb` measured 589.4 KiB including 348.4 KiB for the entry script. The total change is 1.6 KiB. The deferred script and stylesheet together measured 7.8 KiB. The first-view and performance limits stayed unchanged.

In Chromium, aborting the first fetch of each resource exposed two different recovery paths. A JSON request can be repeated in place. After a lost script or stylesheet, retrying the import could keep the failed module or skip the missing styles. The visitor can now request a reload that reopens the original dialog once. The built-content check exercises both asset failures, verifies that the index is styled and closes the panel by keyboard.

## 7. Acceptance

1. **Unchanged without blocks:** a document without `blocks` renders as before. S1 commits snapshot files of the dialog's DOM for each example face's detail, taken on the code before S3, and a unit test compares the dialog against them after.
2. **Every kind** validates its shape (schema) and budgets (publish rules), round-trips through the admin (`check:admin`), and renders in both locales; the defensive cases of §3.1 have tests.
3. **The stress check:** `check:layout --content=stress` (default and `--full`) passes the dialog check of §3.9 at 1366×768, 1600×725 and 390×844; `checkBehaviour` passes both passes.
4. **The budget:** the first view, built with the committed example, grows by at most 2 KiB over the baseline recorded before the build, with the entry chunk's size before and after in the build's audit (or the limit is raised by a dated entry under D-9, up to 4 KiB); the build emits the `DetailBlocks-*` chunk and stylesheet, no page references them, and their size is within `lazyLimitBytes`; `check:perf -- --all --runs=5` passes with no limit raised in `perf.json`.
5. **Charts:** each chart's accessible name and table match its data, the highlighted bar named in both; the line's points answer hover; labels stay at 12 px at 390 px (unit test of the label thinning plus the stress check); a unit test checks every example accent at 3:1 against the dialog surface and that an accent under it draws the marks in the fallback colour (axe does not measure the contrast of graphics).
6. **Images:** both upload paths refuse a WebP with any chunk outside the image ones (`EXIF`, `XMP `, an `ICCP` other than Chromium's sRGB, an unknown one), a malformed chunk list and a `VP8X` that announces metadata; a GPS-tagged JPEG uploaded through the form is stored with image chunks only; an owner document with an unticked `evidence.redacted`, or one ticked for another image, is refused in both phases (`APP_ENV` development and production), and an `/examples/` image is not; a file with an `EXIF` chunk referenced by a block is refused on publish.
7. **Machine text:** the profile pages and `llms.txt` carry the blocks' text; `renderStaticBody`, each face's first view, does not (tests in `src/kernel/seo/`).
8. **The rest:** `check:tokens` 0, `check:docs` 0, `check:privacy`, `check:admin`, `check:layout` (default, `--content=stress` and `--full`), lint, types and the full suite green, the walkthrough with `--admin` looked at, with the new tests: the kernel's blocks and budgets, publish rules, the fixture, the media store, `faceText`, the chart geometry and thinning, the focus trap filter, the index navigation, the defensive renderer and `stressContent` (which asserts the fixture reaches twelve blocks, every kind and every field at its budget, so a stale fixture fails instead of testing less). The owner reviews captures of the SEGURIDAD dialog with the fixture at 1366×768 and 390×844 before the merge.

## 8. Decisions for the owner

**Taken by the owner on 2026-12-12: every recommendation, (a) in D-1 to D-10.** D-10 (a) puts the blocks in their own document, `detail.{en,es}.json`.

- **D-1. The dialog's size with blocks.** (a) Wider and taller only when the face has blocks (58 rem by 88 vh); (b) one size for every dialog. Recommended: (a).
- **D-2. The chart kinds of the first release.** (a) Figures, bars, line and timeline; (b) also a meter and a segmented bar. Recommended: (a).
- **D-3. Reading chart values.** (a) The line's points answer hover, the bars print their values, every chart has its table, which is the keyboard and screen-reader path; (b) tables only. Recommended: (a).
- **D-4. The blocks' text for machines.** (a) In the face and profile pages and `llms.txt`, not in the first view's HTML; (b) only in the dialog. Recommended: (a).
- **D-5. The evidence reminder.** (a) The «datos tapados» box is required to publish owner content in both phases, development included (a privacy rule, not a layout budget); it checks nothing about the image, it makes the owner look; (b) the box as an ordinary publish rule, a warning while the admin is in development, as it is today; (c) a written guide only. Recommended: (a).
- **D-6. The index.** (a) Shown with three or more blocks; (b) always; (c) never. Recommended: (a).
- **D-7. Which faces.** (a) All six can use blocks from the build on; the owner fills SEGURIDAD first; (b) SEGURIDAD only. Recommended: (a).
- **D-8. The design skill.** (a) The build is reviewed against the obsidian-cube-designer skill (written on its own branch) before the merge; (b) no skill review. Recommended: (a).
- **D-9. If the schema's growth does not fit the first-view headroom.** (a) Raise the limit by the measured amount in a dated entry, up to 4 KiB; past that, (b) applies; (b) move the blocks' schema out of the load-time parse (a larger change to the kernel). Recommended: (a): an expected growth under 2 KiB does not justify reshaping the kernel.
- **D-10. Where the blocks' text lives** (audit 2). Every visit fetches `site.{en,es}.json` to show the owner's content; six faces with twelve blocks at their budgets would add tens of KiB to it, outside what `check:budget` measures and before the owner's name replaces the example's. (a) Their own document per locale, `detail.{en,es}.json`, written by the admin and fetched on the first hover, focus or press of a control that opens a detail (§3.5): the first view does not depend on how much evidence the owner adds; it costs a second admin page and document, one more file in the deploy's fetch and in the manual copy to the bucket, and a dialog that may widen when its blocks arrive. (b) Inside `site.{en,es}.json` with a cap of 4,000 visible characters per face: simpler, and every visit pays for the evidence. Recommended: (a), because the site measures and ratchets what the first view waits for (specs 010 and 019).

## 9. Files

- **Kernel:** new `src/kernel/detailBlocks.ts` (strict and tolerant, D-10's document), `src/kernel/siteContent.ts`, `src/kernel/layoutBudgets.json`, `src/kernel/publishRules.ts`, `src/kernel/seo/faceText.ts`, `src/kernel/seo/renderMachine.ts` and `renderSeo.ts` (only through `faceText`), their tests.
- **Interface:** `src/app/Experience.tsx` (the accent to the dialog), `src/features/faces/DetailDialog.tsx` and `.css` (size, the lazy import, the error boundary), new `src/features/faces/useFocusTrap.ts`; `src/features/content/loadContent.ts` (the blocks' document under D-10 (a)); new `src/features/faces/blocks/` (`DetailBlocks.tsx`, `blocks.css`, `BarChart.tsx`, `LineChart.tsx`, `Timeline.tsx`, `Figures.tsx`, `Steps.tsx`, `Cases.tsx`, `Evidence.tsx`, `DialogIndex.tsx`, `chartScale.ts`, their tests); `src/styles/tokens.css` (`--color-chart-context`); `src/features/content/copy.ts` (index, «Enlaces», «Ver como tabla»).
- **Admin and server:** `server/admin/form.js`, `form-kit.js`, `form-media.js`; `server/content/docs.ts` (the blocks' document under D-10 (a)); the media store and its tests (`server/media/`); the content service (`server/content/content.service.ts`, the evidence box in both phases) and its tests; the content's JSON schema as the admin serves it.
- **Fixtures and gates:** `scripts/checks/fixtures/detail-blocks.json`, `scripts/checks/stressContent.mjs` and `stressContent.test.ts`, `scripts/check-layout.mjs`, `scripts/checks/layout-known.json`, `scripts/check-budget.mjs`, `scripts/checks/budget.json`, `scripts/check-admin.mjs`; `.github/workflows/deploy.yml` (the blocks' document in the build's fetch, D-10 (a)).
- **Documents:** `AGENTS.md` (the styling rule's exception, §3.5), `docs/visual-direction.md`, `docs/architecture.md`, spec 011 (a note on the dialog), `specs/README.md`.

## 10. Estimate

S1 one session; S2 one session and a half (the metadata parser and the evidence box grew in audit 2); S3 two sessions (components, their stylesheet and the chart geometry); S4 one session; S5 half a session; D-10 (a) adds half a session. About six and a half sessions, plus audit 2 of this draft, the audit of the built diff, and the owner's review of captures. The owner's content (figures, cases, the certificate) is separate and his.
