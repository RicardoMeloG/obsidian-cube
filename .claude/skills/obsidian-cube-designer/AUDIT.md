# Audit of the obsidian-cube-designer skill

**Date:** 2026-12-05. **Auditor:** an independent Claude Sonnet agent without prior context (`AUDIT_MODELS=sonnet` for this period), read only, over commit `abc9ebc` (the skill, its README and the changes to `docs/visual-direction.md`). Every finding below was answered in the next commit on the same branch. An adjustment in the repository's terms (spec 012): documentation only.

| Id | Severity | Finding | Answer |
|---|---|---|---|
| K-11 | high | Three contradictions in the source were left unstated: Surface rules' fine line icons against «icon styles that do not match the cube glyph geometry»; reduced motion, which spec 023 calls honoured while spec 018 measured the scene still animating (about 53.6 fps); copper and ice micro-accents against the face accents. | A «Known open contradictions» section in `SKILL.md`, with the line to follow for each case and the rule never to resolve them silently. They go to the owner (README, questions). |
| K-1, K-2, K-3 | medium | The Harmony Rules section implied that the owner wrote all nine rules and that the audits applied all of them. «A new surface does not add more violet» was stated as his decision. The rules came from lab notes that are not in the repository. | The section now says the audits applied rules 1 and 3 to 9, and that rule 2 is set aside by T-3. The rules are reconstructed from spec 023 §1 and the lab notes, and the wording of rules 1, 5 and 6 is pending the owner. The skill marks «no more violet» as its own proposal. |
| K-4 | medium | «Glow» was prohibited without the scene's exception. | Glow is prohibited on the interface (buttons, panels, text). The volumetric ambient and the cube's underglow are the exception. |
| K-5, K-6, K-8, K-20 | medium | The skill restated the document's prohibited list and values, which would drift. | The skill points to Prohibited Visual Patterns, Surface rules and Harmony Rules. Rule 4 points to the prohibited list. Numbers are quoted for orientation only («the document wins»). The rules live in the document and the values in `tokens.css`. |
| K-7 | medium | 7:1 read as enforced. | «Aim for 7:1; the contrast check enforces 4.5:1 at the 5th percentile», in rule 7. |
| K-9 | medium | The top bar and dock glass exception (spec 023 §3.3) was missing from the Surface rules. | Added to the Surface rules and as one clause in the skill. |
| K-10 | low | «The rules most often broken» was unsupported. | Removed. |
| K-12 | medium | ADR 003 still says the accent colours the second title line. | The skill notes that spec 023 T-2 supersedes it. The ADR is not amended here, because a change under `docs/decisions/` is a large change. Left to the owner. |
| K-13 | medium | The chart and image rules read as binding before spec 025. | Labelled «builder's proposal, pending spec 025 and the owner's decision»; nothing binding. |
| K-14, K-15 | low | The axe and walkthrough claims overstated what the scripts do. | axe runs on the AGENTIC page at each viewport and language. The walkthrough is cited only for the captures its header describes. |
| K-16, K-17 | low | The procedure's verify step lacked sizes and a capture method; scoring had no form; bullets repeated; the description was long and its repository scope came late. | Step 5 links the document's reference sizes and names the capture route. A one-line scoring template was added and duplicates removed. The description starts with the repository's scope and is shorter. |
| K-18 | low | The should-not prompts were too easy. | Replaced with near-misses (the contrast threshold, a translation, the budget) and two near-miss should-trigger prompts added (the dock at 390 px, an icon for a new face). |
| K-19 | low | dt-57 was cited as if it were in the repository. | The README says the item lives on the owner's panel, outside the repository. |

## The owner's decisions on the open points (2026-12-05)

Ricardo decided the four questions the audit left for him, each as recommended. This makes the follow-up commit a large change (it touches `AGENTS.md` and ADR 003), with its own short independent audit:

1. **Icons:** fine line icons win. `docs/visual-direction.md` drops «icon styles that do not match the cube glyph geometry» and «prefer custom geometric glyphs»; AGENTIC keeps its own glyph.
2. **Reduced motion:** the worlds stop or nearly stop for visitors who ask for it. It is a separate code change, not part of this branch; the skill says it is decided and pending.
3. **Copper and ice:** the document's lines now say that the face accent marks each face; copper is PRODUCTS' accent, and ice-blue belongs to the scene's light.
4. **ADR 003** gains a dated note: titles are one colour since spec 023 T-2, and the icons rule above. **AGENTS.md** names the skill under Other References, as Claude's skill, with `docs/visual-direction.md` as the source for every agent.

Harmony Rules 1, 5 and 6 stay marked as reconstructed until he confirms them.
