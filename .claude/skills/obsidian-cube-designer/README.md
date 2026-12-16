# obsidian-cube-designer

The project skill that applies `docs/visual-direction.md` to every visual change of the site. It is tracked as dt-51 and dt-57 on the owner's pending-work panel, which lives outside this repository. Claude Code loads it from `.claude/skills/` when a task matches its description; any other agent can read `SKILL.md` directly. Its independent audit and the answers are in `AUDIT.md`.

## Where it lives

It lives in this repository, not in a repository of its own, and it should stay here while it is specific to this site. Its rules speak about the cube, the six faces, the worlds and this site's tokens. It points to `docs/visual-direction.md` as the single source instead of copying its values, so a separate repository would either duplicate those values or point across repositories. Both would drift.

It moves to its own repository only if another project starts to use it. It would then need its own copy of the rules, versioning, and a way to tell this site's specifics from the general discipline. The owner asked for that on 2026-12-05, «siempre y cuando lo amerite»; today it does not.

## Trigger checks

The description should load the skill for design work on this site and stay quiet otherwise. Check it by hand after changing the description.

Should trigger:

1. «el título de Productos se ve muy plano, ¿le podemos dar más presencia sin que vuelva a parecer hecho por IA?»
2. «el dock se ve apretado a 390 px, ¿podemos quitar una etiqueta?»
3. «agrega un ícono para una cara nueva»
4. "Add a small bar chart of the findings by severity to the Security face's detail dialog."
5. «revisa estas capturas de Contacto a 390 px y dime qué rompe la dirección visual»

Should not trigger (near-misses):

1. «sube el umbral del chequeo de contraste de 4,5 a 5» (a gate change, not a design decision).
2. «traduce el resumen de Productos al español» (content).
3. «¿por qué el presupuesto de la primera vista se pasa por 3 KiB?» (a budget investigation).

## Design review exercises

Run these examples when checking the instructions. Keep observations from a capture separate from properties that require measurements.

- **Dock at 390 px (prompt 2).** Compare the Spanish Contact capture with the full-label requirement in `AGENTS.md`. Reject hiding a face or truncating its name. Compare keeping two rows of three with reducing the space around each icon. Verify all six names, the current-face cue, and keyboard focus. Use the layout check to determine whether the last action clears the fixed dock after scrolling. A single still cannot establish that.
- **Security chart (prompt 4).** When the spec 025 branch is available, review the English and Spanish bar examples in its `scripts/checks/fixtures/detail-blocks.json`. Compare a decorative chart with a ranked comparison. Check that the highlighted item keeps its identity when sorted, that a zero remains visible as a printed value and that the table confirms the highlight. Measure mark and text contrast separately with the active tokens. Flag any rendering or touch behaviour that still needs a built dialog.
