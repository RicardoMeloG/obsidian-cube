# 023: Audit 1, the Draft

**Date:** 2026-11-29. **Auditor:** an agent without prior context (Claude Sonnet, as `AUDIT_MODELS=sonnet` sets for this period, spec 012). It read the draft and checked it against `AGENTS.md`, `docs/visual-direction.md`, `docs/architecture.md`, ADR 003, ADR 006, spec 011, spec 012 and the code the draft names. It changed nothing. The font byte figures come from packages not installed in this repository; it took them as given and checked the arithmetic.
**Verdict:** the draft needed revision before it is built; the design itself needed no rework. Every finding below was checked against the repository by Claude Opus before it was answered, and the spec was revised the same day.

## Verified by the auditor

- The font arithmetic: 184,524 bytes for the four files, +136,268 bytes (+133.1 KiB) after removing Inter.
- The budget limit, 467,920 bytes (457.0 KiB).
- `preloadLatinFont` and `src/main.tsx` name Inter; `check-layout.mjs` checks `"Inter Variable"`; `docs/architecture.md` and ADR 006 name Inter; the methodology stylesheet imports Inter itself.
- The stage base size `s` in the spec is the one in `stage.css`.
- The phone floors exist in `stage.css`.
- The eyebrow fallback is in `normalizeSections`, and two tests depend on it.
- The dock's label is a grid item, so `::first-letter` applies to it.
- `StageIcon` maps `sparkles` to Lucide's Sparkles, and `drawFaceGlyph` exists.
- `visual.json` is not tracked and only `visual.example.json` is committed.
- The prohibited pattern about icon styles is in `docs/visual-direction.md`.

## Findings and answers

| Id | Severity | Finding | Checked | Answer |
|---|---|---|---|---|
| F-1 | high | Only the upright fonts were to be preloaded, but `check:budget` fails on a file in `alwaysLoaded` that a page does not announce. | Yes: `check-budget.mjs`, "Not preloaded from", sets the exit code | §3.2: all four files are preloaded. The italic Newsreader draws the second title line on every face, so a late load would only shift the title. |
| F-2 | high | Removing the proof's kind label breaks a required slot (`proofs[].kind`) and the test that every slot is rendered. "The metadata line says the same thing" was not true in general. | Yes: `layoutBudgets.json`, `compositions.ts`, `StageComposition.test.tsx` | §3.5: the kind stays in the markup as visually hidden text, so the slot, the schema and the test do not change. The claim is replaced by the audit's reason: the proof title already names the artefact. |
| F-3 | high | The eyebrow mechanism was mis-stated: an empty string is rejected on publish, and only an absent key falls back. The kernel files, the tests and the admin behaviour were not named. | Yes: `siteContent.ts` (optional, minimum length 1), `normalizeSections` uses `??`, and `server/admin/form.js` already removes an optional field left blank | §3.5 restates it: a published face without the key shows no eyebrow. It names `Heading`, `Catalog.tsx` and both tests. §4 says "left blank". |
| F-4 | high | Acceptance named checks that do not exist. The contrast gate measures the identity only, the full matrix has no 2000×675 or 2560×864, and `check:layout` runs without WebGL. | Yes: `check-layout.mjs`, `FULL_VIEWPORTS`, WebGL disabled | §6: the layout check gains the two viewports; internal scroll was already a failure (`block-N-overflows`), which then covers them. Contrast over the scene is measured by a new local script with WebGL (`check-stage-contrast.mjs`), run by the builder before the merge, with the result in `audit-2.md`. |
| F-5 | medium | `faces.ts` does not hold the AGENTIC default. Tests and files that carry the old violet were missing. | Yes: `faces.ts` holds `FACE_ORDER` only; `visualContent.test.ts`, `tickRing.test.ts`, `LandingRing.tsx`, `theme.ts`, `renderSeo.ts` (`theme-color`), `seo-fallback.css`, `favicon.svg` | §3.1 lists them row by row, and the two tests change with the colours. The favicon is a non-goal. §10 corrects the stale claim in `docs/visual-direction.md`. |
| F-6 | medium | The "Today" column was wrong for `--color-violet-haze`, `--color-violet-deep` and the world theme. | Yes: `tokens.css`, `theme.ts` | §3.1 now has one row per token or literal with its true value. Haze and deep both become `#7a52b8`, as in the lab the owner approved. |
| F-7 | medium | The type scale lives in two places (em in `stage.css`, rem roles in `tokens.css`), and the spec did not say which one changes, nor name the dialog, the nudge, the art mode and `ui/Eyebrow.tsx`. | Yes | §3.2 describes the two layers: the stage takes the approved scale, and the rem roles rise to a 12 px floor and lose the uppercase and tracking. §3.3 and §10 name the files. |
| F-8 | medium | The 12 px label floor conflicted with the phone floor `max(11px, 0.68em)`. | Yes: `stage.css` | §3.2: the phone label floor rises to 12 px. Acceptance 4 covers every layout. |
| F-9 | medium | The design reverses written rules that §10 did not list: black glass surfaces, obsidian cards, corner marks, the 2026-10-14 nesting rule, "a sober sans-serif", muted text at 3:1, and the deep-dive pages' typography. | Yes: `docs/visual-direction.md` | §10 lists those sections. §8 records that T-2 supersedes the 2026-10-14 decision. §3.2 says the methodology page uses the display face for its `h1` and `h2`. |
| F-10 | medium | `edgeHeaders.test.ts` names Inter's file. The lazy italic could shift the title's layout. | Yes | §10 names the test. F-1's preload answers the shift. Spec 019 is a draft, which §3.2 now says. |
| F-11 | medium | `document.fonts.check` passes for a family that no face declares, so `font-not-loaded` could pass vacuously. | Yes: `check-layout.mjs` uses `fonts.check` | §6.2: the check reads `document.fonts` faces with `status` `loaded` for each family and style it needs, and a test with a missing file makes it fail. |
| F-12 | low | The dictionaries are already sentence case, since the uppercase comes from CSS. The dock trick breaks acronyms. | Yes: `copy.ts`; 30 `text-transform: uppercase` rules | §3.5: sentence case comes from removing the CSS rules. The acronym limit is stated, and `docs/visual-direction.md` will say it. |
| F-13 | low | The "+281 KB" lab figure did not reproduce, and the units were not stated. | Yes: the figure was wrong; the auditor's own figure mixed units | Recomputed with the same Instrument Sans files: +285.7 KiB with the italic and +254.6 KiB without. The unit is KiB throughout (header). |
| F-14 | low | The art mode and reduced motion had no acceptance line. | Yes: `src/app/artMode.css` uses violet tokens and tracked uppercase | §6.6 covers the art mode and the dialog. §5 states that reduced motion is unchanged. |
| F-15 | low | The stacked and phone layouts were not specified. | Yes | §3.3: a vertical veil behind the column, the same rows. Contrast is measured at 390×844 (§6.3). |
| F-16 | low | `Catalog.tsx`'s own eyebrow, `layout-known.json`, the numbered circles in every template and the two-tone title's gradient were missing. | Yes, except the gradient: the two-tone title is `.st-title__accent` in `stage.css`, and the `text-accent-gradient` utility is not used by any component | §3.3, §3.5 and §10 name them. The title rule points to `.st-title__accent`. |
