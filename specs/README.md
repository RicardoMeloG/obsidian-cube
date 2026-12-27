# Specs

A product milestone is described here before it is built.

The path to publishing ran in five stages, each closed before the next started (ADR 007, ADR 008): normalization (spec 010), compositions (spec 011), content, security and release. The first release went live on 2026-11-12 at https://ricardomelog.com; of the security stage only the contact form and the CV request remain, behind a captcha. Specs not yet written, numbered when they start:

1. `presentation-state`: the thesis or opening state of the site.

The hardening of the local admin is not a spec: the admin stays on 127.0.0.1, and its cloud form is the Cognito admin of ADR 004 (spec 010, section 12).

In order:

- `009-cube-intro/`: built and live (merged 2026-10-13). The first-visit intro (the cube falls through the beam shedding sparks and lands) and the rotate invitation asked for by ADR 002, point 4.
- `010-architecture/`: architecture and harness (system, repository, site modules, styling, layout modes, degradation, gates). Built in P0 to P4 and closed after two independent audits (`audit-1.md`, `audit-2.md`).
- `011-stage-compositions/`: accepted (2026-10-15) and merged (2026-10-18). The stage layout and per-face compositions as templates the owner edits from the admin (content in the kernel documents, owner images, forms generated from the schemas), with the CONTACT world.
- `012-proportional-gates/`: accepted and built (2026-11-13). The pre-push hook classifies each push by the paths it changes (adjustment, change, large change), asks code for an audit of its exact diff and the contract for its spec or ADR, and refuses ignored files and secrets.
- `013-visits-dashboard/`: built, in `main` since 2026-11-20. A visits view in the local admin (world map by country, total, humans and crawlers, per day and per page) fed by CloudFront standard logs (v2) with chosen fields and no IP, in a private bucket kept 90 days. The log delivery stays off until the owner turns it on.
- `014-cost-guardrails/`: built and in force (2026-11-14). A cost ceiling of about 20 USD a month: the CloudFront flat-rate Free plan (no overage charges), IP rate limiting in its web ACL, a kill switch that disables the distribution when a 20 USD budget is passed, and the alerts.
- `015-match-log-receiver/`: deployed (2026-11-14). A write-only receiver for the Iron Bastion game's match logs behind `/api/iron-bastion/*`, a Lambda only CloudFront can invoke, one JSON per match in a private bucket kept 12 months.
- `016-layered-security/`: analysis (2026-11-19). The controls in place with their evidence, where the layers are redundant and where they are not (a distributed flood on the match-log receiver), and staged proposals (a limit inside the function, the web ACL as data, a trip test, SECURITY.md). Decisions taken 2026-11-21; P-1 and P-2 built, P-5's settings found on; P-4 (SECURITY.md, security.txt) built on a branch, D-7 to D-9 decided 2026-11-26, waiting for the security@ alias and the push; P-3 is the owner's to run.
- `017-art-mode/`: built and live (2026-11-14). The fullscreen art mode of ADR 001 («Contemplar»), desktop only.
- `018-idle-scene-and-caching/`: built and live (2026-11-17). The scene draws at 30 frames a second after five seconds without input, the pedestal ticks merged by sector (224 draw calls to 36), and `Cache-Control` by path at the edge (load audit of 2026-11-14, C-2, C-5, M-3).
- `019-performance-gate/`: built (2026-12-12), after two audits, a confirmation pass and the owner's D-1 to D-7. `npm run check:perf`, on demand on the owner's machine: a ratchet per metric on the check's own build of the example (name readable, first 3D frame, total blocking time, main thread at rest and moving, frames and draw calls at rest), the canvas size as an invariant, and a guard for the CPU and the cards (M-4).
- `020-waf-sample-collector/`: built and deployed (2026-11-21). An hourly function copies the web ACL's request samples, without IP or headers, into a private bucket, so the local admin shows page views by country and the probes the web ACL saw (paths, rules, countries); no change to the public site.
- `021-gate-coverage/`: accepted and built (2026-11-21). The large-change gate also covers the gates' tests and data, their libraries, the edge and Lambda functions, the stack's entry point and context, the expected web ACL, the visit log's fields, the audit scripts and `server/appEnv.ts` (dt-42).
- `022-methodology-page/`: accepted, built and live (2026-11-24); the link from the AGENTIC call to action remains. Two static pages, `/methodology` and `/es/metodologia`, rendered at build time from Markdown in the repository: the loop with its evidence, the proportional gates, where a person decides, what went wrong and what the method does not prove, with counts read from the repository (D-8, taken by the owner on 2026-11-21). The text is `docs/methodology/`.
- `023-visual-direction/`: accepted (2026-11-29), built and live (deployed 2026-12-12, `check:live` 15 of 15). The authored look the owner chose in the style lab (dt-51): the "violeta propio" palette, Instrument Sans with Newsreader for the titles, open panels with rows and hairlines, fine icons without tiles, sentence case, the type scale and contrast an external design audit approved, and spacing that holds on short screens. It raises the first-view budget for the fonts and lets a face have no eyebrow.
- `026-match-log-brake/`: deployed (2026-12-12). The match-log receiver's per-IP brake counted every send of a match as a log and cut the end of long matches (dt-66); recommended after its first audit: count matches, not sends, and refuse a version that adds nothing, with the flood bounds of spec 016 unchanged. Accepted with (b) on 2026-12-12; built and deployed the same day, the trip test passed; a week of logs is due on 2026-12-19.

- `025-rich-detail-dialogs/`: draft (2026-12-05), revised after audit 1 (`audit-1.md`) and audit 2 (`audit-2.md`, 2026-12-12, aXet with two providers); accepted on 2026-12-12 with every recommendation (D-10 (a): the blocks in their own document). The implementation is in the deployed application. Each face can add figures, bars, a line, a timeline, steps, cases, images and text to its dialog. The admin checks evidence images before publication. The site loads blocks on demand, offers a table for each chart and adds an index for three or more blocks. The build includes the text of the blocks in the profile pages and `llms.txt`.

- [027 — Contact](027-contact-form/spec.md) covers optional delivery and abuse controls.
- [028 — Codex review](028-codex-review/spec.md) binds an independent review to the code diff.
- [029 — Task lifecycle](029-panel-lifecycle/spec.md) covers recording, reconciliation and closure.
- [032 — Local admin sessions](032-local-session/spec.md) renews sessions after password and MFA verification.
- [033 — Font delivery](033-font-delivery/spec.md) loads the reading italic only when needed.
- [034 — Deployment boundary](034-deploy-boundary/spec.md) protects independently hosted pages.
- [035 — Release checks](035-release-checks/spec.md) covers font budgets and browser checks.

Specs are lightweight markdown (problem, outcome, non-goals, acceptance, validation). GitHub Spec Kit was tried in June 2026 and not adopted.
