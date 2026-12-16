# 025: Audit 2, the First Revision

**Date:** 2026-12-12.

**Auditors:** two aXet passes with models of two providers, without prior context and read only (spec 012, D-6): GPT-6.1 Terra (openai) and Claude Sonnet 5.5 (aws_anthropic). The aXet service times out on requests past about 40,000 characters, so the audit went in self-contained parts, each with the project's rules, the spec sections it covers and the current code they name: content, dialog, charts, gates and admin.
- Terra read all five parts of revision `3c241f6` (the draft brought up to date with `main`).
- Sonnet answered the gates and admin parts of `3c241f6`. On the other three it got empty answers from its provider past about 30,000 characters, so those went again in five smaller parts of revision `e00f135`, which already carried the answers to Terra.

**Verdict:** not ready for the owner's decisions until the answers below were written. The four high findings were all real:
- the load-time schema would have sent every face to the example over one bad block (G-1, G-2);
- a new image would have kept the evidence box ticked for the old one (G-19);
- the refusal of old library files named no phase, so it would only have warned (S-7);
- the thumbnail upload path escaped the metadata check (S-43).

The audit also raised a new decision for the owner: where the blocks' text lives (D-10, from S-4).

Every finding was checked against the repository by Claude Opus before it was answered, and the spec was revised the same day.

**Found before the audit** (the draft against `main`, 2026-12-12, commit `3c241f6`):
- `check:perf` (spec 019) landed: S3 runs it, and acceptance 4 needs it with no raised limit.
- The first view's headroom is 2.7 KiB.
- The publish rules only warn in development, the admin's phase today, so the evidence box would have blocked nothing: D-5 now asks for it to block in both phases.
- The blocks' own stylesheet is named as an exception to the styling rule in `AGENTS.md`.

## GPT-6.1 Terra, on `3c241f6`

| Id | Severity | Finding | Checked | Answer |
|---|---|---|---|---|
| G-1 | high | List lengths in the schema make item counts block in both phases, and a list outside a new limit would no longer render. | Yes: `AGENTS.md` makes item counts publish rules; the compositions keep theirs in `layoutBudgets.json` `counts`; `loadSiteContent` parses the whole document and falls back to the example on any failure | §3.1: the schema holds only the shape; counts go to `counts`, and `value ≥ 0`, decimals and size to the publish rules. |
| G-2 | high | A strict union rejects an unknown `kind` at load, before the renderer can skip it, so the whole parse fails. | Yes: `loadContent.ts` line 52, `SiteContentSchema.parse` inside a `try` that returns the example | §3.1, «One bad block never costs the document»: each block parsed on its own and dropped when it fails; the admin checks them with the strict union; a test with an unknown kind and a malformed block. |
| G-3 | medium | Whether `highlight` indexes the items as written or as sorted is undefined. | Yes | §3.1: the items as written, before sorting. |
| G-4 | medium | Values have no precision or size limits and the formatter's options are unset, so small values can print as 0. | Yes: `Intl.NumberFormat` defaults to three fraction digits for decimals | §3.1: at most two decimals and under 10⁹ (publish rules), `maximumFractionDigits: 2`. |
| G-5 | medium | Refusing only `EXIF` and `XMP ` leaves the ICC profile and other chunks. | Yes: `webp.ts` reads only the first chunk's type | §3.8: an allow-list of image chunks (`VP8 `, `VP8L`, `VP8X`, `ALPH`); the tests cover `ICCP` and an unknown chunk. |
| G-6 | medium | The index focuses headings, but the trap only treats the title as a boundary, so Tab from the last heading leaves the dialog. | Yes: `DetailDialog.tsx`, `outside = … \|\| active === titleRef.current` | §3.4: the trap wraps by document position. |
| G-7 | medium | `--update` sets the limit to the smaller of the old limit and the size plus 1 %, so it would not lower it «to the new figure». | Yes: `check-budget.mjs` line 77 | §3.5: says what `--update` does and that, with 2.7 KiB of headroom, it keeps the current limit. |
| G-8 | medium | The gate measures whole files; the schema's own growth cannot be measured apart. | Yes | §3.5: the acceptance is the first view's whole growth, at most 2 KiB, with the entry chunk before and after recorded. |
| G-9 | medium | The highlighted bar is told only by colour. | Yes, by the design | §3.6: its label and value semibold; the table and the accessible name say which bar it is. |
| G-10 | medium | A warning on a low-contrast accent still ships unreadable marks. | Yes | §3.6: the renderer draws the marks in `--color-violet-300` when the accent falls under 3:1 against the surface; acceptance 5. |
| G-11 | medium | Points inside an SVG with `role="img"` are presentational, so their keyboard focus reaches no assistive technology. | Yes, by the ARIA rule for `img` | §3.6 and D-3: the points answer hover only; keyboard and screen-reader users read the table. |
| G-12 | medium | Thinning stops at every third label with no rule past it. | Yes | §3.6: the smallest step that keeps labels 48 px apart, the last label always shown. |
| G-13 | medium | Acceptance 7 does not check the profile pages, which §3.9 names. | Yes | Acceptance 7 names the profile pages. |
| G-14 | medium | axe does not measure the contrast of graphics, so the 3:1 for marks is unchecked. | Yes | Acceptance 5: a unit test over the example accents and the fallback (G-10). |
| G-15 | medium | `checkBehaviour`'s first pass needs a target-less call to action on AGENTIC, which no rule guarantees for the built content. | Yes: `check-layout.mjs` line 598 | No change. The pass exists today and passes; this spec does not change it, and its new pass uses the stress content, where `stressContent.mjs` sets the call to action. |
| G-16 | medium | Nothing checks that the fixture reaches the counts and budgets it claims. | Yes | Acceptance 8: the `stressContent` test asserts twelve blocks, every kind and every field at its budget. |
| G-17 | medium | `ICCP` can carry descriptive text (the admin part's form of G-5). | Yes | As G-5. |
| G-18 | medium | Files stored before the check are never parsed and can still be published. | Yes: the media store stores the bytes after the header check | §3.8: on publish, every image a block references passes the same parser. |
| G-19 | high | Changing the image keeps the evidence box ticked, so a confirmation given for one image approves another. | Yes: `form-media.js` `apply` replaces only the media value | §3.8: a new image clears it in the form; since S-9 the box stores the confirmed image's `src`, so the server refuses it too; `check:admin` tests it. |
| G-20 | medium | Changing the image keeps the old alternative text. | Yes: `form-media.js` line 19, `alt: current.alt \|\| ''` | §3.8: a new image clears the alternative text, which is required, for every image field. |

## Claude Sonnet 5.5, nine smaller parts of `e00f135`

| Id | Severity | Finding | Checked | Answer |
|---|---|---|---|---|
| S-1 | medium | Where the tolerant and the strict forms of the blocks live, and how they avoid drifting apart. | Yes: one `SiteContentSchema` serves the site, the defaults and the admin | §3.1, «One source for both forms»: `detailBlocks.ts` holds the per-kind schemas; the tolerant form wraps them in `z.catch`; one test parses with both. |
| S-2 | medium | Counts are publish rules, so the renderer meets lists of any length; only bars have defined behaviour. | Yes | §3.1, defensive rendering: lists cut to their maximum, a block under its minimum skipped. |
| S-3 | medium | No text alternative for the charts, and evidence has no alternative text. | Not real: this part held §3.1 and §3.2 only; §3.7 gives each chart an accessible name and a table, the media reference requires `alt` (AD-03), and §3.9 gives machines the rows | No change. |
| S-4 | medium | The blocks travel in the site document every visit fetches, with no cap per face or document, and only the schema's growth is measured. | Yes: `loadSiteContent` fetches `site.{locale}.json` on every visit, and `check:budget` does not measure it | **D-10**, new: (a) the blocks in their own document, fetched when a detail is about to open (recommended); (b) in the site document with 4,000 visible characters per face. §3.5 and Outcome 4. |
| S-5 | low | Twelve text blocks contradict the rule that long essays belong on deep-dive routes. | Not real: `docs/visual-direction.md`, Deep-dive Pages: «A face's long form otherwise opens in its detail dialog» | No change. |
| S-6 | low | Cases' `context` can expose client details, and nothing checks it. | Yes | §5, Confidentiality: named; only the hint and the owner guard it. |
| S-7 | high | The refusal of old files on publish names no phase, and the kernel's rules cannot read bytes. | Yes: `publishIssues` is pure | §3.8: the content service runs it, in both phases. |
| S-8 | medium | How the rule tells owner content from example content is undefined. | Yes | §3.8: by the image's path; `EXAMPLE_MEDIA_PREFIX` (`/examples/`) needs no box. |
| S-9 | medium | Only the form clears the box; a bypass or a hand-edited file keeps it for a new image. | Yes | §3.8: the box stores the confirmed image's `src` (media files are named by their hash), and the server's check needs it to match. |
| S-10 | medium | Bytes after the RIFF size, a mismatched size, or `VP8X` flags that announce metadata. | Yes: `readWebpSize` reads the first chunk only | §3.8: the chunks are walked to the RIFF size; trailing bytes and announcing flags are refused. |
| S-11 | low | How the always-blocking rule is split out, and whether it runs on drafts and the future Lambda. | Yes: drafts are saved without schema (`content.service.ts`) | §3.8: in the validation every publish goes through; drafts unchecked, never public; the Lambda reuses the service. |
| S-12 | low | D-9 (a) raises the limit by whatever is measured, with no bound. | Yes | D-9: up to 4 KiB; past that, (b). |
| S-13 | medium | The order puts the index after the points; the index's bullet puts it below the title row. | Yes | §3.4: in the flow after the points, sticky once scrolled past. |
| S-14 | medium | The index's height varies, so `scroll-margin-top` cannot be a constant. | Yes | §3.4: measured with `ResizeObserver` into a custom property. |
| S-15 | medium | The current entry is visual only: no `aria-current`, no named `nav`. | Yes | §3.4: a `nav` named from `copy.ts`; `aria-current="true"`. |
| S-16 | medium | Which entry is current is undefined, and a short last block never becomes current. | Yes | §3.4: the last heading past the index's edge; the last at the end of the scroll; a click sets it. |
| S-17 | medium | No method to detect hidden or inert elements. | Yes | §3.4: `closest('[hidden], [inert]')` or no client rects. |
| S-18 | low | Whether «Enlaces» counts towards the three. | Yes | §3.4: it does not. |
| S-19 | medium | `DetailDialog.tsx` would pass the 250-line rule. | Yes: the rule is in `AGENTS.md` | §3.4: the trap moves to `useFocusTrap.ts`. |
| S-20 | low | No id scheme, and `focus()` scrolls on its own. | Yes | §3.4: `detail-block-N`; `focus({ preventScroll: true })`. |
| S-21 | medium | The chunk-name check passes if a static import merges the chunk into the entry. | Yes | §3.5: the build must emit the `DetailBlocks-*` chunk and stylesheet. |
| S-22 | medium | Plain CSS has no stated way to use the layout modes. | Yes: `stage.css` uses `@variant` | §3.5: `@reference` and `@variant`, as `stage.css` does. |
| S-23 | medium | 2 KiB may be unrealistic. | Yes, unmeasured | No change beyond D-9's bound: the build measures it. |
| S-24 | low | The measure does not say whether it uses the example or the owner's content. | Yes: CI builds with the example; the deploy's build runs no `check:budget` | §3.5: with the committed example; the owner's blocks never enter the first view's HTML. |
| S-25 | medium | Nothing covers the lazy chunk failing to load, nor announces the loading. | Yes | §3.5: `aria-busy`, an error boundary with a retry. |
| S-26 | medium | The lazy path has no budget. | Yes | §3.5: `lazyLimitBytes` for the chunk and its stylesheet. The time to open a dialog stays unmeasured. |
| S-27 | low | Nothing checks the images' attributes. | Yes | §3.5: the stress check verifies them. |
| S-28 | medium | An owner accent close to the context gray passes 3:1 but loses the highlight. | Yes: the example accents measure 2.0 to 4.2:1 against the gray | §3.6: an admin warning under ΔE 15; the semibold label carries the highlight regardless. |
| S-29 | medium | The renderer needs the surface colour in TypeScript; a literal fails `check:tokens`. | Yes | §3.6: read from the computed tokens; the test reads `tokens.css`. |
| S-30 | low | The context gray is 3.2:1 on the surface, a thin margin, and untested. | Yes: 3.20:1 on `#0c0e1e` | §3.6: the unit test holds it at 3:1. |
| S-31 | low | Behaviour past eight bars is undefined. | Yes | As S-2. |
| S-32 | low | Hover does not exist on touch screens. | Yes | §3.6: the table is the touch path. |
| S-33 | low | The table appears after a press; machines may miss the data; no `aria-expanded`. | Yes | §3.6: `aria-expanded` and `aria-controls`; machines get the rows from §3.9. |
| S-34 | low | The chart code with its observers is not said to load only with a dialog. | Not real: §3.5 puts the charts in the lazy chunk | No change. |
| S-35 | medium | `buildStressContent` never fills blocks, and the fixture is undefined. | Not real: this part lacked §3.2, which defines the fixture; S4 changes `stressContent.mjs` | No change. |
| S-36 | medium | Detail images keep example paths, which the publish rules would refuse. | Partly: the stress check runs no publish rules | §3.9: the fixture's `/examples/` images need no box and are already served. |
| S-37 | medium | `checkBehaviour` uses its own context, so the second pass would not get the stress content. | Yes: `checkBehaviour` never calls `serveContent` | §3.9: the second pass routes the stress content into its context in every run. |
| S-38 | medium | Acceptance 4 is circular: «the schema's measured growth» has no figure or method. | Yes: §3.5 was fixed for G-8, acceptance 4 was not | Acceptance 4 rewritten as §3.5. |
| S-39 | medium | Acceptance 8 leaves out `check:privacy`, `check:admin` and the full `check:layout`. | Yes | Acceptance 8 lists them, with the walkthrough. |
| S-40 | medium | Profile pages are built from the profile document, and `faceText` covers faces only. | Not real: `renderProfilePage` renders every face through `htmlFace`, which reads `faceText` | §3.9 says how. |
| S-41 | low | A unit test cannot read `main` at run time. | Yes | Acceptance 1: S1 commits the snapshot files. |
| S-42 | low | Whether block strings pass through `toPlainText`. | Yes: `faceText.ts` uses it for the detail | §3.9: every block string does. |
| S-43 | high | `storeThumb` goes through the same `check` and is served too; only the image path is named. | Yes: `mediaStore.ts` lines 40 and 48 | §3.8: both upload paths. |
| S-44 | medium | Chunk walking unspecified. | Yes | As S-10. |
| S-45 | medium | The refusal of old files names no phase. | Yes | As S-7. |
| S-46 | low | Unreferenced old files stay in the library and served. | Yes | §3.8: the library marks them; removing them is the owner's choice. |
| S-47 | medium | A browser's encoder may write an ICC profile, refusing the owner's own upload. | Unverified across browsers | §3.8: the refusal says so and names Chromium, the end-to-end test's browser and the owner's (Edge). |
| S-48 | medium | Owner content against example content undefined. | Yes | As S-8. |
| S-49 | low | The size check trusts the `VP8X` canvas; one image chunk is not required. | Yes | §3.8: exactly one image chunk; the canvas must match it. |
| S-50 | medium | Only `wrap` takes a hint; groups, lists, unions and images have no slot. | Yes: `form.js` line 39 | §3.10: under the legend for those. |
| S-51 | medium | `state.open` is keyed by path as well. | Yes: `form.js` line 162 | §3.10: both follow the item. |
| S-52 | medium | A new upload gets an empty alternative text. | Not real: `alt` is required (`compositions.ts` line 30), so the shape refuses it | §3.8 (G-20) clears it on a new image. |
| S-53 | low | A cleared required number, and who enforces `min` and `max`. | Yes: `Number('')` is 0 | §3.10: left empty and refused by the shape; limits are publish rules. |
| S-54 | low | How an error path reaches a folded item, and in which phase. | Yes | §3.10: by the item key, for warnings and errors. |
| S-55 | low | `browse` has no `catch` and stays on «Cargando…». | Yes: `form-media.js` | §3.10: an error line with a retry. |
| S-56 | low | No byte limit for uploads in the form. | Partly: the server's limit is 3 MiB (`MEDIA_LIMITS`) | §3.10: named; evidence images load only with their dialog. |

**Sonnet's first answers on `3c241f6`,** cut off by its provider and not counted as passes, added two findings the later parts did not repeat:
- The box and the hint covered the image's pixels but not its caption, text and alternative text, which are published and indexed. Answer, §3.8: the box covers them.
- Its end-to-end metadata test searched the raw bytes for a four-letter string. Answer, §3.8: the test reads the chunk table. `check:admin` runs in Chromium through Playwright, so `toWebp` runs there.

The rest of those answers repeated G-1, G-2, G-5, G-18, G-19, S-8, S-43, S-51 and S-53.

## Open after this audit

- **D-10** goes to the owner with D-1 to D-9.
- **G-15** goes to the owner's pending-work panel as a low-priority finding. The existing behaviour pass needs AGENTIC's built content to keep a call to action without a target, and no rule guarantees it.
