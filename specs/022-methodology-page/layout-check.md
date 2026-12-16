# Layout verification addendum (2026-12-16)

Scope: the built-content pass of `scripts/check-layout.mjs` (spec 010 H-06/H-13). No production changes, no new dependency, no network outside local preview, no changed budget, and no exemption for failures of these checks.

1. **Static pages** (spec 022, audit 2 F-7f). In the normal local and CI layout run, open the two methodology URLs in the existing browser without WebGL. Repeat the audit matrix at 320, 768, 1366 and 1920 CSS pixels. Require the right language and a visible `main.method` article, applied styles, no sideways scrolling, text of at least 12 CSS pixels on mobile (including SVG after scaling), and no axe violation. Check the contrast of text against the page gradient and the figure's boxes explicitly at 4.5:1 (spec 022 §7.8) where axe cannot. Vertical scrolling is intentional. A missing page or an app fallback fails.
2. **Keyboard contract** (spec 010 P3, spec 011 AD-02 and the second audit of the rich-dialog design, G-15). Both AGENTIC calls to action may legitimately be links. Keep the unmodified build in the layout matrix. Only in the isolated keyboard check, serve the built English document (the committed example when absent) with one deterministic button instead of relying on the author's choice of target. Wait for that button by its unique name before pressing Enter. Check the initial focus without moving it, both wraps (Tab and Shift+Tab), modality, inert background, Escape, scroll and return to the exact opener node.

Evidence: run the built-content layout check, including a build with two linked AGENTIC actions, and verify the stress matrix remains independent. Check that the page test rejects a contrast or layout regression. The static pages do not need a second run against stress or example overrides, which affect JSON fetched by the interactive cube only.

## Independent review (2026-12-16)

A separate agent reviewed the proposed checks before implementation. Accepted with clarifications above. Scope is the build under test (`--out-dir` or `dist`), not a later deployment artifact. Only the isolated keyboard pass overrides the English site response. A known-failures update must refuse these failures. The review also identified that moving focus to the title inside the check could hide broken initial focus and that testing for the opener's class alone was insufficient.

## Focused checks (2026-12-16)

A private copy of the build served the committed example with two real AGENTIC link targets. The keyboard and exploration checks passed. The two static pages passed at the four widths. Setting the paragraph colour to the page background and the SVG notes to 5 px in that copy yielded both expected failures in each language and size (16 failures). The stylesheet in the test copy was restored.
