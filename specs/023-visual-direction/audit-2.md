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

**Not measured.** The art-mode gallery with a tint (it takes the same theme as the embedded world; not looked at); the stage contrast in English (the layout check's worlds cover both locales); real GPUs (all of it is WebGL in software); the worlds over time beyond the frames above.

## The cube's lettering (2026-12-02)

The dt-52 inventory found that `PremiumCube.tsx` drew each face's label and «OBSIDIAN CUBE» with `"Inter", "Helvetica Neue", Arial`: no face of the page is declared as «Inter» (the self-hosted file was «Inter Variable»), so the cube was lettered in Arial on Windows and Helvetica on a Mac, on `main` as well; not a regression of this change. The owner chose Instrument Sans from a comparison of Arial, Instrument Sans and Newsreader on a face. The textures are drawn with the fallback until `document.fonts.load` resolves, then again (§3.2).

## Left for the owner

- Review of the captures of the six faces (acceptance 8).
- The admin changes of §4, plus the two repetitions above.
- ~~D-4, the worlds' colour~~: taken on 2026-12-02, *tenue*, AGENTIC's world in the exact approved violet (§3.7, §8). The measurements above cover it; `CHOSEN_TINT` is `tenue` and the `?mundos=` override now works in development builds only.
