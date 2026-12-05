# 025: Rich Detail Dialogs, the Place of the Evidence

**Status:** draft (2026-12-05), not audited. A large change: it extends the kernel's content contract (`detail`), the admin's generated form, the publish rules, a gate (`check-layout.mjs`) and the machine layer; it also adds the design skill planned in dt-51.
**Builds on:** ADR 002 (evidence before spectacle), ADR 003 (per-face accent and glyph), ADR 005 (content is the owner's; a pure kernel), ADR 006 (frontend architecture, tokens), spec 011 (compositions, the detail dialog, the admin's form and media, AD-03), spec 023 (the authored look: palette, type, open structure, icons, the 12 px floor), `docs/visual-direction.md`.
**Prototype:** a scratch page outside the repository renders the SEGURIDAD dialog with invented content (§3.10); nothing of it ships.
**Units:** KiB, as `check:budget` prints them.

## 1. Problem

The owner, on 2026-12-05: «los modales los pensé para precisamente mejorar lo rígido que es ahora el sitio y ampliar el contenido que ahora mismo el sitio quería reducirlo a solo títulos, esto ocurre con los demás modales, la idea es mantener la estética o filosofía de diseño que ahora tenemos con nuestra skill pero ampliarla a otros aspectos como implementar gráficos, imágenes, diseño siguiendo la misma filosofía».

Today a face's detail dialog (`src/features/faces/DetailDialog.tsx`) can hold a title, a summary, a list of points and link tiles (`detail` in `src/kernel/siteContent.ts`). Spec 023 restyled it, but its content model is still a paragraph and a list. The single-screen stage is right to keep each face to a summary; what is missing is a place for the evidence a reader asks for next: figures, a method, cases, a timeline, an image of a certificate. For SEGURIDAD, which the owner wants to refocus on ethical hacking (method, anonymised cases, teaching), a paragraph and bullets cannot carry it.

## 2. Outcome

1. The detail dialog of every face can hold **blocks** the owner fills in the admin: figures, ranked bars, a line, a timeline, method steps, cases (problem, action, result), evidence images with caption, free text, and the existing links (§3.1).
2. Charts are **drawn by the site** as inline SVG from the owner's numbers, without a chart library, in spec 023's language: the face's accent for the data, one context gray, hairlines, text in the ink tokens, no gradient or glow (§3.5).
3. A long dialog gets an **index** of its sections, scrolls inside its own panel, and works on a phone (§3.3).
4. The **first view does not grow**: the blocks' code and images load when a dialog opens (§3.4).
5. Every chart has a **text equivalent**, every image an alternative text, contrast holds at 4.5:1 over the dialog surface (§3.6).
6. Evidence images go through a **privacy rule** before they can be published (§3.7).
7. The look is written down once, as the **obsidian-cube-designer** skill, which dt-51 planned and nobody wrote (§3.9).

## 3. Design

### 3.1 The content model

`detail` keeps its four fields (`title`, `summary`, `points`, `links`), so every published document still parses and renders as today. It gains one optional field:

- `blocks`: up to 12 blocks, rendered between the points and the links, in the owner's order. Each block is one object of a discriminated union on `kind` (the admin's form already renders unions as a select of options, `server/admin/form.js`), and each may carry a `heading` (up to 32 characters) that names it in the index.

| `kind` | Fields (limits) | Renders as |
|---|---|---|
| `figures` | `items`: 2 to 4 of `{ value` (up to 10 characters: «12», «100 %», «4,2 s»), `label` (up to 60) `}` | A row of figures separated by hairlines; the value in Instrument Sans semibold, proportional figures |
| `bars` | `title` (up to 60), `unit` (optional, up to 12), `items`: 2 to 8 of `{ label` (up to 28), `value` (a number ≥ 0) `}`, `highlight` (optional index), `caption` (optional, up to 160) | Horizontal bars from one baseline, largest first unless the order is natural; the value printed at each tip |
| `line` | `title`, `unit` (optional), `points`: 3 to 12 of `{ label` (up to 10), `value` `}`, `caption` (optional) | One series: a 2 px line, the last point marked and labelled |
| `timeline` | `items`: 2 to 10 of `{ when` (up to 16: «2019–2022»), `title` (up to 60), `text` (rich text, up to 200) `}` | A vertical list joined by a hairline, the period in the accent |
| `steps` | `items`: 3 to 6 of `{ title` (up to 32), `text` (up to 140) `}` | Columns on a desktop, a list on a phone, numbered with plain figures |
| `cases` | `items`: 1 to 4 of `{ title` (up to 48), `context` (up to 64: sector · system · role), `problem`, `action` (up to 220 each), `result` (up to 160) `}` | Rows with hairlines; problem, action and result side by side on a desktop |
| `evidence` | `image` (the admin's media reference, AD-03), `caption` (up to 160), `text` (rich text, optional, up to 300), `redacted` (boolean, §3.7) | The image with its caption beside a short text |
| `text` | `body` (rich text, up to 900) | A paragraph section, for what fits no other block |

Numbers are numbers in the document (the schema refuses a string where a value is expected), so the site, not the owner, draws the geometry. Units and labels are text. No block takes HTML other than the rich text the rest of the content already allows (spec 011; the sanitizer of `sanitizeRichText.ts`).

The limits are the budgets of each field, written in `src/kernel/layoutBudgets.json` like the stage's, so `check:layout --content=stress` fills every block at its budget (§3.8).

### 3.2 The dialog's size

A dialog with blocks is wider and taller than today's: `min(58rem, 100vw − 2·edge)` by `min(88vh, 56rem)`, against `46rem` by `min(76vh, 46rem)` for a dialog without blocks (D-1). The panel, surface, border and close button are spec 023's; nothing else of the shell changes.

### 3.3 Rendering, index and scroll

- **Order:** eyebrow, title, summary, points, then the blocks, then the links.
- **Index:** when three or more blocks carry a `heading` (D-6), a row of in-dialog links sits under the summary, sticky at the top of the scroll area, in sentence case at 13 px; the section in view is marked with a 2 px underline in the accent. A link moves focus to its section's heading, so keyboard and screen-reader users land where sighted users do. On a phone the index scrolls sideways.
- **Scroll:** the panel's own scroll, as today (`overscroll-behavior: contain`, the page locked behind). `scroll-behavior: smooth` only without `prefers-reduced-motion`.
- **Focus trap, Escape, backdrop click and focus return** are the dialog's existing contract (`checkBehaviour` in `check-layout.mjs` already tests it) and must keep passing with blocks inside; the trap's focusable list gains the index links and the «Ver como tabla» buttons.
- **Phone:** one column for every block; figures two per row; charts at full width with their text at 12 px.

### 3.4 Loading: the first view does not grow

The dialog shell stays where it is. The blocks' renderer, its chart code and the timeline live in a separate chunk loaded with `React.lazy` when a dialog with blocks opens; while it loads, the shell shows the title and summary it already has. Images use `loading="lazy"`, `decoding="async"` and their stored `width`/`height`, so nothing shifts when they arrive. `check:budget` must report the same first view within 1 KiB (the lazy import), and the new chunk must not be preloaded by any page.

### 3.5 Charts in spec 023's language

The method is the dataviz skill's, with the site's parameters:

- **Form by job.** Figures for a handful of headline numbers; ranked horizontal bars to compare magnitudes; one line for change over time; a timeline for a sequence of periods. No pie or donut, no dual axis, no area fill, no stacked or multi-series chart in this release (§4).
- **Colour.** The emphasis form only: the face's accent (`visual.json`) for the data and one context gray, a new token `--color-chart-context` (`#5b6472`), for the bars that are not the point when `highlight` is set. Text never wears the accent: labels, values and axes use the ink tokens (`--color-ink-50` for values, `--color-ink-400` for labels). Gridlines are hairlines at the dialog's hairline colour, solid.
- **Validated, not eyeballed** (the skill's `validate_palette.js`, dark mode, the dialog surface `#0c0e1e`, each accent against the context gray): separation under colour-vision deficiency between ΔE 17.4 (PRODUCTS, protan) and 36.7 (CONTACT), normal vision between 21.2 and 38.8, marks at 3:1 or more against the surface, for all six example accents. The validator's lightness-band and chroma-floor checks fail for these accents: they are categorical-palette checks, and the faces' accents are muted on purpose (spec 023); the emphasis form does not need them. A categorical chart would need its own palette and decision.
- **Marks.** Bars 14 px thick (under the skill's 24 px cap), square at the baseline and 4 px rounded at the data end; lines 2 px with round joins; the end point 8 px with a 2 px ring in the surface colour; no stroke around marks.
- **Text never scales with the drawing.** A chart is drawn at its real pixel width (measured, redrawn on resize), never by stretching a `viewBox`, so its labels stay at 12 px on a phone; bars are HTML rows (label, track, value) whose label moves above the bar on narrow screens. The prototype's first capture shrank the labels to about 9 px through a scaled `viewBox`, which is how this rule was found.
- **Labels.** Bars print their value at the tip (at most eight bars, so it stays readable); the line labels only its last value; the title names a single series, so no legend box. Axis labels and values at 12 px, never below.
- **Interaction.** A line's points show their value on hover and on keyboard focus (D-3); bars need none, since every value is printed. Each chart has a «Ver como tabla» button that shows its data as a real table below it.
- **No decoration.** No gradients, glow, shadows, 3D or animation of the marks; under reduced motion nothing moves at all.

### 3.6 Accessibility

- Each chart is an `svg` with `role="img"` and an accessible name that says what it shows and its extreme values; its table is the complete equivalent.
- Every evidence image has an alternative text (the admin already requires one, AD-03) and a visible caption.
- Text over the dialog surface meets 4.5:1 (the ink tokens already do: `#a6afbc` is 9.1:1 on the page); chart marks meet 3:1 against the surface (§3.5).
- Headings form an outline under the dialog's `h2` (`h3` per headed block).
- axe finds no violation in an open dialog with every block kind, at 1366×768 and 390×844, in both locales.

### 3.7 Evidence images and privacy

Images come only from the admin's media library (`MediaRefSchema`, stored under their content hash in `/content/media/`), so the CSP does not change (`img-src 'self' data: blob:`). The admin already resizes and encodes them as WebP in the browser; re-encoding through a canvas drops the file's metadata (EXIF, location), which the acceptance checks.

An `evidence` block carries `redacted`, a box the owner ticks to confirm the image shows no RUT or other identity number, no signature, no third person's name or face, no client name, logo or system detail under a confidentiality agreement. The publish rules (`src/kernel/publishRules.ts`) refuse an owner document with an evidence block whose box is not ticked (D-5). The rule is a reminder that makes the owner look, not a detector; the admin shows the same list next to the box.

Cases follow the same idea in text: sector, kind of system and role, never the client or an exploitable detail (the admin's hint under `cases`).

### 3.8 The machine layer and the gates

- **Static HTML and `llms.txt`** (`src/kernel/seo/`): the blocks' text is published as plain text under the face (figures as «value label», a chart as its table, a case as its three lines, a timeline as its periods), so the evidence is readable without JavaScript and by search engines (D-4). Images appear by their alternative text.
- **`check:layout`** opens one face's dialog with every block kind at its budget (`--content=stress`), at the default matrix's desktop and phone sizes, and fails on horizontal overflow, text under 12 px, a chart whose labels collide or leave its box, or an axe violation; `checkBehaviour` keeps the keyboard contract with blocks present.
- **`check:budget`** as §3.4.
- **`check:tokens`**: the context gray is a token; no colour literal in the block components.

### 3.9 The obsidian-cube-designer skill

dt-51 planned a skill of our own, so any session or agent designs the site the same way; it was never written. This spec writes it, before the build, and the build is reviewed against it (D-7):

- **Where:** `.claude/skills/obsidian-cube-designer/SKILL.md` in the repository.
- **Single source:** it points to `docs/visual-direction.md` and spec 023 for the rules and does not copy them, so the rules live in one place.
- **What it adds:** the procedure (propose two or three directions, discard the most expected one, score with the prohibited list and the nine harmony rules of spec 023's audit before delivering), the chart and image rules of this spec, and examples: the approved captures of spec 023 and this spec's prototype.
- **Review, not source:** the installed apple-design skill stays a reviewer (spec 023); this skill is the source.

### 3.10 The prototype

A scratch page, outside the repository, renders the SEGURIDAD dialog with invented content (no real client, figure or certificate): the index, the method in five steps, four figures, a ranked bar chart with one highlighted category, a line, two anonymised cases, an evidence image with its data covered, and the links. It uses the site's token values, its two fonts and the dialog's surface over a capture of the real SEGURIDAD face. The owner looks at it before deciding; it is not a design to copy verbatim, and the build follows this spec, not the scratch page.

### 3.11 Each face's intended use

Content stays the owner's (ADR 005); these are the uses the block kinds were chosen for, not text.

| Face | Blocks |
|---|---|
| SEGURIDAD | The ethical hacking method (`steps`); figures (assessments, critical findings closed before production, teaching cohorts); findings by category (`bars`); time to fix (`line`); anonymised cases; the teaching certificate (`evidence`, redacted); links to the Panel Operativo's assessment report and threat model |
| PRODUCTOS | Figures of Iron Bastion and the Panel Operativo (tests, users, releases); a case per product; screenshots as `evidence` |
| SISTEMAS | The trajectory (`timeline`); figures (years, systems in production); a migration as a case |
| AGÉNTICO | The method's loop (`steps`); figures from the repository (specs, audits, tests) |
| INVESTIGACIÓN | The preprint's argument (`text`); its timeline |
| CONTACTO | Usually none; the face already is the action |

## 4. Non-goals

- Multi-series, stacked, categorical, pie or donut charts; maps; animated charts.
- Images from outside the admin's library; video.
- A separate deep-dive page per face (the dialog is the long form; `docs/visual-direction.md`, Deep-dive Pages).
- The owner's text, figures and images: his, entered in the admin after the build.
- The CV request form (sg-02).

## 5. Risks

- **Overloaded dialogs.** Twelve blocks can become a dashboard, which `docs/visual-direction.md` prohibits («busy sci-fi dashboards»). The limits, one chart kind per job and the skill's review keep it an editorial page; the owner sees the stress capture.
- **Unverifiable figures.** A number without a source reads as marketing. The admin's hint asks for figures the owner can back; the guion (dt-52) is where he says where each comes from.
- **Confidentiality.** §3.7; the box makes the owner look, it does not prove the image is clean.
- **The dialog's chunk on a slow connection.** The shell shows title and summary at once; the blocks follow.

## 6. Stages

| Stage | Content | Exit |
|---|---|---|
| S0 | The skill (§3.9) | Written, reviewed by the owner with the prototype |
| S1 | Kernel: `detail.blocks`, budgets, publish rules; admin form; examples with every block kind (invented, example domain images) | Kernel and admin tests; `check:admin` round-trips the blocks |
| S2 | Rendering: the lazy blocks chunk, charts, index, wider dialog, phone | Unit tests of the chart geometry (scales, ordering, label placement); captures |
| S3 | Gates and machine layer: `check:layout` dialog checks with stress content, `check:budget`, `check:tokens`, static HTML and `llms.txt` | All gates green, including `--content=stress` and `--full` |
| S4 | Documents: `docs/visual-direction.md` (charts and images), `docs/architecture.md`, spec 011's note on the dialog, `specs/README.md` | `check:docs` |

## 7. Acceptance

1. A published document without `blocks` renders exactly as before (a snapshot of today's dialog per face).
2. Every block kind validates its limits in the kernel, round-trips through the admin's form (`check:admin`) and renders in the dialog in both locales.
3. `check:layout --content=stress` (default and `--full`) opens a dialog with every block at its budget and finds no overflow, no text under 12 px, no collided or clipped chart label and no axe violation, at 1366×768, 1600×725 and 390×844; `checkBehaviour` passes with blocks.
4. `check:budget`: the first view within 1 KiB of the build before this change; the blocks chunk is not preloaded.
5. Each chart's accessible name and table match its data (unit test); the line's points answer hover and keyboard focus.
6. An owner document with an unticked `evidence.redacted` is refused by the publish rules; an image uploaded through the admin has no EXIF block (checked on a test image with a GPS tag).
7. The static HTML and `llms.txt` carry the blocks' text (unit tests in `src/kernel/seo/`).
8. `check:tokens` 0, `check:docs` 0, lint, types and tests green; the owner reviews captures of the SEGURIDAD dialog with example content at 1366×768 and 390×844 before the merge.

## 8. Decisions for the owner

- **D-1. The dialog's size with blocks.** (a) Wider and taller only when the face has blocks (58 rem by 88 vh); (b) one size for every dialog. Recommended: (a): a face without blocks keeps today's reading width.
- **D-2. The chart kinds of the first release.** (a) Figures, bars, line and timeline; (b) also a meter and a segmented bar. Recommended: (a); the others when a face needs them.
- **D-3. Hover on charts.** (a) The line's points answer hover and focus, the bars print their values, every chart has its table; (b) tables only, no hover. Recommended: (a).
- **D-4. The blocks in the static HTML and `llms.txt`.** (a) Yes, as text; (b) only in the dialog. Recommended: (a): the evidence is what search engines and readers without JavaScript should find.
- **D-5. Evidence images.** (a) The «datos tapados» box is required to publish; (b) a written guide only. Recommended: (a).
- **D-6. The index.** (a) Shown when three or more blocks carry a heading; (b) always; (c) never. Recommended: (a).
- **D-7. The skill.** (a) Written first (S0) and used to review the build; (b) later, separately. Recommended: (a): the owner asked to extend the philosophy, and writing it down first is how it extends without drifting.
- **D-8. Which faces.** (a) All six can use blocks from the build on; the owner fills SEGURIDAD first; (b) SEGURIDAD only in this build. Recommended: (a): the model is the same for all, and an empty `blocks` changes nothing.

## 9. Files

- **Kernel:** `src/kernel/siteContent.ts` (`detail.blocks`), `src/kernel/layoutBudgets.json`, `src/kernel/publishRules.ts`, `src/kernel/seo/renderSeo.ts`, `src/kernel/seo/renderMachine.ts`, their tests.
- **Interface:** `src/features/faces/DetailDialog.tsx` and `.css`; new `src/features/faces/blocks/` (the lazy chunk: `DetailBlocks.tsx`, `BarChart.tsx`, `LineChart.tsx`, `Timeline.tsx`, `Figures.tsx`, `Steps.tsx`, `Cases.tsx`, `Evidence.tsx`, `chartScale.ts` and tests); `src/styles/tokens.css` (`--color-chart-context`); `src/features/content/copy.ts` (index, «Ver como tabla»).
- **Admin:** `server/admin/form.js` if the union needs it; the hints of `cases` and `evidence`.
- **Content examples:** `public/content/site.example.{es,en}.json` (one face with every block kind, invented content, `/examples/` images).
- **Gates:** `scripts/check-layout.mjs` (the dialog under stress content), its tests.
- **Skill:** `.claude/skills/obsidian-cube-designer/SKILL.md`.
- **Documents:** `docs/visual-direction.md`, `docs/architecture.md`, spec 011 (a note on the dialog), `specs/README.md`, `AGENTS.md` if it lists the skills.

## 10. Estimate

S0 half a session; S1 one session; S2 one and a half to two sessions; S3 one session; S4 half a session. About four to five sessions, plus the independent audits (of this draft, and of the built diff) and the owner's review of captures. The owner's own content (figures, cases, the certificate) is separate and his.
