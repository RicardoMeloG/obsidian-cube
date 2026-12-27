# Agent Orientation

This is the **single source of truth** for the obsidian-cube project. Read this before making any product, content, UI, or architecture change. Other docs are referenced from here only when relevant.

The project is Ricardo Melo's portfolio, live at https://ricardomelog.com since 2026-11-12. The code is public; the personal content never enters the repository. Local direction notes, when present, live in `private/` (gitignored): read them before product or content work.

## Direction (ADR 002, 2026-10-09)

A review on 2026-10-09 found the engineering well ahead of the product: the site was not yet published and no face linked to a real artifact, so the priority moved from the container to the content. Full reasoning in `docs/decisions/002-evidence-before-spectacle.md`.

- **Evidence before spectacle.** The cube is the invitation, not the proof. What makes the owner stand out is inspectable work: every face must link to at least one concrete artifact (repo, demo, write-up) with one line of result.
- **Stages, in order, then the pending-work panel.** The path to the first public release was normalization, then compositions (`docs/decisions/008-compositions-before-content.md`), then content, then security, then release, each stage started only when the previous one met its exit criteria (`docs/decisions/007-staged-path-to-publishing.md`). The site is live since 2026-11-12. Since then work follows the pending-work panel's priorities and its stage labels; a feature, infrastructure or a new world starts with its spec, and the owner decides before it is built.
- **The site is its own case study.** The methodology deep-dive explains how this site was built with agents: decisions, gates, what went wrong. It is the one page that aligns the cube with the positioning.
- **Name first, message largest.** The owner's name and role are the first text a visitor reads: top-left, the page's `h1`, never covered, AA contrast. The face title stays the largest text, because two headlines of equal weight compete; the name wins by position and contrast, not size.
- **Backgrounds must be perceivable.** A world that cannot be seen in a static frame behind the cube is not doing its retention job.

**Two layers (2026-10-10).** The code is public; the owner's personal content never enters the repository. Today it reaches the site from the owner's local admin, copied by hand to the bucket's `content/`, and the code deploy reads it from the live site (spec 010, D-6); later the admin moves to AWS behind Cognito (`docs/decisions/004-cognito-admin-on-aws.md`).

Stages (ADR 007, ADR 008) covered normalization, compositions, content, security and the first release on 2026-11-12. The methodology pages, performance checks, contact form and rich detail dialogs are implemented. CV requests use the existing contact channels. The admin remains local. See `docs/roadmap.md` for maintenance and optional work.

## Identity

- Public display name: Ricardo Melo
- SEO/legal full name: Ricardo Hernan Melo Gallardo
- Technical handle: RicardoMeloG
- Primary positioning: Agentic Product Engineer
- Secondary positioning: Senior Software Engineer, AI-assisted product builder, open-source tool builder

## Audience

Machines that read raw HTML are the largest audience; most AI crawlers do not execute JavaScript.

1. **Recruiters / hiring managers**: must understand in under 30 seconds what Ricardo is becoming professionally, why his senior systems background matters, what he can build with agentic workflows, and how to contact him.
2. **AI / recruiter systems**: indexable, semantic HTML with clear keywords (Agentic Product Engineer, AI-assisted development, React, TypeScript, Python, PostgreSQL, AWS, Security, Legacy modernization, Open source, Production systems).
3. **Developers and technical hiring managers**: inspect the repo and find clear architecture, reproducible setup, design rules, and a professional commit/spec history. The repository is evidence, not an appendix (ADR 007).

## Narrative

Short form:

> Agentic Product Engineer building AI-assisted products from real-world systems experience.

Long form:

> Ricardo Melo is a senior software engineer transitioning into Agentic Product Engineering, focused on AI-assisted product development, production systems, security, AWS, open-source tools, and independent research on thought, truth, and representation.

## Experience Architecture

The site is a **single-screen experience** built around a persistent obsidian cube.

- The cube stays visible at the center of the screen at all times on desktop. It is **not** a one-shot portal.
- Selecting a face does **not** navigate to a separate page or full-screen overlay. Instead, the composition around the cube updates in place to reveal that face's minimal content. The address bar follows in place (`/security`, `/es/seguridad`), so a copied link opens on that face; the page never reloads.
- Desktop layout: cube center, the face's composition around it (one template per face, chosen and filled from the admin; spec 011, E-1), face navigation on the bottom dock.
- Content per face is intentionally minimal: it must fit a single viewport without scroll on a standard 1440-1920px desktop. **No long-form essays inside the cube experience.**
- Responsive: on stacked screens the cube is the hero on top, the face's composition follows in reading order in one column, and the dock stays fixed at the bottom.
- Long-form deep-dive pages (methodology, project archive, research index) live on separate routes reached from the composition's CTAs and may scroll. They are not part of the single-screen experience.

For materials, color, motion, layout details, and tokens, see `docs/visual-direction.md` — the only other always-loaded document.

## Visual Strategy

Each cube face is paired with its own custom vector background that functions as a **standalone art piece**, not as thematic decoration. The user-facing funnel is explicit:

- **Background = retention** (the free sample that stops the indifferent visitor from bouncing).
- **Cube = invitation** (the anchor that offers a way into the content).
- **Composition = conversion** (the reward for the truly interested; the side panels of ADR 001).

Supporting rules:

- Each background must occupy a **distinct physical register** (motion type, density, depth axis), not just a distinct geometry — to avoid spectacle fatigue across the six faces.
- **Cube as Polaris:** any rotating element in a background must center its rotation on the cube. The cube is the still point of the rotating universe.
- **Fullscreen art mode** (spec 017, desktop): double-click on the background hides cube + panels + chrome, leaving only the visitor's name strap and the background. Lets visitors appreciate the piece without losing authorship.

Full reasoning: `docs/decisions/001-spectacle-as-retention.md`.

## Cube Faces

The cube has six faces, each with a stable semantic identity:

1. **AGENTIC** — Agentic workflows, product building with AI agents, this site as process evidence.
2. **PRODUCTS** — Selected public products that support the current positioning (agentic tools, this site). Exclude old projects that do not.
3. **SYSTEMS** — Production systems, legacy modernization, databases, architecture, reliability.
4. **SECURITY** — Security mindset, MFA, rate limiting, ethical hacking readiness, secure production defaults.
5. **RESEARCH** — AI, philosophy of thought, truth, representation, papers, novels, independent research.
6. **CONTACT** — Email, GitHub, LinkedIn, collaboration signal.

All six faces share the same frame (double-diamond, inset bevel, corner brackets, label, three dots). Inside the frame each face carries its own accent color and inner glyph, assigned from `public/content/visual.json` (see `docs/decisions/003-per-face-accent-and-glyph.md`).

Every face must point at least one real, inspectable artifact through its CTAs, a link inside its composition or `detail.links`. CONTACT is a permanent face (owner, 2026-10-14; ADR 008): contact must be easy to reach for recruiters, and the CV is requested behind a captcha, never shown.

## Hard Rules

Product:

- Do **not** turn the site into a CV.
- Do **not** publish private/personal production content in the public repo.
- Do **not** expose private client details or sensitive history.
- Preserve the distinction between public example content and private personal content.
- Every visible page should be understandable by a recruiter in under 30 seconds and indexable by AI parsers.

Design:

- The cube is the persistent focal element: it stays at the centre and visible on every face; selecting a face updates the composition in place — the cube does not disappear.
- Each face's primary content must fit a single viewport on desktop without scroll, and collapse responsively on narrow viewports.
- All six cube faces share the same frame; accent color and inner glyph vary per face, nothing else.
- The owner's name and role are the first text read on every face (top-left, `h1`, not covered by any layer) and must meet AA contrast; the face title may be larger.
- Fixed chrome (the top bar with the name and the language, the dock) never overlaps content the visitor cannot scroll clear of.
- The dock names every face in full, at every width: no ellipsis, the longest `label` included (`check:layout --content=stress`). The top bar's controls share one height and one top edge (design review, 2026-10-21).
- Do **not** use `Bloom` in production — it caused visible flicker.
- Do **not** add auto-playing audio. Audio is gesture-driven and subtle.
- Avoid design drift: no generic SaaS gradients, no decorative cards, no landing-page templates, no bokeh backgrounds.
- Purple/violet volumetric ambient is the signature; obsidian black is the surface.
- Permanent motion is allowed only when it reinforces the obsidian identity (e.g. the violet wave-field background); never as random decoration.

## Engineering Contract

Stack (do not change without a spec justifying it):

- React + TypeScript + Vite (public site, `src/`)
- Three.js / @react-three/fiber for 3D
- Tailwind v4 with project tokens (see `docs/visual-direction.md`; styling rules in ADR 006)
- Zod for content schema validation — the same schemas are shared by the site and the admin
- Admin in production (ADR 004, after the release; not started): static page under `/admin/`, Amazon Cognito User Pool (TOTP MFA, managed login, code + PKCE), API Gateway HTTP API with a Cognito JWT authorizer, one Lambda, S3 for published content, drafts and versions. The admin uses no cloud database.
- The optional contact receiver (spec 027, pending activation) uses one DynamoDB table for expiring rate and replay counters only. Never store messages, names, raw tokens, IPs or email addresses in it. The sole external script exception is Turnstile in the Contact CAPTCHA frame after form validation. The cost and deployment approval rules below still apply.
- Admin locally until ADR 004 is complete: NestJS API plus a vanilla admin page (`server/`), Postgres via `docker-compose.yml`; `npm run server` on `127.0.0.1:5182`. Retired once the Lambda path covers every operation.
- AWS CDK (`infra/`): private S3 + CloudFront with OAC; the site deployed by GitHub Actions over OIDC after the owner approves the `production` environment (`docs/deploy-aws.md`)

Before reporting a change complete (definition of done; items marked with a phase start when that phase of `specs/010-architecture` lands):

1. `npm run build`, `npm run lint` (site and server), `npm run typecheck:server` and `npm test` pass.
2. `npm run check:budget`, `npm run check:privacy`, `npm run check:docs` and `npm run check:tokens` pass.
3. `npm run check:layout` passes: no layout or accessibility failure beyond the known ones in `scripts/checks/layout-known.json`. A fix removes its entry; a new entry needs a reason in the commit. Add `--worlds` when a world, the top bar or its veil changed, and `--full --worlds` before a stage's acceptance: CI runs both only on demand while the site is being built (2026-10-16). Next to it, on demand and on the owner's machine only, not an item of this list (spec 019, D-2 and D-4): `npm run check:perf` when a change touches the scene (`src/features/scene/`), the app shell (`src/app/`), the build (`vite.config.ts`, `package.json` dependencies) or what the first view loads, and `npm run check:perf -- --all --runs=5` before a stage's acceptance; a raised limit in `scripts/checks/perf.json` needs a spec that says why. `npm run check:admin` passes when the admin or a schema changed.
4. The pre-push hook is enabled: `npm install` sets it (`scripts/enable-hooks.mjs`); by hand, `git config core.hooksPath .githooks`. Before a push, stage files by name and read `git diff --cached --stat`, never `git add -A`.
5. Every slice, visual or not, closes with a visual walkthrough a person looks at (owner, 2026-10-15): `node scripts/walkthrough.mjs` photographs every face in every layout, both languages, at 1440×900, 1366×768 and 390×844 (screenshots in `walkthrough/`, gitignored); add `--admin` when the admin changed. Green gates do not prove the experience still holds; the walkthrough's findings are reported.
6. `docs/architecture.md` is updated in the same change when a boundary, flow or rule status changes.
7. Changes stay scoped to one product hito per commit.
8. A spec in progress is audited for drift at the checkpoints its slice table names, by agents without prior context (`node scripts/audit-drift.mjs`: two local models, each on its own), against `AGENTS.md`, its ADRs and the spec, and judged against the objective (Direction, Audience, MVP Definition: closer, neutral or postpones); every finding is verified, and the result is recorded next to the spec (`audit-N.md`) and resolved before the next slice.
9. A push that changes code carries an audit of its exact diff (`npm run audit:change`, spec 012); the pre-push hook refuses a push without that record. Verifying every finding is the author's duty, and each finding's outcome is written in the record.
10. **Track every task in the owner's workspace** (spec 029). Keep the private panel address only in the owner's notes. Public contributors need no access.
    - Record and update tasks through commands. Use a supported CLI or API for sync. If unavailable, use the private queue below and report the gap. Avoid browser entry.
    - At intake or discovery, reconcile queued changes and look up the reference or exact scope. Reuse the matching card or create one immediately, including same-session fixes and follow-up findings. Resolve ambiguous matches before changing them. The lead coordinates agents and merges duplicate reports with all evidence.
    - Mark started work in progress. Keep partial or blocked work open with the next step. Record unresolved findings as technical debt with evidence. Prioritize data loss, secrets and security, then visitor breakage, flaky checks and stale docs, then cosmetics.
    - When acceptance checks pass, record evidence privately by reference and mark done immediately. Deployment tasks require production verification. Preserve history. Before handoff or claiming sync, reload and verify each affected card and state, including older tasks resolved by this work.
    - If unavailable or a write fails, queue the reference, scope, desired state and evidence under `private/panel/`, report the sync gap and reconcile on reconnect. A local queue or backup cannot confirm a live update. Before **every** `npm run backup:content`, verify a fresh complete panel export under `private/panel/` (spec 012, D-5). Report incomplete backups explicitly.

Admin and backend rules:

- The custom login (bcrypt + TOTP in `server/auth/`) never leaves `127.0.0.1`. Authentication in production is Cognito's; do not add homegrown auth to the cloud path (ADR 004).
- In development an agent works on the local admin without the owner (owner, 2026-10-18): `ADMIN_AUTH=off` in `.env` skips the login for requests made on this machine to the admin's own address (`server/auth/devBypass.ts`); it needs `APP_ENV=development`, and with production the server refuses to start. The admin shows the bypass as its user name. Never widen it beyond loopback, and keep the admin out of other pages' frames (`server/noFraming.ts`, audit-4 F-1): a framed admin with the bypass on is signed in.
- The owner's personal data (email, admin user) is never written in code or committed; the Cognito user is created out of band.
- "Publish" must reach the deploy target: validate, write to the site bucket under `content/`, invalidate `/content/*`. The local NestJS publish writes to disk only and is not production.
- Code deploys never delete or overwrite private content: `deploy.yml` excludes `content/*` from the deleting sync and uploads hashed `assets/` without deleting old ones (spec 010, AD-11; gated by `scripts/checks/deployWorkflow.test.ts`).
- Admin backend logic lives in plain functions tested with Vitest against an S3 stub.

Infrastructure and cost rules (spec 014; checked by `scripts/checks/infraPlan.test.ts`):

- The distribution is on the CloudFront flat-rate **Free** plan, the account's cost cap. Never add what the plan refuses: custom response headers policies, real-time logs, standard logging (Pro and above), Lambda@Edge, legacy cache settings. The security headers come only from the viewer-response function built from `infra/security-headers.json` (`infra/edge/security-headers.cjs`).
- `infra/cdk.json` keeps `webAclArn`, the plan's web ACL: a deploy without it would remove the association, which the plan forbids. With a plan the price class is all edges.
- The web ACL is the plan's, managed in the console: the IP rate rule (300 requests in 5 minutes, block) and the three AWS managed rule groups blocking, with only `SizeRestrictions_BODY` in Count. Its expected rules are `infra/web-acl.expected.json`, compared with the live one by `npm run check:waf`; changes to it are written down in `docs/deploy-aws.md`.
- `ObsidianCubeCostGuard` disables the distribution when a 20 USD monthly budget is passed. Deploy it with `-c alertEmail=…`, never committing the address; turning the site on again is in `docs/deploy-aws.md`.
- Every Lambda has a reserved concurrency, except the cost guard, which must always find room (`infra/scripts/forbidden-resources.test.mjs`). On a public endpoint it is also the flood ceiling: the match log receiver is capped at 3 so a flood cannot starve the cost guard (account pool 1,000 since 2026-11-14; a pool of 10 would not allow it).
- Every deploy and every new AWS resource is weighed against the ceiling of about 20 USD a month for the whole account; anything billed outside the plan needs the owner's approval first. Budgets without actions are free.

## Architecture Rules

The overview, the module map and the status of every rule (in force, or the phase that brings it) are in `docs/architecture.md`; the reasoning is in ADR 005, ADR 006 and `specs/010-architecture/`. Read `docs/architecture.md` before changing code. In short:

- **Content kernel** (`src/kernel/`): schemas, catalog, defaults, example content, SEO renderer, layout budgets. Pure TypeScript, no DOM, depends on `zod` only. The admin server imports the kernel and nothing else from `src/`.
- **Scene and DOM are separate.** Scene code (R3F, three) and DOM features never import each other; they meet in the experience store (`src/features/experience`): typed events, a pure reducer, `useExperience(selector)`. Module boundaries are lint rules; imports across modules use `@/`.
- **Styling.** Tailwind utilities with the tokens and layout-mode variants of `src/styles/tokens.css`; reusable pieces in `src/ui/`. Hand-written CSS only for what utilities express poorly (scrims, choreography, layered gradients), next to its component, in the `components` layer, commented with why; the one exception outside a layer is the intro choreography (`src/app/intro.css`), which must win over the elements' own transitions. No colour literal outside the tokens (`check:tokens`); its exemptions, each with its reason, are listed in `scripts/check-tokens.mjs` (the tokens file, scene code, development tooling, the default face accents, the theme-color meta tag and the plain no-script page).
- **Layout modes** come from one source, `src/styles/layoutModes.ts`: three modes, `stacked`, `desktop`, `desktop-short` (height ≤ 900px, compact rhythm), and six width refinements inside them (`stacked-wide`, `tight`, `narrow`, `phone`, `phone-small`, `tiny`; see `docs/architecture.md`). No numeric breakpoints or loose width variants in components; Tailwind's own breakpoints are removed, and a test keeps CSS and JavaScript equal.
- **Content budgets** (`src/kernel/layoutBudgets.json`, visible characters and item counts) and link rules are publish rules: in production the admin refuses content that would not fit or links nowhere; while the project is in development (`APP_ENV` in `.env`, read by `server/appEnv.ts`; development until the owner says it goes to production) they are warnings and the publish goes through. The content's shape blocks in both phases; the site renders with the tolerant schema. Change a budget only with a layout check run that proves the stress content still fits.
- **Security headers** come from `infra/security-headers.json`: CloudFront serves them (the content security policy enforced since the first deploy, 2026-11-12; spec 016) and `vite preview` enforces them, so the layout check fails on any violation. No inline script or style in `index.html` (a test): the policy has no hashes.
- **No blank page.** Without WebGL the scene is replaced by a still image (`hasWebGL`); a scene or world error is contained by `src/lib/ErrorBoundary`. The name, the composition and the dock are DOM and always stay.
- **Methodology page.** Its text is `docs/methodology/methodology.{en,es}.md`, in a fixed Markdown subset that fails the build outside it; both languages cite the same links, and the counts are placeholders the build fills, never typed (spec 022).
- **Interface copy** (labels, hints, `aria-label`s) comes from `src/features/content/copy.ts`; interface code never compares locales.
- **Size.** DOM-layer TypeScript and JavaScript files have at most 250 lines (a test); a component that grows past it is doing more than one thing. Stylesheets and the admin's single HTML page are not measured.
- **Unchecked rules** (review only) say so where they are written.

## Content Strategy

The site is bilingual: English (primary), Spanish (secondary).

Language behavior and addresses (ADR 009):

- Every language and face has a clean address of its own, served as its own static HTML page: English at the root (`/` for the cube, `/security` for a face), Spanish under `/es` (`/es`, `/es/seguridad`). The slugs live in `src/kernel/sitePaths.ts` and never follow the content's labels: shared links point at them.
- The bare `/` opens in the language the visitor last chose (remembered in the browser), otherwise in `navigator.language` (Spanish if it starts with `es`, English otherwise); the address then names the language shown.
- The address bar never shows a query (owner, 2026-10-20). Query parameters are for review and development only: the review's (`?intro=`, `?nudge=`) are read on arrival and then removed from the bar, as is any other; the development tools' (`?bg=`, `?tune=`, `?fx=`, `?introAt=`, `?cube=solo`) exist and stay only in development.

Content files (paths):

- Public examples (committed): `public/content/site.example.en.json`, `public/content/site.example.es.json`
- Private deploy (gitignored): `public/content/site.en.json`, `public/content/site.es.json`
- Visual layer, world and accent per face: `public/content/visual.example.json` (committed) / `public/content/visual.json` (gitignored)
- Profile for machines, one per language (`llms.txt` and the profile pages, built from it; ADR 009): `public/content/profile.example.{en,es}.json` (committed) / `public/content/profile.{en,es}.json` (gitignored). It may say more than the faces, never anything else.

Loading order: the private document if present and valid, otherwise the example, which is bundled as the defaults; a field a published face leaves empty comes from the example in the same language. Validate shape (Zod) before rendering. Prose fields accept inline HTML only, sanitized at render time by `sanitizeRichText` (no block tags, no Markdown).

Face content shape (primary scene, must stay minimal):

- `title` (2-4 strong words), `eyebrow`, `summary` (one thesis line), `tagline` (the line under the face name in the dock)
- `composition`: one of the templates of `src/kernel/compositions.ts` (spec 011) with its slots filled; every slot has a measured budget in `layoutBudgets.json`, enforced when publishing
- `ctaPrimary` + `ctaSecondary` — at least one of them, a link inside the composition, or one `detail.links` entry, must carry a real `https:` `href` to an artifact; a `mailto:` is a channel, not an artifact (audit-3 F-3). The one line of result the artifact deserves is unchecked: no field carries it yet
- The top bar's `identity.displayName`, `role` and `keywords` have budgets too (`layoutBudgets.json`: `name`, `role`, `keywords`), enforced when publishing like the face fields (audit-3 F-4)
- `label` (the face name on the cube and the dock): 13 characters at most — "INVESTIGACIÓN" is the ceiling
- Images are uploaded through the admin (WebP, stored by hash); example images are refused in owner content
- Copy must name concrete things (a tool, a system, a result). Generic consultancy phrasing ("real impact", "practical vision") is a defect, not content.

Extended content (`detail.title`, `detail.summary`, `detail.points`, `detail.links`) is for the dialog a call to action opens. Full essays and project archives belong on future deep-dive routes.

Privacy:

- Do **not** publish: full CV, private phone numbers, sensitive client details, internal project names not already public, unreleased manuscripts.
- Do publish: public name, professional positioning, GitHub handle, LinkedIn URL, professional email, selected public projects, short research framing.

## Open Source

- Public repo must be reusable. Provide working example content.
- `public/content/site.{en,es}.json` are gitignored. Only the `.example.*` files are committed.
- README must explain setup, content strategy, and project intent.
- Use specs (see `specs/`) for large changes.

## Working Method

Process is proportional to what a change touches, and the paths it changes decide the level, not whoever pushes (spec 012; the lists in `scripts/lib/push-gate.mjs`):

- **Adjustment** (documentation, specs, examples, assets): the definition of done.
- **Change** (code: `src/`, `server/`, `scripts/`, `infra/`, hooks, workflows, `package.json`, root configuration): also an audit of the exact code diff before the push, by Codex (spec 028, `npm run audit:change` prints scope and exits 2, import the reviewed record with `npm run audit:change -- --review=private/review.json`), by the two local models (`npm run audit:change -- --via=local`) or by aXet with models of two providers (`npm run audit:change -- --via=axet`, spec 012 D-6); every finding is verified and fixed, or answered in the commit.
- **Large change** (the contract or a gate: the kernel, the admin's auth and `server/appEnv.ts`, the infrastructure stack, its entry point, context, tests, edge and Lambda functions, the expected web ACL and the visit log's fields, the security headers, the hooks, checks and audits with their tests, data and libraries (`scripts/checks/`, `scripts/lib/`, `scripts/audit-*.mjs`), the CI workflows, the lint rules, this file, the ADRs; spec 021): a spec (`specs/NNN-*/`) or an ADR first → independent audit by agents without prior context, recorded next to the spec → revision → build → gates → visual verification → Conventional Commit whose message names the spec or ADR.

**One large GPU job at a time (owner, 2026-11-14).** Before loading a local model, or starting anything else that holds the video card, measure it (`nvidia-smi`): a 27B model needs about 17 GB, and loading one beside another job spilled into system memory and froze the machine. `npm run audit:change -- --via=local` measures it itself (`scripts/lib/gpu-guard.mjs`) and stops, naming who holds the card, when the model does not fit; then wait for that job to end, never stop a job another session started. One model loaded at a time, unloaded after (`keep_alive: 0`), and Ollama stopped when the audit is done.

The pre-push hook enforces all three (`scripts/check-push.mjs`): it also refuses any file that matches an ignore rule, is named like a key or environment file, or adds a secret value. The audit runs on the author's machine, so CI does not repeat it; `git push --no-verify` is for the owner only, with the reason in the next commit. The method is part of what the site presents as its own case study; `specs/010-architecture/audit-1.md` is the first record.

## Commits

- Commit only coherent milestones.
- Commit messages describe the product milestone, not the file diff.
- Do not mix unrelated refactors with feature changes.
- Messages follow Conventional Commits: `type(scope): summary`, lowercase after the colon except proper names (AWS, Cognito), no trailing period.
- Language: English, like the code and the docs. Example: `feat(cube): first-visit intro and rotate invitation`.
  - Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `ci`, `perf`.
  - Scopes are optional; reuse the existing ones: `cube`, `admin`, `content`, `infra`, `a11y`, `mobile`.
  - A breaking change to the content schema or a public contract adds `!` after the type and a `BREAKING CHANGE:` footer.

## MVP Definition

Phase 1 (status on 2026-11-12):

- [x] The cube is the persistent focal element of the home experience.
- [x] Each face reveals minimal content in the composition around the cube in a single viewport (no overlay routing, no scroll on desktop).
- [x] The same composition adapts gracefully to narrow viewports — verified at 390px: cube hero, the composition in one column, the dock fixed at the viewport bottom with the content padded above it (spec 011, S4).
- [x] Content is loaded from the structured bilingual content system.
- [x] Public repo contains example content only; private content is supplied at deploy.
- [ ] At least one deep-dive page exists (methodology) reached from a composition CTA. Built (spec 022, 2026-11-24); done once it is live and the AGENTIC call to action points to it.
- [x] Static SEO in every page, one per language and face (`<title>`, description, share preview, JSON-LD, plain-text fallback for non-JS crawlers) — rendered at build time from the site content by `src/kernel/seo/renderSeo.ts`; `llms.txt` and the plain profile pages beside it (ADR 009). `ci.yml` has no private content and builds the example identity; the deploy workflow first fetches the owner's published documents from the live site (`/content/`), so a deploy carries the real identity.
- [x] README explains the agentic process and architecture (site, kernel, local admin, infra; decisions, gates, independent audits, stages).
- [x] Real identity live at a public URL (https://ricardomelog.com, 2026-11-12).
- [ ] At least one real artifact per face.
- [x] The CI gates pass (build, lint, types, tests, budget, privacy, docs, layout).

## Other References (load on demand)

- `docs/visual-direction.md` — design system (materials, color, motion, layout, tokens)
- `.claude/skills/obsidian-cube-designer/` — Claude's design skill: it applies `docs/visual-direction.md` to visual changes, and the document stays the source for every agent
- `docs/roadmap.md` — phase status, known gaps, priority order
- `docs/architecture.md` — code architecture overview, module map, flows and the status of every rule
- `docs/decisions/` — architectural decision records (001 spectacle as retention, 002 evidence before spectacle, 003 per-face accent and glyph, 004 Cognito-authenticated admin on AWS, 005 content kernel inside the site, 006 frontend architecture, 007 staged path to publishing, 008 compositions before content, 009 a layer for machines and clean addresses)
- `docs/deploy-aws.md` — static hosting IaC and CI/CD, one-time AWS setup
- `docs/assets.md` — source and licence of every public asset
- `docs/live-use-cases.md` — the visitor use cases checked against the published site (`npm run check:live`)
- `specs/NNN-*/` — feature specs (lightweight markdown)
