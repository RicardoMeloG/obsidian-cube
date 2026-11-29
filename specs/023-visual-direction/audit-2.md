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

## Left for the owner

- Review of the captures of the six faces (acceptance 8).
- The admin changes of §4, plus the two repetitions above.
