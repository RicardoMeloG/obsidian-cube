# 026: Audit 1, the Draft

**Date:** 2026-12-12.

**Auditors:** two aXet passes with models of two providers, without prior context and read only (spec 012, D-6): GPT-6.1 Terra (openai) and Claude Sonnet 5.5 (aws_anthropic). Each read one self-contained request of revision `54a155a`, about 19,000 characters: the project's rules, spec 016's P-1 and D-1, the draft, the receiver's code and tests, and the game's sender.

**Verdict:** the draft's recommendation did not hold. Both auditors found that a larger limit on sends keeps the loss for players who share an address (T-1, S-3), so the recommendation moved to counting matches, option (b). Every finding was checked by Claude Opus against the code before it was answered, and the spec was revised the same day.

| Id | Severity | Finding | Checked | Answer |
|---|---|---|---|---|
| T-1 | high | The 60 sends are shared by every match from the address, so a match can still lose its result. | Yes, by the arithmetic: three players at one send every 30 seconds fill 60 in 10 minutes | Recommendation (b): the brake counts new keys; Outcome 1 names the case. |
| T-2 | medium | Reserved concurrency bounds simultaneous instances, not environments over 10 minutes; a replaced one resets its counters, so «180» is no bound. | Yes | Outcome 3: the per-IP brake is a soft, per-instance bound; the hard bounds are the web ACL's rate and the per-second brake. |
| T-3 | high | Nothing orders the writes: a delayed earlier version can overwrite the one with the result. | Yes: `index.mjs` writes whatever passes | (b) refuses a version that adds nothing on the same instance; ordering across instances is a named non-goal. |
| T-4 | medium | The trip test's «61st refused» depends on timing and on which instance answers. | Yes: three instances, separate counters, the per-second brake | §4: one send a second, results from codes and log lines, rerun if a new instance started. |
| T-5 | medium | The address map keeps an address past its window until it returns or is evicted. | Yes: `brakes.mjs` filters an address's timestamps only on its own next call | §1 names the fault; §4 prunes both maps on every call; a test. |
| T-6 | medium | Refusal lines carry no key, so acceptance 4 cannot tie a refusal to a match. | Yes: `index.mjs` logs only the reason and `ip=found/none` | §4: refusal lines name the object key (a random UUID, already logged on stores); acceptance 4 rewritten. |
| S-1 | medium | As T-6. | Yes | As T-6. |
| S-2 | medium | As T-4, and the 61 sends share one key, so «stored» can only be read from codes. | Yes | As T-4. |
| S-3 | medium | Players behind one NAT or carrier address share the limit. | Yes | As T-1. |
| S-4 | low | As T-2, plus eviction at 5,000 addresses resets the quota. | Yes | As T-2. |
| S-5 | low | Whether the game retries after a 429 is unchecked; retries would pass 42. | Yes: `post` makes one `fetch`, and its `catch` only warns | §1 says the game never retries. |
