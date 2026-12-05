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
