# Architecture

The living overview of how the code is organised and which rules are in force. Update it in the same change that moves a boundary. Reasoning lives in the ADRs (`docs/decisions/`) and in `specs/010-architecture/`; this page only states what is true now and what is next.

**Status (2026-11-21):** live since the first release on 2026-11-12 (https://ricardomelog.com). The stages of ADR 007 and ADR 008 are behind it: normalization (spec 010, closed 2026-10-13), compositions (spec 011, merged 2026-10-18), content and release; of the security stage only the contact form and the CV request remain, behind a captcha. Since 2026-11-21 code deploys run from GitHub after the owner's approval (`docs/deploy-aws.md`).

## System

```mermaid
flowchart LR
  V[Visitors: people, crawlers, link previews] -->|HTTPS| CF[CloudFront + web ACL]
  CF --> S3S[(S3 site: built code)]
  CF --> S3C[(S3 content/: published JSON)]
  G[Iron Bastion game] -->|/api/iron-bastion/*| CF
  CF -->|OAC| RX[Lambda: match-log receiver] --> S3M[(S3 match logs)]
  O[Owner] --> ADM[Local admin, 127.0.0.1]
  ADM -->|publish by hand: copy, invalidate| S3C
  GH[GitHub Actions: gates on every push] -->|deploy after the owner approves, OIDC role, never content/| S3S
```

What exists in AWS (`infra/`): the distribution with its web ACL and functions, the site bucket, the match-log receiver (spec 015), the cost guard (spec 014) and the deploy role. The admin runs locally (`server/`, NestJS) and publishes to disk; its documents reach `content/` by hand (`docs/deploy-aws.md`). The Cognito admin of ADR 004 replaces that path later.

Two layers: the repository holds code and example content; the owner's content is private, gitignored locally (`public/content/site.{en,es}.json`, `visual.json`) and reaches the site only through the admin.

## Repository

| Path | What | Notes |
|---|---|---|
| `src/` | Public site: React 19, TypeScript, Vite, React Three Fiber, Tailwind v4 | One package with the admin server; `@/` is `src/` |
| `src/kernel/` | Content kernel: render schemas, the composition templates and the icon catalog (`compositions.ts`, `icons.ts`), publish rules and layout budgets (`publishRules.ts`, `layoutBudgets.json`, per template since spec 011), face and world catalogs, the site's addresses (`sitePaths.ts`), defaults (the bundled example), the profile for machines (`profileContent.ts`), SEO, machine-layer and methodology renderers (`seo/`) | ADR 005 |
| `server/` | Local NestJS admin, `127.0.0.1:5182` (`ADMIN_PORT` moves it, spec 013): the page (`admin/index.html`) with the form generated from the kernel's schemas (`admin/form.js`), content, media, auth and the visits view (`visits/`, `admin/visits.js`, spec 013) | Retired by ADR 004 slice 6, except the page, which the Cognito admin reuses with another API; imports only `src/kernel`; linted, type-checked and tested |
| `infra/` | AWS CDK | Own `package.json`, lockfile and TypeScript version |
| `scripts/` | Gate scripts (`check-*.mjs`) and their data in `scripts/checks/` | Known layout failures, budget ratchet, deploy test |
| `docs/`, `specs/` | Direction, ADRs, specs | `AGENTS.md` is the constitution |

## Site modules

```
src/
  app/               composition: App (home or dev showcase), Experience (store + page), IdentityChrome
  features/
    experience/      the experience store: state, typed events, reducer (experienceStore.ts);
                     face transition, intro lifecycle, face in the URL, intro planning,
                     the cube nudge's clock (useCubeNudge)
    scene/           R3F: SceneLayer (canvas, still-image fallback, wiring to the store),
                     CubeScene, PremiumCube, environment, intro timeline, vector worlds
    stage/           the desktop layout (spec 011): StageView (top bar, content, dock), StageComposition
                     and one component per template in templates/, each with its stylesheet
    faces/           DetailDialog (a face's long form, opened from its calls to action)
    navigation/      RotateHint (the invitation to drag the cube in the hero), CubeNudge (the
                     bubble that invites the first click on the stage, once per visitor)
    content/         loaders, locale, sanitizer, RichText, interface copy dictionary
    audio/           the cube sounds, used by the scene; none before the visitor has acted on the
                     page (no autoplay): the drag and the turn, and the nudge's call
    dev/             world showcase and its shortcut (development only)
  ui/                Tailwind primitives: SegmentedControl, Eyebrow, GlyphTile, NumberBadge, PillButton, cx
  styles/            tokens.css (tokens, layout-mode variants), layoutModes.ts (their single source)
  lib/               React utilities any layer may use: ErrorBoundary, hasWebGL, useViewportSize
  kernel/            the content contract (ADR 005)
```

Hand-written CSS, each file commented with why: `src/app/shell.css` (the page's gradients and grid, the canvas box), `src/app/intro.css` (the intro choreography, deliberately unlayered), `src/app/artMode.css` (the art mode's veil and signature, spec 017), `DetailDialog.css` (layered gradients, decorations, choreography), `src/ui/ornaments.css`, and the stage's `stage.css` with one stylesheet per template (the stage is sized in em from a font size that follows the viewport, which utilities express poorly). `stage.css` loads before the templates' sheets, which refine it. The dev showcase's stylesheet travels only with its development chunk. There is no global stylesheet besides `src/index.css` (Tailwind, tokens, base layer).

**Layout modes.** Three modes decide the composition: `desktop` (the stage: it opens in cube mode, the cube, its world and the identity, until the visitor picks a face; then the face's composition around the cube, the dock at the bottom), `desktop-short` (the same on a short screen) and `stacked` (the hero: the cube on top, the composition in one column below it, the page scrolls). Six width refinements adjust inside them: `stacked-wide` (tablet landscape: the dock keeps one row; on other stacked screens it takes two rows of three, so every name fits), `tight` (≤ 1100px), `narrow` (≤ 720px), `phone` (≤ 680px: the top bar shows icons), `phone-small` (≤ 389px: a smaller dock label, so the longest fits) and `tiny` (≤ 340px). The stage uses `stacked`, `desktop`, `desktop-short`, `stacked-wide`, `phone` and `phone-small`; the others are kept from the migration and are candidates for removal when nothing uses them. All nine queries live in `src/styles/layoutModes.ts`; Tailwind's own breakpoints are removed, so there is no other way to write one.

**How the scene and the interface meet.** Neither imports the other. Both read the experience store and dispatch its events: the dock dispatches `faceRequested`; the scene turns the cube and dispatches `faceEntered` when it lands (without a scene the store changes the face at once); the composition follows `displayedFace` through the transition; the store's `layout` is `stage` on desktop (it starts in cube mode, `explore`, unless the address names a face or there is no WebGL; picking a face from the cube ends it, and the cube recedes while the visitor reads) and `hero` on stacked screens; the intro's landing, settling and skipping are events too, and so is the nudge (`nudgeShown`, `nudgeEnded`): the DOM draws the bubble, the scene plays its call. The reducer is pure and unit-tested (`experienceStore.test.ts`).

**The worlds' colour (spec 023, §3.7).** `vector-worlds/base/theme.ts` writes every colour role of the worlds once, in the approved violet, and builds a face's theme by turning each role's hue in OKLCH from AGENTIC's approved accent to the face accent's hue at the same OKLab lightness (chroma ×1 or ×0.5 by the tint; out of the sRGB gamut the chroma comes down at the same hue). AGENTIC's world, the shared background and CONTACT's sand signals do not turn. The resolved face and its accent reach the embedded world (`VectorWorldStage`) and the art-mode gallery (`ArtModeCanvas`); `worldThemeFor` keeps one theme object per accent and tint, and a React context (`worldTheme.ts`) scoped to the world's subtree hands it to the world's components, whose geometry builders and materials take the palette explicitly (no mutable global theme, no DOM reads). The tint is the owner's choice (spec 023, D-4); `?mundos=` overrides it for a preview. The existing shader-compile boundary reveals a world with its colour already applied. The cube's lights, halo and platform and the interface tokens stay independent.

**Dependency rules** (in force, `eslint.config.js`, tested by `scripts/checks/boundaries.test.ts`):

| Module | Must not import |
|---|---|
| `kernel` | anything but `zod`, its own files and the committed example content; no lazy loading |
| `lib`, `styles` | anything under `@/` |
| `ui` | features, app, three, R3F |
| `features/experience` | other features, ui, app, three, R3F |
| `features/scene` | faces, navigation, content, dev, ui, app |
| `features/faces`, `features/navigation`, `features/stage` | scene, audio, dev, app, three, R3F; the stage also writes no text in its markup (spec 011, AD-07) |
| `features/content` | other features, ui, app, three; no lazy loading |
| `features/audio` | anything under `@/` |
| `features/dev` | app; no lazy loading |
| `app` | — |

Imports across top-level modules use `@/`; a relative path that climbs into another module is an error. Interface code does not compare locales (strings come from `features/content/copy.ts`) and does not load code lazily (only the scene's worlds and the app's dev showcase do).

The runtime content contracts use `zod/mini`; the admin server uses Zod's full JSON Schema renderer over those same contracts. Form metadata is registered on cloned schemas, so reusable fields retain independent labels. The five generated JSON Schemas were unchanged by this switch (verified 2026-11-08).

## Flows

- **Addresses (owner, 2026-10-20; ADR 009).** One page per language and face, on clean paths: English at the root (`/`, `/security`), Spanish under `/es` (`/es`, `/es/seguridad`); the slugs and the path of every page are in `src/kernel/sitePaths.ts`. The browser reads the language and the face from the path (`features/content/loadContent.ts`, `features/experience/faceUrl.ts`); the bare `/` takes the visitor's last choice (`localStorage`), otherwise the browser's language. The address and the title follow what the visitor sees, written in place with `history.replaceState` once the content in that language is shown: the face once the visitor picks one (from the cube, the dock, or by leaving cube mode), the language always. The bar shows no query: the review's `?intro=` and `?nudge=` are read on arrival and leave it, as does any other; in development the tools that read theirs while the page runs keep them (`faceUrl.ts`). No router: every page is the same single-screen experience. `vite preview` serves `/es/seguridad` from `es/seguridad.html`; CloudFront does the same with its viewer-request function, `infra/edge/clean-paths.cjs`, which also sends `www` to the bare domain (ADR 009, dt-34).
- **Build-time SEO.** `vite.config.ts` (`seoPages`) renders every page of `sitePages()` from the built `index.html`: its `lang`, and the head tags, JSON-LD and plain-text body of `src/kernel/seo/renderSeo.ts` from `public/content/site.{en,es}.json`, or the committed example if absent (in `ci.yml`; the deploy workflow fetches the published ones from the live site first). A face's page is titled and described by its face; the cube's by the site. Each face heading in the plain body links its page, and every page links its other language (`hreflang` alternates and the canonical wait for `seo.siteUrl`). `ci.yml` has no private content, so its build carries the example identity.
- **The methodology page (spec 022).** `vite.config.ts` (`methodologyPage`) renders `docs/methodology/methodology.{en,es}.md` into the second HTML entry, `methodology.html`, as `/methodology` and `/es/metodologia`: `src/kernel/seo/renderMethodology.ts` writes the head and the body, `methodologyMarkdown.ts` the fixed Markdown subset, `methodologyFigure.ts` the loop as inline SVG. The counts of specs, audits and ADRs are read from the repository at each build. The entry brings `src/methodology/methodology.css` (the same tokens and font, hashed) and no script: the build fails if one appears. The dev server renders both addresses on each request. `scripts/checks/methodology.test.ts` checks that its repository links exist and that both languages cite the same evidence.
- **The layer for machines (ADR 009).** `vite.config.ts` (`machineLayer`) writes `llms.txt` (English) and the profile pages `profile.html` and `profile.es.html` into the build, and the dev server serves them, all rendered by `src/kernel/seo/renderMachine.ts` from each language's site document and its profile document (`public/content/profile.{en,es}.json`, edited in the admin as «Perfil para máquinas»; schema and rules in `src/kernel/profileContent.ts`). The profile goes with its site document: the example's only with the example, never under the owner's name; without one, the files carry the identity and the faces. The fuller JSON-LD (`ProfilePage`, `Person`, the works) lives in the profile pages; `index.html`'s plain body only links them. The site never loads the profile, so the first view does not carry it.
- **Content at runtime.** The site renders the bundled example first, fetches `content/site.{locale}.json` and `content/visual.json` (`src/features/content/loadContent.ts`), validates them with the kernel, and keeps the example when a document is absent, not JSON or invalid. Empty fields of a published face are filled from the example in the same language.
- **Edit (spec 011, S3).** The admin page asks `GET /api/schema/:doc` for the document's JSON Schema (`z.toJSONSchema` of the kernel schema, `server/content/docs.ts`) and generates its form from it: groups, lists with add, remove and reorder, selects, the template switch, rich text with its allowed tags, images. The JSON view stays as the advanced view. A field added to the kernel appears in the form with no admin change.
- **Images (spec 011, S3).** The page resizes and encodes to WebP in the browser (at most 1600×2000, and a 320×400 thumbnail); `POST /api/media` checks the header, size and dimensions (`server/media/`) and stores the image under its SHA-256 as `public/content/media/<hash>.webp`, the thumbnail as `<hash>-thumb.webp`, gitignored like the documents. The library is `GET /api/media`.
- **Publish (today).** The local admin validates the render schema, which always blocks, and the publish rules (`publishRuleIssues`: layout budgets, link rules, no example placeholders, no example images and no data labelled as illustrative), which block only with `APP_ENV=production`; while the project is in development (`APP_ENV` in `.env`, unset counts as development, owner 2026-10-18) they come back as warnings. The rules run once the shape passes: a document that breaks the shape shows only those errors, and the rules' come once it is fixed (audit-4 F-3). It writes `public/content/*.json` on disk. A face whose two languages use different templates is a warning, not an error. Not production. The site itself loads with the tolerant render schema, so content published under older rules keeps rendering.
- **Visits (spec 013).** The «Visitas» view asks `GET /api/visits?days=7|30|90`; `server/visits/` reads CloudFront access-log lines (JSON, seven fields, no IP) from the committed fixture (`VISITS_SOURCE` unset) or from the private logs bucket with the owner's SSO profile (`VISITS_SOURCE=s3`), keeps only counts in memory (human page views by country, day and page; crawlers and unknown paths apart) and caches them five minutes. The map's shapes are `server/admin/world.json` (Natural Earth, public domain, built by `scripts/build-world-map.mjs`), drawn as inline SVG: nothing loads from outside `127.0.0.1`. The logs bucket and delivery (`infra/lib/visit-logs.ts`) exist only with the CDK context `visitLogs` set to `true`, off until the owner approves it.
- **Publish (target, ADR 004).** Lambda validates with the kernel, writes to `content/` in the site bucket, renders SEO into every page, invalidates.
- **Deploy.** `deploy.yml` builds, uploads the hashed `assets/` without deleting old chunks, then syncs the rest with `--delete` excluding `content/*` and `assets/*` (AD-11). Paths: a viewer-request function serves each clean path from its page (`/es/seguridad` from `es/seguridad.html`, ADR 009), and since 2026-11-15 an unknown path gets `404.html` with status 404 while a 403 is passed through (AD-09).

## Rules and their gates

| Rule | Status | Gate |
|---|---|---|
| Personal data never in the repository | In force | `.gitignore`; `npm run check:privacy` in CI and pre-push (H-08a); `--history` (authors, messages and the content of every past version) before publishing a repository |
| A push carries no ignored file, key or environment file and no secret value; code arrives audited on its exact diff; a change to the contract or a gate names its spec or ADR | In force since 2026-11-13, local. The gate accepts the record of the models `AUDIT_MODELS` names, the two local models by default (`npm run audit:change` writes theirs); a record for another model, such as a Claude Sonnet audit, is written by hand in the same format | `scripts/check-push.mjs` in the pre-push hook, enabled by `npm install` (spec 012); the rules tested by `scripts/checks/pushGate.test.ts` |
| No known dependency advisories in either package | In force since 2026-11-08; transitive fixes and the verified CDK archive are documented in `docs/dependency-security.md` | `npm audit --audit-level=low` after `npm ci` in the frontend and infrastructure CI jobs |
| Build, lint and unit tests pass; tests are type-checked | In force | CI, on every push to any branch and on pull requests (audit-3 F-1; the trigger is tested by `scripts/checks/ciWorkflow.test.ts`); `tsconfig.test.json` in `tsc -b` |
| CDK synthesises | In force | CI, when `infra/` changes (`.github/workflows/infra.yml`, 2026-10-16) |
| Server linted and type-checked | In force | `npm run lint`, `npm run typecheck:server` (H-05) |
| Kernel pure, server imports only the kernel | In force | `tsconfig.kernel.json` in `tsc -b`, lint rules in `eslint.config.js` (H-15, H-04b); the rules themselves are tested by `scripts/checks/boundaries.test.ts` |
| Owner content wins; a missing field falls back to the example in the same language | In force | `src/kernel/siteContent.test.ts` |
| Every public asset has a recorded source and licence | In force, none pending (2026-10-16; audit-3 F-5) | `docs/assets.md`, `scripts/checks/assets.test.ts` |
| Layout: name first; every block of a composition fits its area without scrolling; nothing painted over another block, the chrome or the content inside a block; desktop: the centre clear for the cube and every CTA in view; stacked: the composition below the cube, no sideways scroll, every CTA and the end of the page clear of the dock; every dock label in full, without an ellipsis | In force, no known failures | `npm run check:layout` (H-06; spec 011, AD-06). The default matrix renders every layout mode (1920×1080 desktop, 1600×725 and 1366×768 desktop-short, 390×844 stacked) and fails if a mode was not rendered (audit-3 F-2); `--full` adds the rest of the sizes, on demand while the site is being built (2026-10-16): run it before a stage's acceptance, locally or by CI's manual run |
| Name and role at AA contrast over what lies behind them: the still image on the layout pages, and every face's world with the scene running (software WebGL, 1366×768 and 390×844, both languages, the worst of three frames) | In force since 2026-10-15, no known failures; on demand while the site is being built (2026-10-16) | `npm run check:layout -- --worlds` (H-06; spec 011, S5): run it when a world, the top bar or its veil changes, and before a stage's acceptance, locally or by CI's manual run. Off on every push since 2026-10-16: its software WebGL took 30 to 36 minutes of a 40-minute CI run. Whether it returns on every push or on a schedule is decided at the release stage's entry |
| Every text slot of a template reaches the page | In force | `src/features/stage/StageComposition.test.tsx` |
| The admin's generated form round-trips every example document unchanged; lists, template switch, text, image upload and field errors write what they show | In force | `npm run check:admin` (spec 011, AD-04), against a stand-in API, so it needs neither Postgres nor a login |
| The publish rules block only with `APP_ENV=production`; the project is in development until the owner says otherwise, and the content's shape blocks in both | In force since 2026-10-18 | `server/appEnv.test.ts` (unset is development, any other value refused); `ContentService.validate` applies it, tested by `server/content/content.service.test.ts` (audit-4 F-2); the server prints the mode when it starts |
| The visits view counts page views without reading the viewer's IP; the log delivery carries seven chosen fields and never `c-ip`, `x-forwarded-for`, cookies or query strings | In `main` since 2026-11-20; the log delivery stays off (`visitLogs: false`) until the owner turns it on (spec 013) | `server/visits/visitLog.test.ts`, `scripts/checks/visitLogFields.test.ts`, `npm run check:admin` (the view against a stand-in API) |
| The web ACL sample collector keeps no IP, header or query: a record holds the ten-minute slice, the method, the path, the country, the action, the rule, the weight and the client's class and name; each ten-minute slice says whether it was complete, sampled, truncated or missing; its function reads only that web ACL's samples and writes only its bucket (spec 020) | In force since 2026-11-21 (`wafSamples` on, first hour collected with no IP) | `scripts/checks/wafSamples.test.ts`, `server/visits/wafSamples.test.ts`, `infra/scripts/waf-collector.test.mjs` (in the infrastructure CI job), `npm run check:admin` (visits, probes and coverage against a stand-in API) |
| Uploaded images are WebP within their size, stored by content hash; no path from the request reaches the disk | In force | `server/media/mediaStore.test.ts` |
| The admin's routes need a full session (password and TOTP), except with the development bypass: `ADMIN_AUTH=off` with `APP_ENV=development`, only for requests made on this machine to the admin's own address with no foreign Origin; with production the server refuses to start. The admin never renders inside another page's frame (`X-Frame-Options: DENY`, `frame-ancestors 'none'` on every response, audit-4 F-1) | In force; the bypass since 2026-10-18 (owner: agentic work must not depend on the owner's login) | `AuthGuard` on every controller but the page, its static scripts (`form.js`, `form-kit.js`, `form-media.js`, `visits.js`, `visits-probes.js`) and `world.json`, none of which carries data; `server/auth/devBypass.test.ts` and `server/auth/auth.guard.test.ts` (the guard and `/auth/me`, audit-4 F-2); `server/noFraming.test.ts`; verified on 2026-10-18 (401 with a foreign Origin or Host; Chromium refuses the admin in a frame from another local port); the session path verified by hand on 2026-10-15 (401 without a session) |
| Content within its layout budget fits every supported screen: every face field, every template slot and the top bar's name, role and keywords (audit-3 F-4) | In force, every template included (budgets measured 2026-10-15; the identity's on 2026-10-16) | `npm run check:layout -- --content=stress` (H-06b) renders the stress content twice, every slot at its budget and again without the optional blocks (audit-3 F-6); publish rules in `src/kernel/publishRules.ts`, tested by `scripts/checks/stressContent.test.ts` |
| Every face links at least one inspectable artifact over `https:`; a `mailto:` is a channel, not an artifact (audit-3 F-3) | In force. The one line of result per face (`AGENTS.md`, Direction) is **unchecked**: no field of the content model carries it yet | Publish rules in `src/kernel/publishRules.ts`, tested by `scripts/checks/stressContent.test.ts` |
| The artifact opens for a stranger, and the raw HTML and the layer for machines name the owner, the role, the keywords and the links, with no "prototype" in the description (ADR 009) | In force as a **local report** and as a step of the deploy workflow, over the published documents (`--links=warn`: another site's outage only warns); not in `ci.yml`, which has no private content. LinkedIn is checked by hand | `npm run report:objective`, after `npm run build`, over the owner's published documents |
| One source for layout modes; no numeric breakpoints or loose width variants in components | In force | `src/styles/layoutModes.test.ts` (H-17) |
| No blank page without WebGL or when a world fails | In force | Degradation checks in `npm run check:layout` (H-18) |
| Accessibility: no axe violations | In force, no known failures | `npm run check:layout` (H-13) |
| Security headers (CSP, HSTS, nosniff, frame and referrer policy); no inline code in `index.html`. Browser caching: hashed names a year and immutable, everything else revalidated (spec 018) | In force: enforced in `vite preview`, the layout check and CloudFront, where a viewer-response function sets them (spec 014, D-7; `Cache-Control` from spec 018, CloudFront only) | `infra/security-headers.json`; `scripts/checks/edgeHeaders.test.ts`; violations fail `npm run check:layout`; `scripts/checks/indexHtml.test.ts` |
| First-view budget, ratchet that only goes down; built first-view files preloaded | In force, measured on the heaviest page of the site (ADR 009) | `npm run check:budget`, limit in `scripts/checks/budget.json` (H-07) |
| Deploy runs on demand from `main` only after the owner approves the `production` environment; the build job has no AWS access; the deploy role can never write or delete `content/` (spec 010, D-6; dp-04) | In force since 2026-11-21 | `scripts/checks/deployWorkflow.test.ts` (H-14); `infra/scripts/deploy-role.test.mjs`, in the infrastructure CI job |
| The account has a cost ceiling: the distribution on the CloudFront flat-rate Free plan, IP rate limiting in its web ACL, and a kill switch that disables the distribution when a 20 USD monthly budget is passed (spec 014) | In force since 2026-11-14: plan subscribed, rate rule on, kill switch deployed and tested | `infra/lib/cost-guard-stack.ts`; `scripts/checks/killSwitch.test.ts`; `docs/deploy-aws.md` (Cost guardrails) |
| The match-log receiver of the Iron Bastion game is write-only and opt-in: `/api/iron-bastion/*` on the distribution, a Lambda function URL that only CloudFront may invoke (OAC), validation before writing, one JSON per match in a private bucket that expires objects at 12 months; it exists only when `matchLogOrigins` is in the CDK context (spec 015) | Deployed 2026-11-14 (live checks in `specs/015-match-log-receiver/audit-2.md`); reserved concurrency 3 since 2026-11-15 | `infra/lib/match-log-receiver.ts`; `infra/lambda/match-log/`; `scripts/checks/matchLog.test.ts` |
| No resource billed by the hour or outside the flat-rate plan (NAT gateway, EC2, RDS, KMS key, Secrets Manager, Kinesis, load balancer, a second web ACL), no Lambda in a VPC, every Lambda with a reserved concurrency (the cost guard's excepted) and a bounded timeout, every log group with a retention (spec 014; dt-35) | In force since 2026-11-21 | `infra/scripts/forbidden-resources.test.mjs`, which synthesises every stack with every switch on, in the infrastructure CI job |
| Colours only from tokens (no default palette, no literals, no unused token); base type only from type roles | In force | `npm run check:tokens` (H-08b) |
| Module boundaries; no locale comparisons or lazy loading in interface code | In force | `npm run lint`, rules tested by `scripts/checks/boundaries.test.ts` (H-04) |
| DOM-layer TypeScript and JavaScript files ≤ 250 lines (stylesheets and the admin's HTML page are not measured) | In force | `scripts/checks/fileSize.test.ts` (H-16) |
| The served fonts are the ones measured (Instrument Sans, Newsreader upright and italic; spec 023) | In force | `font-not-loaded` in `npm run check:layout`, reading the loaded faces (AD-10; `scripts/checks/fonts.test.ts`) |
| Living docs carry no undated measurements | In force | `npm run check:docs` (H-11) |
| Architecture doc updated with boundary changes | Unchecked | PR template |

## Owner content acceptance

The CI fixtures and the local published files do not validate database drafts. Use a fixed private snapshot for HTML and runtime data, select its build with `--out-dir`, and require `--require-complete-content`; provenance, hashes and example fallbacks are explicit (2026-11-08). See `docs/content-validation.md`. Geometry and accessibility can pass while content acceptance fails.
