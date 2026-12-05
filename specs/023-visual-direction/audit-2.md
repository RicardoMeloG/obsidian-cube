# 023: Audit 2, the Built Change

**Date:** 2026-11-29. What was checked on the built branch before the owner's review (acceptance, §6), and what it found.

## Gates

| Gate | Result |
|---|---|
| `npm run build`, `lint`, `typecheck:server`, `check:tokens`, `check:docs`, `check:privacy`, `check:admin` | Pass |
| `npm test` | 476 pass. `boundaries.test.ts` › "rejects React, three and the DOM sanitizer" timed out (5.5 s against 5 s) twice while a software-rendered check ran beside it, and passes alone; recorded as debt, not caused by this change |
| `check:budget` | 585.1 KiB, the heaviest first view `es/seguridad.html`, against the new 591.0 KiB limit; the four fonts are preloaded by every page |
| `check:layout -- --full` (12 viewports × 2 locales, 2560×864 and 2000×675 included) | Pass, no known failures. The first run found `1280x720 es agentic block-0-overflows` (internal scroll) and `320x568 es dock-label-cut-research`; fixed by 0.8 em instead of 1 em of padding on the Showcase's left block and by hiding the dock's icons at 320 px |
| `check:layout -- --worlds` (the name and the role over every world, WebGL in software) | Pass, 0 failures. Run on the build before the last fixes of this record (the case head's veil, the language switch's ink, the padding and the dock at 320 px), none of which touches the identity it measures |

## Contrast over the real scene (`scripts/check-stage-contrast.mjs`)

Six faces at 1366×768, 2000×675 and 390×844, Spanish, private content, every stage text element, the 5th percentile of the pixels behind it:

- The first run found three elements under 4.5:1, all on SISTEMAS at 1366×768: the second column of the before/after ("Hoy", 4.0:1; two items, 4.2:1 and 4.4:1) over the city's bright lines. The case template's head is not a panel and had no veil; it has one now. After: 6.2:1, 6.6:1 and 6.8:1.
- The lowest after the fix: 5.4:1 (INVESTIGACIÓN, a distinction's text over the world's rings, 1366×768); the language switch's inactive label measured 5.9:1 at 64 % of its ink and was raised to 82 %; in the run after, on AGENTIC and SISTEMAS, it is no longer among the three lowest (all 7.7:1 or more). Every other text is above 6:1, most at 7.8:1 to 8.3:1.

## External design audit of the six faces

OpenAI Codex, images only (the six faces at 1366×768 and 2000×675), rules 1 and 3–9, rule 2 excluded (T-3); owner copy the owner will rewrite (capitals typed in eyebrows and labels, the role in Title Case) out of scope.

- Rules 1, 3, 4, 5, 6, 7 and 8: Cumple, on the six faces and both sizes.
- Rule 9: Cumple a medias, on content only: PRODUCTOS repeats «Productos seleccionados» as the face title and the list's heading; SISTEMAS repeats «Más de 15 años» in the summary, the trajectory, the "Base" column and the steps.
- Verdict: no aprueba, for those two content points. No change to the design was asked. Both go to the owner's admin list (spec §4), with the eyebrows and the role.

## The worlds in each face's colour (§3.7)

**Date:** 2026-12-02, on `feat/world-palettes-023`, before the owner's choice (D-4). Owner's content; AGENTIC's accent set to `#b89ad9` in the built copy only, the value of §4.1 (AGENTIC's world does not depend on it).

**Gates.** `npm test` 486 pass in 57 files (`theme.test.ts` adds 10: the violet reproduced exactly, the lightness kept within 0.002, the hue turned by the accent's, the gamut, the half chroma of *tenue*, a grey accent, AGENTIC's world and CONTACT's signals unchanged, the query override, the cache). `lint`, `tsc` (app and tests), `typecheck:server`, `check:tokens` (0 in 110 files), `check:docs` (0, also after the documents of this section), `check:privacy` (0 in 370 files) and `check:admin` pass. `check:budget`: 586.6 KiB, `es/seguridad.html`, against 591.0; the theme code adds 1.5 KiB to the 585.1 KiB above, and the limit does not move.

**Contrast over the scene** (`check-stage-contrast.mjs`, `QUERY=mundos=tenue` and `QUERY=mundos=cara`, the six faces at 1366×768, 2000×675 and 390×844, Spanish). Every stage text passes at the 5th percentile in both tints:

| Tint | 1366×768 | 2000×675 | 390×844 |
|---|---|---|---|
| *tenue* | 5.4:1, RESEARCH (SYSTEMS 6.1, PRODUCTS 6.6) | 6.8:1, RESEARCH and PRODUCTS | 6.6:1, PRODUCTS |
| *cara* | 5.4:1, RESEARCH (SYSTEMS 6.0, PRODUCTS 6.7) | 6.8:1, PRODUCTS (RESEARCH 6.9) | 6.6:1, PRODUCTS |

The lowest element is the one of the violet run above (a distinction of RESEARCH over the world's rings, 5.4:1); SYSTEMS' lowest, 6.2:1 in violet, moves to 6.1:1 and 6.0:1. Turning the hue at the same lightness leaves the text's contrast where it was.

**The name and the role over every world** (`check:layout -- --worlds` with `QUERY`, both locales, the stage and cube mode at 1366×768 and the phone's hero at 390×844, three frames each): 0 failures in *tenue* and 0 in *cara*; the default matrix, the degradation and the behaviour checks of the same runs pass.

**A fault in the first measurement, fixed.** The site drops the query from the address once it has read it (`faceUrl.ts`), and the contrast script reloaded the page after each face, so the run of 2026-11-30 (*cara* at 1366×768 and 2000×675) measured the first face in the tint and the other five in violet. The script now loads its start address again, query included; the table above is from the corrected script. A separate check, the hue of the bright world pixels after the same navigation, confirmed the tint reached the worlds: SYSTEMS at 300° in violet, 260° in *tenue* and 254° in *cara* (its accent sits near 250°), with SECURITY and PRODUCTS turning the same way. In that comparison AGENTIC's world in *tenue* was also at half chroma, which the owner had not been told; it is now the approved violet in every tint (§3.7).

**Not measured.** The art-mode gallery with a tint (it takes the same theme as the embedded world; its controls' contrast over each world was measured on 2026-12-03, in «Acceptance 5 and 6» below); the stage contrast in English (the layout check's worlds cover both locales); real GPUs (all of it is WebGL in software); the worlds over time beyond the frames above.

## The cube's lettering (2026-12-02)

The dt-52 inventory found that `PremiumCube.tsx` drew each face's label and «OBSIDIAN CUBE» with `"Inter", "Helvetica Neue", Arial`: no face of the page is declared as «Inter» (the self-hosted file was «Inter Variable»), so the cube was lettered in Arial on Windows and Helvetica on a Mac, on `main` as well; not a regression of this change. The owner chose Instrument Sans from a comparison of Arial, Instrument Sans and Newsreader on a face. The textures are drawn with the fallback until `document.fonts.load` resolves, then again (§3.2).

## Independent audit of the built change (2026-12-03)

**Auditors:** two Claude Sonnet subagents without prior context (`AUDIT_MODELS=sonnet`, the owner's rule for this period), read only, on 2026-12-02 over `main...feat/world-palettes-023` at `39a5091` (the whole spec 023 change: the build of §3.1–§3.6, the worlds of §3.7, the cube's lettering). One audited the scene, the worlds and the check scripts (S-); the other the interface, the typography, the kernel and the documents (I-). Each finding was verified against the code by Claude Opus before it was answered.

| Id | Severity | Finding | Verified | Answer |
|---|---|---|---|---|
| S-1 | medium | `QUERY=mundos=…` did nothing in `check-layout.mjs`: it serves a production build, which ignores the override since D-4, so a run named «cara» measured *tenue* | Yes | The option is removed from `check-layout.mjs` (its header says `--worlds` measures the tint the build draws); `check-stage-contrast.mjs` keeps it, documented for a development server (`--url`). The `--worlds` runs with `QUERY` above were taken on 2026-12-02 while a production build still read the override, so they stand. |
| S-2 | low | Four worlds (RESEARCH, SYSTEMS, PRODUCTS, SECURITY) never freed their textures, geometries and materials: a new colour (or a new field size) rebuilt them and leaked the old ones | Yes | `useDisposable` (`vector-worlds/base/useDisposable.ts`) frees each object when it is replaced or the world unmounts, in the four worlds, as `VectorPlexusField` and `ContactWorld` already did. |
| S-3 | low | `check-stage-contrast.mjs` passed a face with no text found, and read only the element's own opacity | Yes | A face with no stage text fails; the colour's alpha takes the product of every ancestor's opacity. |
| S-4 | low | A face that failed to open stopped the run without saying which | Yes | Each face is caught: «did not open» is a failure of that face, and the run goes on with the next. |
| S-5 | low | `fonts.mjs` proves the files loaded, not that the stage draws with them; Instrument Sans italic is not required | Yes | Its header says so, and why the italic is not required (it draws only the owner's emphasis). |
| S-6 | low | Old indigo values left in the development showcase page and two neutral highlights of the cube | Yes | Kept on purpose and said in §5: the cube's highlights are its material, and the showcase page never ships. |
| S-7 | low | Missing tests: the lettering's font hook, an accent that is not six hex digits, the hex form of every role | Yes | The hook moved to `labelFont.ts` with five tests (`labelFont.test.tsx`: ready at once, fallback then ready, a failed load, no font API, no update after unmount); `theme.test.ts` adds the six-digit fallback, the hex form and the default tint *tenue*. The content schema accepts only `#rrggbb` (`HexColorSchema`, `visualContent.ts`), and `buildWorldTheme` says it expects that. |
| S-8 | low | The override is lost on a reload, and the comment did not say it | Yes | `theme.ts` says it is read once and that the site drops it from the address. |
| I-1 | medium | The owner-content acceptance (`--require-complete-content`) counted a missing eyebrow as an example fallback, so it would refuse forever once AGENTIC's eyebrow is left blank (§4, D-2) | Yes | `eyebrow` is out of `fallbackFields`, with the reason in a comment. The code has no test of its own (it runs inline in the check). |
| I-2 | medium | The nudge's text fell to 11.2 px at the smallest base size, under the 12 px floor | Yes | `font-size: max(12px, 0.86em)` in `cubeNudge.css`. |
| I-3 | medium | No record for acceptance 5 (axe) and 6 (dialog and art mode) | Yes | Measured on 2026-12-03, below («Acceptance 5 and 6»). |
| I-4 | medium | `docs/assets.md` still listed Inter as the bundled font | Yes | It lists Instrument Sans and Newsreader, 5.3.0, SIL OFL 1.1 (read from the installed packages). |
| I-5 | medium | `GlyphTile`, `NumberBadge`, `ui/Eyebrow.tsx` and `.glyph-tile` were unused and kept dead tokens alive; `docs/architecture.md` still listed them | Yes | Removed with the owner's yes (2026-12-03); the architecture line follows. `check:tokens` then found `--color-night-900` unused, and these had no other user either: `--text-eyebrow`, `--text-badge` (and their sub-properties) and `--accent-faint`. All four are removed. |
| I-6 | low | `visual-direction.md` still gave copper to numeration and corner marks | Yes | Copper is for active states and thin rules; numbers are text in the accent, the panels and the dialog have no corner marks, the cube's frame keeps its brackets. |
| I-7 | low | Some functional icons kept other sizes and strokes | Yes | The top bar, the catalog's link arrow, the ledger's tally, the nudge, the art mode's way back and the rotate hint are now 16 px with a 1.5 px stroke. The case template's before/after arrow stays 20 px as a separator, not a control (stroke 1.5), and §3.4 says so. The icons inside the stage's tiles, buttons, rows and dock were already forced to 16 px and 1.5 by CSS. |
| I-8 | low | The eyebrow is Newsreader italic, which §3.2 and the docs did not list | Yes | It is the lab's approved look: §3.2 and `visual-direction.md` list it (italic, 0.95 em of the stage text, never under 12 px). |
| I-9 | low | Dead `st-panel--glass` class names and an unused `text-accent-gradient` utility; the top bar and dock keep glass unstated | Yes | Both removed; §3.3 says the top bar's links and the dock keep their glass, as controls rather than reading surfaces. |
| I-10 | low | Stray blank lines in `artMode.css`; the dev page's old background; the admin names Inter | Yes | The blank lines go; the dev page is §5's kept value; the admin is a non-goal (§5) and keeps its own font stack. |
| I-11 | low | §10 did not match the diff; the budget's raise said KB; the theme's +1.5 KiB was not recorded | Yes | §10 rewritten from the diff; the raise says KiB and records the 1.5 KiB of §3.7 inside the 1 % headroom. |

What the auditors verified and found right, in short: every literal of §3.1, the OKLab maths and the identity path of the worlds, the hook dependencies and the disposal in `VectorPlexusField` and `ContactWorld`, the dev-only override, the eyebrow rule end to end, the font preload (exactly the four files, on every page), the 12 px floor across the stage's roles, focus rings, reduced motion and the visually hidden proof kind.

## Acceptance 5 and 6, measured (2026-12-03)

Build of `feat/world-palettes-023` with this section's fixes, the owner's content, AGENTIC's accent set to `#b89ad9` in the built copy only (§4.1). Scripts in the builder's scratch space (`axe.mjs`, `dialog-art-contrast.mjs`), the method of `check-stage-contrast.mjs`.

- **Acceptance 5, axe** (`@axe-core/playwright`, WCAG 2.1 A and AA rules, without WebGL so the stage opens on a face): the six faces at 1366×768 and 390×844 in both languages, the detail dialog in both languages and sizes, and `/methodology` and `/es/metodologia` at both sizes: 32 pages or states, 0 violations. axe leaves as «incomplete» the colour contrast of text over the scene or a gradient (22 to 89 nodes a page), which it cannot judge: that is what the pixel measurements below and in «Contrast over the real scene» cover. `check:layout` runs axe too, but on the landing face only (AGENTIC), at each viewport and language.
- **Acceptance 6, the detail dialog** (WebGL in software, 1366×768 and 390×844): every text at 6.3:1 or more at the 5th percentile, the lowest its face label (12 px); the body at 8.6:1. Instrument Sans throughout, the title in Newsreader.
- **Acceptance 6, the art mode** (1366×768, over each of the six worlds of the gallery; the mode is not offered on a phone): every text at 5.1:1 or more, the lowest the owner's signature (12 px, ink at 50 %, 5.1:1 over every world); the world's title 7.1 to 7.2:1, the way back and the world buttons 8.3:1. Instrument Sans throughout.
- **Two faults of the measuring method, found and fixed on the way.** (1) Text hidden by setting its colour went on showing in the picture where the element has a colour transition (the art mode's buttons): the element's transition is now turned off first. (2) The 5th percentile of an element's whole box landed on a control's 1 px light border (the current world's button read 2.6:1 over a fill where its text is about 15:1): the pixels sampled are now those of the text's own box (a `Range`). Both fixes are in `check-stage-contrast.mjs` too, where the first fault could only lower a reading and never raise it; with the text's own box it also showed a text under the phone's dock (PRODUCTS, a list row scrolled under it), which is not seen there: text another element covers is now skipped. The stage was measured again with the corrected script (below).

- **The stage over the scene again** (`check-stage-contrast.mjs` as corrected, the six faces at 1366×768, 2000×675 and 390×844, Spanish, the worlds in *tenue*): every stage text at 4.5:1 or more at the 5th percentile. The lowest: 5.8:1 (RESEARCH, a distinction's text, 1366×768), 5.9:1 (RESEARCH, «Publicación abierta», 2000×675), 6.1:1 (SYSTEMS, a before/after item, 1366×768); on the phone the lowest is 6.6:1. The text counts are a few lower than in the runs above: the texts under the phone's dock and outside the view are no longer counted.

**Gates after this section's fixes** (2026-12-03, the owner's content): `npm test` 494 pass in 58 files; `lint`, `tsc` (app and tests), `typecheck:server`, `check:tokens` (0 in 109 files), `check:docs`, `check:privacy`, `check:admin` pass; `check:budget` 586.4 KiB (`es/seguridad.html`) against 591.0; `check:layout -- --full` and `check:layout -- --worlds` pass with no known failures (layout, axe, the degradation and behaviour checks, and the name and the role over every world: 0 failures).

## Rode along: the direct e-mail (2026-12-04)

The owner asked for a fast way to write to him for people with little time: «Correo» in the top bar only went to CONTACT, which offered GitHub and LinkedIn. He chose a direct e-mail now and the contact form later, as its own work (`docs/roadmap.md`). When CONTACT has an e-mail channel with an allowed `mailto:` (`contactEmail.ts`), «Correo» is that link, with no new tab; without one it still goes to the face. The e-mail row has a «Copiar» button beside its link (`templates/CopyAddress.tsx`): it copies the bare address, says «Copiado» or «No se pudo copiar» in a polite live region, and returns after 2 s. The schema, `safeHref` and the publish rules already accepted a `mailto:` channel, and the examples already carry one (`owner@example.com`). The owner's address is typed in the admin, never committed; it is public by his choice: besides the stage, `llms.txt` and the profile pages list it (they list every channel), the static fallback page and the JSON-LD do not (`renderMachine.test.ts`). Not part of spec 023's design: it ships in the same deploy, after its own independent audit.

**Its audit** (Claude Sonnet, no prior context, read only, 2026-12-05, over `9e4d1ee`; no high finding), each checked and answered in the next commit:

| Id | Severity | Finding | Answer |
|---|---|---|---|
| C-1 | medium | The live region sat inside the button while the button's `aria-label` was removed outside the idle state: double or missing announcements. | The button's name stays «Copiar la dirección de correo»; one visually hidden `role="status"` span, a sibling outside the button, says «Copiado» or «No se pudo copiar»; the visible word is `aria-hidden`. |
| C-2 | medium | At 320 px the button (no wrap; «No se pudo copiar» about 140 px) squeezed the link to about 125 px, and the row reflowed when the word changed. | The three words share one grid cell, so the button keeps the width of the longest and never reflows; on a phone (the `phone` variant, 680 px and under) the button is its icon, 32 px square, its name and the status region unchanged; a failure shows an alert icon. Checked with `check:layout` and a capture of the row in its three states at 320 and 390 px. |
| C-3 | low | `mailtoAddress` kept `#…` and copied anything (`mailto:subject?x@y`, `a@b,c@d`, a `%0A`). | It cuts at `?` and `#`, decodes, and returns an address only if it is one plain address (`^[^\s@,]+@[^\s@,]+$`); otherwise the row has no copy button. Tests for the four cases. |
| C-4 | low | The documents did not say that the address also goes to the machine files. | Measured and written here and in `docs/roadmap.md`: `llms.txt` and the profile pages yes, the static fallback page and the JSON-LD no; a test pins it. |
| C-5 | low | Missing tests: the stage wiring, `MAILTO:`, the English strings, an unmount during the 2 s, a double click, a mailto on a non-email channel, a second e-mail channel, `onContact` in the fallback. | All added (`contactEmail.test.tsx`, 14 tests). |
| C-6 | low | The link moved on hover inside the new row while the button and the hairline stayed. | In the e-mail row the row moves (link, button and hairline together) and the link alone does not. |

## Left for the owner

- Review of the captures of the six faces (acceptance 8).
- The admin changes of §4, plus the two repetitions above.
- ~~D-4, the worlds' colour~~: taken on 2026-12-02, *tenue*, AGENTIC's world in the exact approved violet (§3.7, §8). The measurements above cover it; `CHOSEN_TINT` is `tenue` and the `?mundos=` override now works in development builds only.
