---
name: obsidian-cube-designer
description: >-
  Design or review visual changes to the Obsidian Cube portfolio, including
  responsive face layouts, the cube, motion, typography, colours, dialogs,
  charts, images and the methodology page. Use it for screenshot critique and
  design choices. Skip pure translation, gate maintenance and bundle analysis.
---

# Obsidian Cube designer

Work from the repository root. Read `AGENTS.md` and [Visual direction](../../../docs/visual-direction.md) first. For a critique, report the evidence and a recommendation. Change files only for an implementation request.

## The single source

`docs/visual-direction.md` holds the rules: the surface rules, the type scale, the Harmony Rules, and the Prohibited Visual Patterns. `src/styles/tokens.css` holds the values (colours, type roles), and `npm run check:tokens` checks their use. See `scripts/check-tokens.mjs` for its explicit exemptions, including scene code.

This skill points to both and does not restate them. Where it quotes a number, the number is only there for orientation; the document wins. Read the sections your change touches before you design. If a rule is missing, label your recommendation as a proposal. Record accepted changes in the source document when updating the design system is in scope.

Also read the spec behind the area you touch: spec 023 (the current look and its audits, `specs/023-visual-direction/`), spec 011 (templates and layout budgets), ADR 003 (accent and glyph per face). ADR 003 carries a note (2026-12-05) that titles are one colour since spec 023, T-2. A change that contradicts a dated decision needs the owner, not a silent override.

## The author's decisions, and why

Read the values in the document. These are the reasons, which keep a new surface consistent with the old ones.

- **"Violeta propio" as the identity.** The site was born violet. When that violet turned out to be the AI-interface default, the owner tried eight palettes live and kept a violet shifted towards red and less electric, because it fits the original idea (2026-11-27). He keeps today's amount of violet for now (spec 023, T-3). Not adding more on a new surface is this skill's proposal, not his decision.
- **One accent per face,** for the eyebrow, labels, icons and primary button, never the title (ADR 003, spec 023).
- **Worlds in their face's hue at half chroma ("tenue"), AGENTIC in the exact violet.** Each face reads by its world, and the first screen keeps its harmony (spec 023, D-4). The colour roles live in `src/features/scene/vector-worlds/base/theme.ts`.
- **Instrument Sans to read, Newsreader for the name, eyebrows and titles.** An editorial pairing replaced Inter, the most common AI-interface typeface. The second title line is italic in the same colour (spec 023, T-2).
- **The cube's lettering is Instrument Sans,** the same on every system.
- **Open structure.** No glass panels, hairline rows, a veil over the scene. Glass and reflection belong to the cube; boxes around the text made it a dashboard. The top bar's links and the dock keep their glass because they are controls, not reading surfaces.
- **Fine line icons without tiles, and AGENTIC's own cube glyph.** The owner likes icons and kept them; the generic part was the rounded tile and Sparkles. On 2026-12-05 he chose fine line icons over icons drawn in the cube glyph's geometry.
- **A 12 px floor, and contrast measured over the real scene.** Small, faint labels were the most-cited flaw, and text over a moving 3D scene cannot be judged against a flat colour.
- **The cube stays visible, and each face is a poster.** Long form goes to the face's detail dialog or a deep-dive page, never as scrolling inside the stage.

## What is prohibited

See Prohibited Visual Patterns in the document; Harmony Rule 4 points there too. These patterns read as AI-made because they are what a model produces when nobody decides.

Glow is prohibited on the interface: buttons, panels and text. The scene's volumetric ambient and the cube's underglow are the exception, because they are light in the 3D world, not decoration.

If a request asks for a prohibited pattern, name the rule it breaks, offer the authored equivalent (italic instead of a second colour, a hairline row instead of a card), and let the owner decide.

## Contradictions: decided and open

Never resolve a contradiction silently. When the documents disagree, follow the line below and take anything new to the owner.

Decided by the owner on 2026-12-05:
- **Icons.** Fine line icons win. The prohibition of «icon styles that do not match the cube glyph geometry» is gone from the document; AGENTIC keeps its own cube glyph.
- **Reduced motion.** The worlds should stop or nearly stop under `prefers-reduced-motion`. Verify both the stage and art mode on the branch under review, including a change in preference while the page is open. Compare the actual background over time with a stationary camera. Rendering frames alone does not establish movement.
- **Copper and ice.** The document now says what the site does: the face accent marks each face; copper is PRODUCTS' accent, and ice-blue belongs to the scene's light.

Open:
- **Harmony Rules 1, 5 and 6.** They stay marked as reconstructed until the owner confirms their wording, especially «no light weights at small sizes». Apply them, and flag a case where they decide the outcome.

## Procedure

1. **Read** the parts of the document and the spec your change touches.
2. **Propose two or three directions,** one sentence each. Name the one a model would produce by default and drop it, unless it is genuinely the best, and say why.
3. **Score each survivor** against the Harmony Rules. List the rule numbers that pass, fail or still need measurement, and any prohibited pattern. Mark rule 2 as set aside by T-3. Treat the reconstructed wording of 1, 5 and 6 as provisional. A screenshot alone cannot establish contrast over a moving scene.
4. **For implementation, build with the tokens and type roles that exist.** A new colour, role or spacing step goes into `tokens.css` and the document first, with its reason.
5. **Verify** with the checks below. Then look at the result at the document's reference sizes (Responsive Density), scene included, in captures: `node scripts/walkthrough.mjs` or the capture approach of spec 023's audits.
6. **Record.** If the change creates or reverses a rule, update the document in the same change. A large change follows `AGENTS.md`, Working Method: a spec, an independent audit, then the build.

## Checks

For implementation, run the repository checks in `AGENTS.md` and these visual checks against the current build. Keep private captures local. For a review, distinguish what you observed from what still needs testing.

- `npm run check:layout`: the default matrix of viewports and layout modes, the fonts really loaded, and axe on the AGENTIC page at each viewport and language. `-- --full` gives the full matrix; `-- --worlds` checks the name and role over every world.
- `npm run check:layout -- --content=stress`: every content field at its budget. CI runs it. It was missed locally once, on spec 023, and the deploy waited for the fix. Run it whenever spacing, type or a template changes.
- `node scripts/check-stage-contrast.mjs`: stage text over the real scene, with WebGL in software. It is local, not in CI. Run it after changes to colour, veils, type or a world.
- `npm run check:tokens` and `npm run check:budget`.
- Check the actual coverage in `scripts/check-layout.mjs`. Use axe separately on any changed state it misses, especially the open dialog.
- If this checkout includes spec 019's performance check, follow its triggers in `AGENTS.md` for scene, shell and first-view changes.

### Press feedback review

Check [Press feedback](../../../docs/visual-direction.md#press-feedback) on every changed button or link. Include Contact’s email and GitHub actions, a header link, a row, an inline link and a button. Compare hover with pointer down, then test a quick tap and Enter (also Space on buttons). Look for a visible response, a smooth return and stable focus. Repeat with reduced motion and check disabled controls.

In a local browser test, inspect the pressed style before releasing and sample the release animation immediately after activation. Intercept outbound clicks in the test only, after checking that the app left the default action intact. Do not launch a mail client or send a message.

Review [pending actions](../../../docs/visual-direction.md#pending-actions) with both fast and deliberately delayed responses. Verify that a second activation cannot repeat a pending operation, the ring stays within the original control, and cancellation or failure allows another attempt. Check a slow dialog, clipboard confirmation, language switching with a draft and the art mode veil. For external links check the icon movement and the absence of a waiting state.

## Stage and dialog regression checks

Apply the **Layout**, **Motion** and **Detail Dialogs** sections of [Visual direction](../../../docs/visual-direction.md). Use the checks relevant to the change.

- **First visit.** Watch the landing and wait long enough to see the invitation. Enter a face both before and after it appears. Wait through its delay again while reading. Test a direct face link, a skipped intro and reduced motion. Verify that the real name becomes visible after content loads.
- **Moving scene and dock.** For shared stage changes, inspect all six faces in Spanish and English at 1100 × 690, 1600 × 950 and 390 × 844. Check the ends of lines over motion, the cube's sharpness and horizontal overflow. Resize in both directions and switch languages after fonts load. Check every visible name and tagline for clipping. Compare reading and exploration modes.
- **Long and short dialogs.** Open the product cases, reach the last case with the keyboard, then scroll back up. Check the cue at both ends, after a resize and after late content arrives. Check a short dialog with no overflow. Escape must restore focus to the opener.
- **Bilingual evidence.** Compare the author's contribution and the scope of each claim in both languages. Follow shared evidence links signed out. Check that dated results still support the displayed figures and that a second face has no stale copy of the count. Keep private material out of examples and captures committed to the repository.

## Charts and evidence in detail dialogs

The owner accepted spec 025 on 2026-12-12. Its design is approved. Check §6 and the current code before claiming any feature is available. At acceptance, S1 and S2 covered the kernel and admin on the feature branch. Rendering, gates and the update to `docs/visual-direction.md` are separate stages.

When the design document lacks the dialog section, consult `specs/025-rich-detail-dialogs/spec.md` in the implementation checkout. If only the local feature branch has it, read it without switching branches with `git show feat/rich-dialogs-025:specs/025-rich-detail-dialogs/spec.md`. If neither copy is available, flag the missing contract and keep the review to the verified surface rules.

- Use §§3.3–3.5 to check the unchanged plain dialog, keyboard navigation, focus return and deferred loading of block data and styles.
- Use §§3.6–3.7 to select the form by task. For a comparison, use ranked horizontal HTML bars with printed values and a table. For change over time, use one line. Check actual label sizes on phones, contrast of marks and text separately, and a non-colour cue for emphasis.
- Use §§3.7–3.9 for images. Check the library reference, visible caption, alternative text, redaction of visible personal details and the evidence confirmation for that exact image. Metadata checks alone cannot verify the pixels.

## The apple-design skill is a reviewer

When available, `apple-design` may critique the result against Apple's guidelines. The repository defines the style. Where the two disagree, this site's documented decisions win; take the disagreement to the owner if it seems worth his time.
