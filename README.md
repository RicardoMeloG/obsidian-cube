# Obsidian Cube

Ricardo Melo’s bilingual 3D portfolio. Each face of the cube opens a different part of the portfolio. The same content is reachable through direct links and keyboard navigation.

[Explore in English](https://ricardomelog.com/) · [Ver en español](https://ricardomelog.com/es) · [Read the engineering method](https://ricardomelog.com/methodology) · [Inspect the live checks](docs/live-use-cases.md)

## Concept

A single-screen experience built around a persistent obsidian cube.

- The cube stays at screen center; it is not a portal that disappears on selection.
- Selecting a face changes the composition around the cube in place — each face has its own shape (a showcase, a catalog with screenshots, a case with its status map, a register of controls, a reading, the contact channels), chosen and filled from the admin; the cube turns between faces but never goes away. On phones the cube is the hero and the composition follows below it.
- All content per face fits a single desktop viewport without scrolling; the layout treats each face as a poster, not a page.
- Each face opens its long form in a detail dialog.
- Bilingual (English / Spanish), driven by structured JSON content with Zod validation.
- An art mode for visitors (spec 017): a double click, or «Contemplate», shows the face's world alone, full screen, with its own name; the arrows or the top menu move through the six worlds, and leaving lands on the face of the last one seen.

## Stack

- React + TypeScript + Vite
- Three.js / @react-three/fiber / drei
- Tailwind v4 (tokens and layout-mode variants in `src/styles/tokens.css`, primitives in `src/ui/`)
- Zod for content schema validation (schemas shared with the admin)
- Web Audio API (gesture-driven, no auto-play)
- NestJS admin API + vanilla admin page (`server/`), Postgres for drafts, versions and admin users
- AWS CDK (`infra/`): private S3 behind CloudFront with OAC, CloudFront Functions for clean paths and security headers, a match log receiver (Lambda) for Iron Bastion, and a cost kill switch
- GitHub Actions runs CI on changes. Publishing requires a separate manual workflow, approval of the production environment and an AWS role assumed through OIDC.

## Architecture

Four parts, one repository (`docs/architecture.md` has the module map, the flows and every rule with its gate):

- **The site** (`src/`): React and React Three Fiber, organised by feature (`app`, `features/{experience,scene,faces,navigation,content,audio,dev}`, `ui`, `styles`, `lib`). The 3D scene and the DOM interface never import each other; they meet in one experience store, a pure reducer with typed events. Styling is Tailwind v4 over the tokens and layout-mode variants of `src/styles/tokens.css`; without WebGL the page shows a poster and keeps working.
- **The content kernel** (`src/kernel/`): the Zod contract for the content, the publish rules (layout budgets, safe links, one artifact per face) and the static SEO. No DOM and no React, so the site, the Vite build and the admin share it.
- **The local admin** (`server/`): NestJS on 127.0.0.1, MFA, writes the same content files; it imports only the kernel. The admin stays local while one editor maintains the site. ADR 004 describes an option for remote editing if that need arises.
- **The infrastructure** (`infra/`): AWS CDK, private S3 behind CloudFront with the security headers of `infra/security-headers.json`, real 404s, and the CloudFront flat-rate Free plan with its web ACL (a per-IP rate limit and AWS managed rules that block). Spend has layered ceilings: budgets, anomaly alerts and a kill switch that disables the distribution at 20 USD a month (spec 014). For now I deploy from my machine with AWS SSO and MFA, because the private content lives there (spec 010, D-6); the GitHub Actions workflow over OIDC is written but its role is not created yet.

Module boundaries are lint rules, and each rule is proved by a test that feeds it a violating file (`scripts/checks/boundaries.test.ts`).

## How It Is Built

I design the architecture, the rules and the gates; AI agents implement inside them, and nothing reaches `main` without passing them. The repository shows that loop, not only its output.

- **Decisions before code.** Each change of direction is an ADR (`docs/decisions/`) and each body of work a spec (`specs/`) with its acceptance criteria. `AGENTS.md` is the contract every agent, human or AI, reads first.
- **Rules are gates, not advice.** A rule counts as in force only when a check fails without it: lint boundaries, type-checked tests, a first-view size ratchet, a privacy scan (files and, before publishing, the whole history), colour and type tokens, a layout check that measures every face on a viewport matrix with real and worst-case content, accessibility and contrast, and the content security policy. Every new gate is proved by breaking it once on purpose.
- **Independent audits.** Stages close only after an audit by a reviewer with no context from the work (`specs/010-architecture/audit-1.md`, `audit-2.md`); every finding is fixed or recorded as a decision.
- **Review before pushing.** The pre-push hook checks privacy and requires an audit of the exact code diff. [Spec 028](specs/028-codex-review/spec.md) documents the Codex review path. Changes to a gate or the working agreement also need a spec or ADR.
- **Stages in order** (ADR 007, ADR 008): normalize the code, compositions, content, security, release.
- **The published site is tested too.** `npm run check:live` walks fifteen visitor use cases against the live site and fails on any console error or warning (`docs/live-use-cases.md`).

## Getting Started

Use Node.js 24 to match CI. Run the public site with the committed example content.

```bash
npm ci
npm run dev
```

Admin (optional, local only):

```bash
cp .env.example .env        # set ADMIN_USERNAME and ADMIN_PASSWORD (see session notes below)
docker compose up -d        # Postgres on 5433
npm run server              # http://127.0.0.1:5182 — first login enrolls TOTP MFA
```

A blank `SESSION_SECRET` or a published example value generates a fresh signing key on startup. Explicit private keys are preserved. The admin issues a new session after each successful password and second factor check. Restarting the local server clears its in-memory sessions.

Without Postgres the admin still starts in file-only mode (publish works, drafts and versions are disabled).

Checks before committing (the same gates run in CI; see `docs/architecture.md`):

```bash
npx playwright install chromium   # once, for check:layout
npm run build
npm run lint
npm run typecheck:server
npm test
npm run check:budget     # first-view size, a ratchet
npm run check:privacy    # no personal data in publishable files
npm run check:docs       # no undated measurements in living docs
npm run check:tokens     # colours and type only from the tokens
npm run check:layout     # layout, accessibility, contrast and CSP on a viewport matrix (Playwright)
npm run check:layout -- --worlds   # also name and role over every world (software WebGL; on demand in CI)
npm run check:live       # use cases against the published site (or --url=http://127.0.0.1:5181)
npm run audit:change     # Codex review scope only (exit 2). See specs/028-codex-review/spec.md
npm run audit:change -- --review=private/review.json  # record the completed review
```

Private values for the privacy check go in `.privacy-denylist` (gitignored, one per line) and, in CI, in the `PRIVACY_DENYLIST` secret; CI fails when the secret is missing, except on a fork's pull request or a Dependabot run, which only warn.

AWS: see `docs/deploy-aws.md`. Nothing is provisioned by default; `cd infra && npm ci && npm run synth` installs the locked dependencies and validates the stack; subsequent synths are offline. See `docs/dependency-security.md`.

## Content

Public examples (committed):

- `public/content/site.example.en.json`
- `public/content/site.example.es.json`

Personal deploy content (gitignored):

- `public/content/site.en.json`
- `public/content/site.es.json`
- `public/content/visual.json` (world and accent per face; example committed as `visual.example.json`)

Backup: `npm run backup:content` exports what exists only on the author's machine (the private documents and images, the admin's drafts and versions, the local notes in `private/`) to a separate private repository set by `CONTENT_BACKUP_DIR`, commits and pushes. It never copies `.env` or the admin users table, and refuses to commit anything that looks like a secret.

Loading order: the private file if present, otherwise the example, which is bundled as the defaults (`src/kernel/siteContent.ts`); a face that leaves a field empty takes it from the example in the same language. The admin edits and publishes these same files.

Addresses and language: one page per language and face, English at the root (`/`, `/security`) and Spanish under `/es` (`/es`, `/es/seguridad`), each built as its own static HTML with its title and share preview (`src/kernel/sitePaths.ts`). The bare `/` opens in the visitor's last choice, otherwise in `navigator.language`.

## Visual Direction

Obsidian Interface System: dark, premium, technical, sober. Violet volumetric ambient is the signature; obsidian black is the surface. No `Bloom` in production, no auto-playing audio, no generic SaaS gradients. See `docs/visual-direction.md` for tokens, materials, motion, and layout rules.

## Release and verification

The figures below describe the published release. Subsequent changes to the [methodology checks](https://github.com/RicardoMeloG/obsidian-cube/pull/10) and [local admin sessions](https://github.com/RicardoMeloG/obsidian-cube/pull/11) passed CI without redeploying the site.

The [2026-12-25 release](https://github.com/RicardoMeloG/obsidian-cube/pull/9) stabilizes the first visit and mobile face changes. The renderer submits shader batches before the first frame and stops polling disposed materials. The cube keeps its original textures, resolution policy and animation timing.

| Check | Result on 2026-12-25 | Scope |
| --- | --- | --- |
| Unit and integration tests | 768 passed | 86 test files |
| Performance | 33 of 33 passed | Five rounds on the reference machine, using example content |
| [Live journeys](docs/live-use-cases.md) | 15 of 15 passed | English and Spanish, including mobile and a console check on every face |

The English desktop introduction varied by 94 ms across the five runs, down from 920 ms in the previous series. These are lab measurements. The live journeys are read-only and do not send contact messages.

Contact uses server-side Turnstile validation and Amazon SES. Direct links remain available when the receiver is disabled. The [roadmap](docs/roadmap.md) separates maintenance from optional work.

## Orientation for Contributors

Read in this order:

1. `AGENTS.md` — single source of truth (identity, audience, rules, contract, current direction).
2. `docs/architecture.md` — module map, flows, and which rules are in force with their gates; read before changing code.
3. `docs/visual-direction.md` — design system, loaded for visual work.
4. `docs/roadmap.md`, `docs/decisions/`, `docs/deploy-aws.md`, `specs/` — loaded on demand.

## License

MIT

Content checks: CI uses neutral fixtures. Reviewing the private database drafts requires a separate private build with recorded provenance; see `docs/content-validation.md`. A green CI does not accept the personal content.
