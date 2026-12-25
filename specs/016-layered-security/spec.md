# 016: Layered Security, Shown With Evidence

**Status:** analysis (2026-11-19), partly built. The owner asked for it on 2026-11-14 (pending item dp-18): not to answer an attack, but to show command of the subject with redundant controls, where each layer still holds when the one before it fails. The owner asked for a deeper analysis before building; this is that analysis. Decisions D-1 to D-6 taken by the owner on 2026-11-21 (section 6); built: P-1 (with a per-IP brake added by the owner) and P-2, both in `main`. P-5's settings were found on (2026-11-26). P-4 is built on a branch, with D-7 to D-9 decided on 2026-11-26, and waits for the `security@` alias and the push (section 9); P-3 is the owner's to run.
**Builds on:** spec 014 (Free plan, web ACL, kill switch), spec 015 (the match log receiver), the security review of 2026-11-12 (OWASP Top 10:2025, ZAP), ADR 004 (the Cognito admin, later).

## 1. What there is to protect

| Asset | Threat | Today's exposure |
|---|---|---|
| The account's money | Denial of wallet: requests that cost per call (Lambda, S3 PUT) or a resource billed outside the Free plan | The receiver (`/api/iron-bastion/*`) is the only path that executes code per request |
| The site's integrity | Defacement through the bucket, the deploy role or the owner's accounts | Since 2026-11-21 deploys run from GitHub: an OIDC role only the `production` environment can take, after the owner's approval, unable to write `content/` (dp-04); the owner's machine with SSO is the fallback |
| The visitor | Script injection through content (links, rich text), framing | The content comes from the owner's admin; the CSP is enforced |
| The owner's identity and data | Personal data in the public repository; account takeover (GitHub, AWS, Cloudflare, the mail domain) | `check:privacy`, the push gate, 2FA on every account (dp-13) |
| Match logs | Junk or oversized writes; personal data in what is stored | Anonymous telemetry, consent in the game, no IP stored |

## 2. Controls in place, with their evidence

| Layer | Control | Defined in | Last verified | Gap |
|---|---|---|---|---|
| Edge | CloudFront flat-rate Free plan: no overage charges | console (spec 014) | 2026-11-14 | — |
| Edge | IP rate rule, 300 requests in 5 minutes, block | console | 2026-11-14, by hand | Not checked automatically (dt-09 a); one rule for every path, since a path-scoped rule needs the Pro plan (dt-09 b) |
| Edge | Managed rule groups (IP reputation, known bad inputs, common rule set) blocking, `SizeRestrictions_BODY` in Count | console | 2026-11-14 (`/.env.bak` blocked, 20 KB POST passes) | Same as above |
| Edge | Security headers: CSP enforced (same-origin by default, with a scoped Turnstile exception for contact verification), HSTS 2 years, `frame-ancestors 'none'`, Permissions-Policy | `infra/security-headers.json`, `edgeHeaders.test.ts` | Observatory A+ (2026-11-12) | Not on error responses: the viewer-response function does not run when the origin answers 400 or more, so the S3 404 and the WAF 403 go out without these headers (dt-31). Accepted: both pages are static with no script, HSTS is already stored from the 200 responses, and `404.html` carries its own policy in a meta tag; `check:live` CU-10 fails without it and notes which edge headers a 404 carries (dt-39) |
| Receiver | Only CloudFront can call the function (function URL `AWS_IAM` + OAC SigV4) | `infra/lib/match-log-receiver.ts` | by design and synth; the function URL called directly answered 403 on 2026-11-14 (`specs/015-match-log-receiver/audit-2.md`) | — |
| Receiver | Origin allow-list, JSON only, 512 KB cap, schema check, key is a UUID, nothing from the client in the path | `infra/lambda/match-log/logic.mjs`, `matchLog.test.ts` | unit tests | — |
| Receiver | Reserved concurrency 3: a flood cannot take the account's pool from the cost guard | same stack (dt-10) | deployed 2026-11-15 | It caps parallelism, not the rate |
| Money | Budget of 20 USD a month with an action that disables the distribution | `infra/lib/cost-guard-stack.ts` | 2026-11-14, fired and recovered in 3 minutes | Budget data lags by hours |
| Money | Alerts at any spend and at 5 USD, cost anomaly monitor | console | — | — |
| Content | Links limited to https, mailto and site paths; rich text sanitised | `src/kernel/links.ts` (dp-06, on a branch), `sanitizeRichText` | unit tests | — |
| Repository | Push gate: secrets, ignored files, audit of the code diff, noreply authors (dt-24, on a branch); `check:privacy` | `scripts/check-push.mjs`, spec 012 | every push | Dependencies and Actions were not watched; since P-5, alerts, security updates and push protection are on (read back 2026-11-26), version updates are not |
| Accounts | 2FA on GitHub, Google, Microsoft, Cloudflare, AWS root; encrypted recovery codes off the machine | owner (dp-13) | 2026-11-13 | dp-13 items 3 to 5 |

## 3. Where the layers are redundant, and where they are not

The question for each threat is what still holds when a layer fails. Worst-case cost of a flood on the receiver, each figure with only the layers to its left working (S3 PUT 0.005 USD per 1,000; Lambda inside the free tier until 1 M requests a month, then 0.20 USD per million plus duration):

| Flood on `/api/iron-bastion/*` | Rate reaching S3 | Cost per day |
|---|---|---|
| From one IP, IP rule working | ≤ 1 request/s (300 in 5 min) | ≈ 0.43 USD |
| From many IPs (the rule is per IP), concurrency 3 working, about 100 ms per call | ≤ 30 requests/s | ≈ 13 USD, plus Lambda once past the free tier |
| Concurrency removed by mistake | bounded by the account pool (1,000) | hundreds of USD |
| Any of the above | — | the kill switch stops the distribution once the budget sees 20 USD, hours late |

The weak point is the second row: a distributed flood gets past the IP rule, and the only bound left is concurrency times speed, about 13 USD a day, with the kill switch reacting only after the budget data arrives. The receiver also writes every valid request, so a flood stores garbage until the 365-day expiry.

The table is the analysis before P-1. With P-1 in production (2026-11-21) the second row's writes are bounded at 15 a second, about 6.5 USD a day, and one IP stores at most 30 logs in 10 minutes (10 per instance); the invocations are not bounded by it. `SECURITY.md` carries the current figures.

## 4. Proposals, by stage

Following the owner's rule for audits (recommendations, staged: now, later, no):

| # | Proposal | Stage | Why |
|---|---|---|---|
| P-1 | **A limit inside the function**: a fixed one-second window per instance (for example 5 writes a second; at a window's edge up to twice that can land within one second). With at most 3 instances, the rate to S3 is bounded at 15 a second whatever the IP count, so row two drops from ≈ 13 to ≈ 6.5 USD a day, and the bound holds even if the WAF rule is deleted. No state store: an instance's memory is enough, because concurrency bounds the instances. Refusals answer 429 and write nothing, but each one is still a Lambda invocation: P-1 bounds the S3 writes, not the invocations. A refusal takes milliseconds instead of the ≈ 100 ms of a write, so the same 3 instances can answer hundreds of requests a second, millions a day, past the free tier; invocations plus duration could cancel the S3 saving. P-1 therefore relies on the WAF's IP rule to bound invocations (P-2 keeps that rule from drifting), and its cost is measured in the trip test (P-3) before it counts as a saving. | now: built (2026-11-21) | The redundant layer the analysis is missing; a few lines, unit testable |
| P-2 | **The web ACL as data in the repository**: the expected rules (`infra/web-acl.expected.json`) and a read-only script that compares them with `aws wafv2 get-web-acl` under the SSO profile, run by the owner after any console change and before a stage's acceptance. Managing the plan's web ACL from CDK stays out (spec 014, D-4). | now: built (2026-11-21) | Closes dt-09 a; turns a console setting into reviewable evidence |
| P-3 | **A test that trips the IP rule on purpose**, from AWS CloudShell so the owner's own IP is not blocked: request a harmless static path until the first 403, record the count and the time, then poll until it lifts. Recorded as dated evidence in SECURITY.md. | now | The rule is verified by its effect, not by its configuration |
| P-4 | **SECURITY.md** in the public repository: the threat model of section 1, the controls of section 2 with their evidence, the redundancy table of section 3, the accepted risks of section 5, and how to report a vulnerability. With `/.well-known/security.txt` (RFC 9116) pointing to the same contact. | now: built on a branch (section 9) | What a reviewer reads; the site's security face can link to it |
| P-5 | **Dependency and Actions watch**: Dependabot alerts and security updates, GitHub secret scanning with push protection (free on public repositories), and the "block command line pushes that expose my email" setting (dt-24) | now (settings, no code): on, read back 2026-11-26 | Supply chain is the gap in the repository row |
| P-6 | **CSP violation reports**: `report-to` an endpoint | later | Needs a receiver of its own (spec 015's pattern); little value while the CSP runs clean |
| P-7 | **Tarpitting** (slowing abusive clients) | no | Lambda bills by the millisecond: a slow answer costs the owner, not the attacker |
| P-8 | **A WAF rule for `/api/` only** | no, on the Free plan | Needs a string match statement, a Pro feature (dt-09 b; the change was refused by AWS) |

## 5. Risks accepted, and why

- A distributed flood can cost up to the bound of section 3 before the kill switch acts: the bound is the design, and the switch is the last layer.
- The match logs are anonymous and unauthenticated: a captcha would hurt the game's players and the data has no value to an attacker.
- `SizeRestrictions_BODY` stays in Count: the receiver's own cap (512 KB) replaces it on the one path that takes bodies.
- The local admin's login has no rate limiting: it never leaves 127.0.0.1 (AGENTS.md, admin rules); the cloud admin will use Cognito's (ADR 004).

## 6. Decisions for the owner

Taken on 2026-11-21, one question at a time:

- **D-1** Yes, and more: two brakes in the function (`infra/lambda/match-log/brakes.mjs`). Per IP, at most 10 stored logs in 10 minutes (the owner asked that too many sends from one origin block that sender; the IP is the connection's address as the edge saw it, `event.viewer.ip`, written into an `x-viewer-ip` header by a viewer-request function on the receiver's behaviour (`infra/edge/viewer-ip.cjs`), which replaces anything a client sends under that name; kept only in the instance's memory for the window, never written). In total, 5 writes a second per instance, the only brake on a flood from many addresses. A refusal answers 429 with `Retry-After`. The map of addresses holds at most 5,000; a flood from more distinct addresses inside one window can push an earlier offender out of it, and then the total brake is what holds. The first version read `X-Forwarded-For`; the trip test after its deploy (2026-11-21) found that behind the function URL that header arrives as the client sent it: ten logs with forged values all passed. Hence the edge function, verified the same way after its deploy: ten logs with forged `x-viewer-ip` and `X-Forwarded-For` from one machine, the eleventh refused. The log line says whether a viewer IP was found, never the IP. **Since spec 026 (2026-12-12)** the per-IP brake counts matches, not sends: at most 10 new matches per IP in 10 minutes, and a match already stored is written again only when it adds a wave or its result, and a finished match is final (409 otherwise). The game sends once per wave, at the end and on a restart, up to 42 times a match, so counting sends cut the end of long matches (dt-66). Refusal lines now name the match's object key, and an address leaves memory when its window ends.
- **D-2** Compare only (`npm run check:waf`; the expected rules in `infra/web-acl.expected.json`, taken on 2026-11-21, 0 differences).
- **D-3** Once now and after any change to the rule; the owner runs it from CloudShell.
- **D-4** English only; contact a `security@` alias of the site's domain, which the owner creates (the address itself is written where it is published, SECURITY.md and security.txt).
- **D-5** The settings applied through the GitHub API with the owner's yes to each; the protection of `main` must not require pull requests.
- **D-6** Yes: SECURITY.md is the SECURITY face's inspectable artifact, linked from the admin.

Taken on 2026-11-26, after audit 1 (section 9):

- **D-7** Yes: `check:privacy` allows the `security@` alias only in `SECURITY.md` and `public/.well-known/security.txt`.
- **D-8** Yes: both files also list GitHub's private vulnerability reporting, after the alias.
- **D-9** As built: every report read and answered, with no promised time; English or Spanish; the rules for testing; no safe harbour and no bounty; the implementation constants in this spec, not in the policy.

The questions as they were put:

- **D-1** P-1, and its rate (5 writes a second per instance is about 20 times what one player sends).
- **D-2** P-2: the script compares only, or also prints the console steps to restore a drifted rule.
- **D-3** P-3: run it once now and after any change to the rule, or on a schedule.
- **D-4** P-4: SECURITY.md content in English only, like the repository; the contact address (a role address of ricardomelog.com).
- **D-5** P-5: the three GitHub settings, done by the owner in the browser.
- **D-6** Whether SECURITY.md is linked from the SECURITY face, as its inspectable artifact.

## 7. Acceptance

- Unit tests for the function's limit (P-1): the window resets each second, an instance refuses past its rate with 429 and writes nothing.
- The web ACL comparison (P-2) reports no difference against the live web ACL, and reports one when an expected rule is changed in a copy.
- The trip test (P-3) recorded with its date, count, block time and lift time.
- SECURITY.md and `security.txt` published; `check:docs` passes; the security review of 2026-11-12 is re-run with ZAP after the change.
- P-4's tests pass: `securityTxt.test.ts`, `privacy.test.ts` (D-7) and the deploy workflow's hidden-folder rule; `check:live` CU-16 passes on the live site after the deploy.
- P-5's settings read back on through the GitHub API, and the account's e-mail setting confirmed by the owner.

## 8. Found while writing this

- `AGENTS.md` (Architecture Rules) still says the content security policy is served "as report-only until it has run clean in production", while `infra/security-headers.json` enforces it since the first deploy (`reportOnly: false`). The rule's text should follow the code.

## 9. P-4 and P-5: read back, planned and built (2026-11-26)

Planned on 2026-11-26 and audited before the build by two agents without prior context (`audit-1.md`, round 1); built on a branch after the revision that audit asked for; the built diff audited by two more (round 2), and revised again. The owner decided D-7 to D-9 the same day (section 6); nothing is published before the alias exists and the owner approves the push.

### P-5: the settings, read back

Read through the GitHub API on 2026-11-26 (the repository, `vulnerability-alerts`, `private-vulnerability-reporting`, `rulesets`): Dependabot alerts and security updates are on, secret scanning and its push protection are on, private vulnerability reporting is on, and a ruleset on the default branch forbids deleting it and force pushes, without requiring pull requests (D-5). Off: Dependabot version updates (there is no `.github/dependabot.yml`; P-5 asks for alerts and security updates only), and secret scanning's non-provider patterns and validity checks. The account setting "Block command line pushes that expose my email" cannot be read through the API: the owner confirms it in the browser.

### P-4: what is built

- **`SECURITY.md`** at the root, in English (D-4), as a living document: how to report and what is in scope; what is protected (section 1); the controls, each with where it is defined and when it was last verified (section 2, brought up to date: the brakes of D-1 and their per-instance bound, the viewer IP set by the edge, the deploy role, P-5); what still holds when a layer fails, with P-1 in place (section 3, with the caveat that the brakes bound writes and not invocations); the accepted risks (section 5); and what is not verified yet (P-3, the ZAP re-run). GitHub shows it as the repository's security policy, and `check:docs` reads it like the other living documents.
- **`public/.well-known/security.txt`** (RFC 9116): `Contact: mailto:` with the alias of D-4, then `Contact:` with the private reporting form (D-8); one `Expires` under a year ahead, in UTC; `Preferred-Languages: en, es`; `Canonical` at its own address; `Policy` pointing to `SECURITY.md`. ASCII only. Unsigned, by choice: it is served over HTTPS only, from the site's own domain, and a signature would need a key the owner keeps and renews; a comment in the file says so.
- **The deploy carries it.** The viewer-request function leaves a path with an extension as it is (`infra/edge/clean-paths.cjs`), the sync to S3 includes hidden folders, and the viewer-response function adds `charset=utf-8` to text that S3 serves without one, as RFC 9116 asks. One change was needed, found by the audit: the build job hands `dist/` to the upload job as an artifact, and `actions/upload-artifact` leaves hidden folders out unless `include-hidden-files: true`, so `.well-known/` would have been dropped while the deploy still passed. The step now sets it, and `scripts/checks/deployWorkflow.test.ts` requires it.
- **`scripts/checks/securityTxt.test.ts`**: the fields RFC 9116 requires, each as often as it allows; every contact a `mailto:` or `https:` URI; the e-mail contact is the one `SECURITY.md` gives; `Expires` at most a year ahead. The test reads the clock on purpose: it warns once fewer than 45 days are left and fails once fewer than 14 are, so the file is renewed by a one-line commit instead of being found expired; a push in those two weeks renews it in the same commit. A failure a month ahead was rejected in the audit: it would block unrelated fixes for weeks.
- **`check:live` CU-16**: the file answers 200 as `text/plain` and with the security headers, names a contact and has not expired; on the live site also `charset=utf-8` and canonical at its address. It prints a note when fewer than 45 days are left.
- **The trip test's procedure (P-3)** in `docs/deploy-aws.md`, ready for the owner to run from CloudShell. The count is approximate (AWS evaluates a rate rule with a delay), and the sampled requests say which rule answered: CloudShell's addresses are shared, and the IP reputation group could refuse one first.

Files touched: `SECURITY.md`, `public/.well-known/security.txt`, `scripts/lib/privacy.mjs` with `scripts/checks/privacy.test.ts`, `scripts/check-privacy.mjs`, `scripts/checks/securityTxt.test.ts`, `.github/workflows/deploy.yml` with `scripts/checks/deployWorkflow.test.ts`, `scripts/check-live.mjs` and `docs/live-use-cases.md` (CU-16), `scripts/check-docs.mjs` (`SECURITY.md` is a living document), `docs/deploy-aws.md` (P-3), `docs/architecture.md` (the privacy rule), `README.md` (sixteen use cases), `AGENTS.md` (the web ACL rule), the methodology text in both languages with `scripts/checks/methodology.test.ts`, this spec, `specs/README.md` and `audit-1.md`. A large change (checks, their library and tests, a workflow, `AGENTS.md`): the definition of done applies whole, the visual walkthrough included, and the code diff carries its audit record.

### D-7, decided: how `check:privacy` lets the address through

`check:privacy` refuses every e-mail outside the RFC 2606 domains and the noreply addresses. The exact `security@` alias of D-4 is allowed only in `SECURITY.md` and `public/.well-known/security.txt`, in the file scan and in `--history` alike (D-4: written where it is published). The address is written in those two files and in the pattern of `scripts/lib/privacy.mjs`, nowhere else; this spec does not write it. Publishing it agrees with the privacy rules of `AGENTS.md`: a professional e-mail may be published, and the rule against committing the owner's e-mail is about the personal address and the admin user, which stay out.

The comparison is on the whole matched address, so a longer address that contains it (another local part, a subdomain, a longer domain) is not allowed, and the file is the path git gives, matched exactly. The history scan now reads each commit's patch by file: a removed line belongs to the old path and an added line to the new one, and a line inside a hunk that starts with `--- ` or `+++ ` is content, which the old filter skipped. The patterns and the allowance live in `scripts/lib/privacy.mjs` so `scripts/checks/privacy.test.ts` proves them: allowed in the two files in any case, refused in any other file, in near names and in text of no file; no other address of the domain allowed; renames and deletions attributed as above.

Anywhere else the address is still a finding. The commit that wrote it in this spec (ec768ec) and the one that took it out (68f62fa) therefore stay reported by `--history` (dt-48), with the test addresses of the identity gate: that scan is expected to report those five until the history is rewritten or the panel item is closed. Rejected: allowing the domain (a personal address of the domain would pass) and allowing the address everywhere (D-4 names two places). If the owner refuses D-7, neither file can carry the address, `check:privacy` refuses them, and the contact goes back to the owner.

### D-8, decided: a second channel

Private vulnerability reporting is on (P-5). Both files also list it, after the alias that D-4 chose: a reporter keeps a channel that does not depend on the mailbox, and the report stays inside GitHub's advisory workflow. If the owner refuses D-8, the second `Contact:` line and the GitHub line of `SECURITY.md` go, and nothing else changes.

### D-9, decided: what the policy promises

The reporting part of `SECURITY.md` is a public commitment that no decision covered (round 2, F3), and the policy's figures are also a map for whoever wants to cost the owner money (round 2, F4). Decided as built: (a) every report is read and answered through the channel it came by, with no promised time; (b) reports in English or Spanish (`Preferred-Languages: en, es`): D-4's English only is about the files, not the reports; (c) in scope the site, the receiver and this repository's code and workflows, with rules for testing (no volumetric tests or scanning near the rate limit, no reading or changing data that is not the reporter's, no social engineering, no attacks on the owner's accounts or the providers); (d) no safe-harbour statement and no bounty; (e) `SECURITY.md` keeps the bounds and their costs, while the implementation constants and the caveats an attacker could use (the size of the brakes' address map, the effect of removing the reserved concurrency, the unmeasured cost of refused requests) stay in this spec, which is public too but is the analysis rather than the policy. Alternatives: a time to answer (for example 7 days), English only, a safe-harbour sentence, or every figure in both documents. If the owner changes any of (a) to (d), `SECURITY.md` changes before the push.

### Found while writing this

- `AGENTS.md` (infrastructure rules) said the web ACL's managed rules run "in Count mode". The expected web ACL that `check:waf` compares (`infra/web-acl.expected.json`, 2026-11-21) has the three managed groups blocking and only `SizeRestrictions_BODY` in Count, as section 2, `docs/deploy-aws.md` and the README say. The rule now says so and names the expected file.
- The methodology page said specs 009 and 016 had no audit on file. This change adds 016's, so the page and its test say 009 only, and the test now requires that every other spec tracked by git has one.

### What waits for the owner

1. The `security@` alias in the mail provider, before the push: neither file is published with an address that bounces.
2. The push and the deploy's approval; then `check:live` and the ZAP baseline of the acceptance (section 7).
3. P-3 from CloudShell.
4. D-6: the link on the SECURITY face, from the admin.
5. The account setting of P-5, confirmed in the browser.

D-7 to D-9 were decided on 2026-11-26, and the renewal of `Expires` is a reminder in the owner's pending-work panel (test failing from 2027-10-17).
