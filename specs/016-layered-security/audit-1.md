# 016: Audit 1, P-4 and P-5 Before and After the Build

**Date:** 2026-11-26. **Auditors:** agents without prior context (Claude Sonnet, as `AUDIT_MODELS=sonnet` sets for this period, spec 012). Round 1: two auditors, each on its own, read section 9 as planned (commit 392af47, before any of P-4 existed), one for security and standards, one for consistency with the project's rules, decisions and facts. They changed nothing and did not build. Every finding was checked against the repository by Claude before it was answered.
**Verdict, round 1:** one high finding that would have shipped a deploy without `security.txt` while passing; the rest were tense, omissions and stale sections. Against the objective: neutral, leaning closer (the SECURITY face gains an inspectable artifact; the MVP's open items do not move).

## Round 1: verified by the auditors

- The viewer-request function leaves `/.well-known/security.txt` as it is, the viewer-response function adds `charset=utf-8` to text, and no rule of the expected web ACL refuses a plain GET of it.
- The sync to S3 does not exclude hidden folders, and `vite preview` serves `/.well-known/` (its bundled sirv makes an exception for it, vite 8.3.4).
- The brakes are as the spec says: 10 logs per IP in 10 minutes and 5 writes a second, both per instance, with a map of 5,000 addresses.
- The P-5 settings read back as section 9 says; the "Count mode" sentence in `AGENTS.md` contradicts `infra/web-acl.expected.json`, `docs/deploy-aws.md` and the README.
- Only specs 009 and 016 had no audit on file; every other spec folder has one.
- D-7's shape tightens the gate (one address, two files) and its rejected alternatives are sound; D-8 is additive to D-4.

## Round 1: findings and answers

| Id | Severity | Finding | Checked | Answer |
|---|---|---|---|---|
| S-1 | high | "No infrastructure change" is wrong: the build job hands `dist/` to the upload job through `actions/upload-artifact`, which leaves hidden folders out by default, so `.well-known/` would not reach the bucket and the deploy would still pass | Yes: `deploy.yml` (v6, no `include-hidden-files`) | The step sets `include-hidden-files: true`; `deployWorkflow.test.ts` requires it, and fails when the line is removed (checked by removing it) |
| S-2 | medium | Section 9 writes the address in the spec, which `check:privacy` refuses there, even with D-7 | Yes: `check:privacy` reported it | The spec no longer writes it. The local commit that did is replaced before the push, so the address never enters the history outside the two files |
| S-3, C-2 | medium | "As built" and "audited" for work that did not exist yet | Yes | Section 9 now says what was planned, audited and built, in that order; this file is the record |
| S-4 | medium | Failing CI a month before `Expires` blocks unrelated fixes for weeks | Yes | The test fails under 14 days and warns under 45; CU-16 prints a note; a reminder goes to the owner's panel |
| S-5 | low | RFC 9116 details left open (Contact as a URI, single fields, signature) | Yes | `mailto:` and `https:` contacts written and tested, single `Expires` and `Preferred-Languages`, ASCII, either line ending. Unsigned by choice, said in the file and in section 9. No legacy `/security.txt` (the RFC allows, does not ask) |
| S-6 | low | D-7 underspecified for `--history`: the scan dropped file names, and its filter skipped content lines starting with `-- ` or `++ ` | Yes | A parser by file: removed lines under the old path, added under the new, the header read only before the first hunk. Tests for other addresses of the domain, a longer address, a third file, a rename and a deletion |
| S-7 | low | Section 3 still has the figures before P-1, and `SECURITY.md` must say the brakes are per instance, the map can be pushed past, and invocations are not bounded | Yes | Section 3 has a note with the current bound; `SECURITY.md` says all three |
| S-8 | low | The trip test's count is approximate, and another rule could answer first | Yes | `docs/deploy-aws.md` says so and asks to confirm the rule in the sampled requests |
| S-9 | low | Section 9 says the `AGENTS.md` rule follows the expected web ACL, but `AGENTS.md` was not changed | Yes | Changed in this change, naming `infra/web-acl.expected.json` and `check:waf` |
| C-1 | high | The audit was claimed before its record existed (the method asks for it next to the spec, before the build) | Yes | This file. The build waited for the revision; nothing is pushed before both rounds |
| C-3 | medium | D-7 and D-8 are proposals but were written as settled content | Yes | Section 9 says what happens if the owner refuses each; nothing is published before the owner decides |
| C-4 | medium | Omitted from the plan: `live-use-cases.md`, the README count, `architecture.md`, the methodology text, the walkthrough, the change audit | Yes | Files touched are listed in section 9; all updated; the walkthrough and round 2 below |
| C-5 | medium | Adding this audit breaks the methodology test unless the test and both texts change with it | Yes | Same change. The test now requires that, of the specs git tracks, only 009 lacks an audit |
| C-6 | low | Sections 2, 4 and 7 disagree with section 9 | Yes | The repository row, the stage column and the acceptance list are updated |
| C-7 | low | The P-5 read-back reads wider than it is | Yes | Section 9 and `SECURITY.md` name what is off: version updates, non-provider patterns, validity checks; the ruleset covers deletion and force pushes only |
| C-8 | low, unverified | D-7 should reconcile publishing a role address with the privacy rules, and say `--history` stays non-clean | Yes | Both said in D-7: a professional e-mail may be published; ec768ec (dt-48) stays reported |
