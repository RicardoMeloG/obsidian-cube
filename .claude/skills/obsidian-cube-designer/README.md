# obsidian-cube-designer

The project skill that applies `docs/visual-direction.md` to every visual change of the site (pending-work panel, dt-51 and dt-57). Claude Code loads it from `.claude/skills/` when a task matches its description. Any other agent can read `SKILL.md` directly.

## Where it lives

It lives in this repository, not in a repository of its own, and it should stay here while it is specific to this site. Its rules speak about the cube, the six faces, the worlds and this site's tokens. It points to `docs/visual-direction.md` as the single source instead of copying its values, so a separate repository would either duplicate those values or point across repositories. Both would drift.

It moves to its own repository only if another project starts to use it. It would then need its own copy of the rules, versioning, and a way to tell this site's specifics from the general discipline. The owner asked for that on 2026-12-05, «siempre y cuando lo amerite»; today it does not.

## Trigger checks

The description should load the skill for design work on this site and stay quiet otherwise. Check it by hand after changing the description.

Should trigger:

1. «el título de Productos se ve muy plano, ¿le podemos dar más presencia sin que vuelva a parecer hecho por IA?»
2. "Add a small bar chart of the ethical-hacking findings by severity to the Security face's detail dialog."
3. «revisa estas capturas de la cara Contacto a 390 px y dime qué rompe la dirección visual»

Should not trigger:

1. «el deploy falló en npm audit por minimatch, arréglalo en una rama» (a dependency fix, not design).
2. "Write the Telegram notifier Lambda for spec 024 with the SES event parsing and the rate limits." (infrastructure)
3. «¿qué responde la API de check:live cuando la página 404 no trae CSP?» (a gate question; visual words appear, but no design decision)
