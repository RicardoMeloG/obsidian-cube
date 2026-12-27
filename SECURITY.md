# Security Policy

**Status:** living document, 2026-12-27. It covers https://ricardomelog.com and this repository. The analysis behind it, with the decisions and what was rejected, is spec 016 (`specs/016-layered-security/spec.md`).

## Reporting a vulnerability

Please use a private channel to report a vulnerability.

- **GitHub:** [report a vulnerability](https://github.com/RicardoMeloG/obsidian-cube/security/advisories/new) (private vulnerability reporting).
- **E-mail:** security@ricardomelog.com.

Reports are welcome in English or Spanish. Include the affected URL or version, what you observed, the expected behavior and the potential impact. Redact credentials, session tokens and personal information. Please coordinate disclosure with the owner before publishing details.

The owner reviews reports and replies through the same private channel. This project does not offer a bug bounty.

**In scope:** the site (its pages, the published content under `/content/`, `/.well-known/`), the contact receiver at `/api/contact`, the match log receiver behind `/api/iron-bastion/`, and the code and workflows in this repository. The local admin in `server/` only listens on 127.0.0.1; its code is in scope.

**Out of scope:** volumetric denial of service, and the platforms the site runs on (AWS, Cloudflare, GitHub, the mail provider), which take reports of their own.

**When testing:** no volumetric tests, and no automated scanning that approaches the rate limit; do not read, change or delete data that is not yours, and stop and report if you reach any; no social engineering, and no attacks on the owner's accounts or on the providers.

## What is protected

| Asset | Threat | Exposure |
|---|---|---|
| Operating costs | Excessive requests and storage | The contact and match log receivers have metered components. The CloudFront plan does not cover all of their costs. |
| The site's integrity | Defacement through the bucket, the deploy role or the owner's accounts | Code deploys run from GitHub Actions only after the owner approves each one; the owner's machine with SSO is the fallback |
| Visitors | Script injection through content (links, rich text), framing | Content comes only from the owner's admin; the content security policy is enforced |
| The owner's identity and data | Personal data in this public repository; takeover of an account the site depends on | `check:privacy` and the push gate; two-factor authentication |
| Match logs | Junk or oversized writes; personal data in what is stored | Anonymous telemetry, sent only after consent in the game; no IP is stored |

## Controls, with their evidence

| Layer | Control | Defined in | Last verified |
|---|---|---|---|
| Edge | CloudFront flat-rate Free plan for eligible distribution traffic | AWS console (spec 014) | 2026-11-14 |
| Edge | IP rate rule: a client above 300 requests in 5 minutes is blocked | `infra/web-acl.expected.json`, compared with the live web ACL by `npm run check:waf` | 2026-11-21: no differences. Not yet tripped on purpose (see below) |
| Edge | AWS managed rule groups blocking: IP reputation, known bad inputs, the common rule set (its body-size rule counts only) | same | 2026-11-14: `/.env.bak` blocked, a 20 KB POST reaching the receiver; configuration 2026-11-21 |
| Edge | Security headers on every successful response: content security policy enforced (the isolated contact verification page allows Turnstile scripts and frames), HSTS for two years, `frame-ancestors 'none'`, `X-Frame-Options`, `nosniff`, Referrer-Policy, Permissions-Policy | `infra/security-headers.json`, `infra/edge/security-headers.cjs`, `scripts/checks/edgeHeaders.test.ts` | Mozilla Observatory A+, 2026-11-14; SSL Labs A+ on all twelve edge addresses, 2026-11-15; `check:live` CU-10, 2026-11-24 |
| Edge | The receiver learns the viewer's IP from the edge, which replaces any header a client sends under that name | `infra/edge/viewer-ip.cjs` | 2026-11-21: forged `x-viewer-ip` and `X-Forwarded-For` headers did not get past the per-IP brake |
| Contact | Origin, size, rate and replay checks plus server-side Turnstile validation before email delivery | `infra/lambda/contact-form/`, `infra/scripts/contact-form.test.mjs` | Automated receiver tests |
| Receiver | Only CloudFront can call the function: a function URL with `AWS_IAM` authentication, signed by origin access control | `infra/lib/match-log-receiver.ts` | 2026-11-14: called directly, it answered 403 (`specs/015-match-log-receiver/audit-2.md`) |
| Receiver | Origin allow-list, JSON only, a 512 KB limit, a schema check, the object key a UUID, nothing from the client in the path | `infra/lambda/match-log/logic.mjs`, `scripts/checks/matchLog.test.ts` | Unit tests, on every CI run |
| Receiver | Write brakes, both per instance: at most 10 matches from one IP in 10 minutes, and at most 5 writes a second. A refusal answers 429 with `Retry-After` and writes nothing | `infra/lambda/match-log/brakes.mjs`, `scripts/checks/matchLogBrakes.test.ts` | 2026-12-12, match brake updated (spec 026) |
| Receiver | Reserved concurrency of 3, so a flood cannot take the account's pool from the cost guard; a test refuses a function without a reserved concurrency | `infra/lib/match-log-receiver.ts`, `infra/scripts/forbidden-resources.test.mjs` | Deployed 2026-11-15 |
| Money | A 20 USD monthly budget whose action disables the distribution (the kill switch) | `infra/lib/cost-guard-stack.ts` | 2026-11-14: the function, invoked with a test event, disabled the distribution; turning it on again took about three minutes (resolvers that had cached the outage, about 30) |
| Money | Alerts at any spend and at 5 USD a month; the cost anomaly monitor | AWS console | Not re-checked since they were set |
| Content | Links limited to https, mailto, site paths and anchors; rich text sanitised before it renders | `src/kernel/links.ts`, `src/features/content/sanitizeRichText.ts` | Unit tests, on every CI run |
| Repository | Push gate: refuses secret values, key and environment files, ignored files, commits whose author or committer is not GitHub's noreply address, code changes without a recorded audit of their exact diff, and changes to a gate that name no spec | `.githooks/pre-push`, `scripts/check-push.mjs`, `scripts/lib/push-gate.mjs` (spec 012) | Every push |
| Repository | `check:privacy`: no e-mail outside an allow-list, and none of the owner's private values (kept out of the repository) | `scripts/check-privacy.mjs`, `scripts/lib/privacy.mjs` | Every CI run and every push |
| Repository | GitHub: Dependabot alerts and security updates; secret scanning with push protection; private vulnerability reporting; the default branch protected from deletion and force pushes | Repository settings (spec 016, P-5) | 2026-11-26, read through the GitHub API. Private vulnerability reporting confirmed again on 2026-12-25. Off: Dependabot version updates, and secret scanning's non-provider patterns and validity checks |
| Deploy | Code deploys need the owner's approval of the `production` environment; the role they assume over OIDC can only be taken from that environment of this repository, and cannot write or delete the published content | `.github/workflows/deploy.yml`, `infra/lib/github-deploy-role.ts`, `scripts/checks/deployWorkflow.test.ts` | Every deploy since 2026-11-21 |
| Accounts | Two-factor authentication on every account the site depends on | The owner | 2026-11-13, declared by the owner |

## What still holds when a layer fails

| If this layer fails | What still applies | Cost exposure |
|---|---|---|
| The edge IP rule misses a burst | Each warm match log instance accepts 10 new matches per IP in 10 minutes. Existing matches may receive updates (spec 026). | A match may incur several S3 writes. The match count alone gives no daily cost ceiling. |
| Traffic comes from many addresses | With three stable instances, each allowing five writes per one-second window, the model allows 15 writes per window. | About 6.48 USD per day for S3 PUTs alone at sustained capacity under the assumptions below. |
| Edge filtering misses unwanted contact messages | The contact receiver checks rate limits, replay and Turnstile before sending mail (spec 027). | Processing requests and sending mail have separate costs outside the match log estimate. |
| Usage alerts go unread | The monthly budget action disables the distribution when the budget detects 20 USD of spend. | Reporting can lag. This is a trigger, not a spending cap. |

The match log estimate uses the historical model in [spec 016, section 3](specs/016-layered-security/spec.md) as of 2026-11-21. At 0.005 USD per 1,000 PUTs, 15 writes per second for 86,400 seconds cost 6.48 USD. This calculation assumes one PUT per write and excludes storage, function charges and other services.

## Risks accepted

- Match logs are anonymous and unauthenticated: a captcha would burden the game's players, and untrusted submissions may distort the statistics.
- The edge body-size rule only counts. The match log and contact receivers enforce their own request size limits.
- Error responses (the S3 404, the WAF's 403) go out without the security headers, because CloudFront does not run the viewer-response function on them. Both pages are static with no script, browsers already hold HSTS from successful responses, and `404.html` carries its own policy.
- The local admin's login has no rate limit: it only listens on 127.0.0.1. The admin in the cloud will use Amazon Cognito (ADR 004).

## Not verified yet

- The IP rule has not been deliberately triggered for this review.
- The ZAP review of 2026-11-12 has not been run again since the receiver's brakes and this policy.
- The budget has never reached 20 USD, so the kill switch has not run end to end, from the budget to the function; the function itself was tested with an event.
- Content security policy violations are not reported anywhere (spec 016, P-6, later).

## How it is kept true

- `npm run check:waf` compares the live web ACL with `infra/web-acl.expected.json`; the owner runs it after any change in the console.
- `npm run check:live`, after a deploy, checks the headers, HTTPS only, that private paths are unreachable (CU-10), and `/.well-known/security.txt` (CU-16).
- CI runs the unit tests named above, `check:privacy`, and a test of `security.txt` that fails once its `Expires` is less than two weeks away.
- This file is a living document: `npm run check:docs` refuses an undated measurement in it.
