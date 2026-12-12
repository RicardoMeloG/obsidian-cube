# 026: The Match-Log Brake Counts What a Match Sends

**Status:** draft (2026-12-12); awaiting its audit, then the owner's decision. A large change: it changes a Lambda function of the infrastructure (`infra/lambda/match-log/`) and its tests (`scripts/checks/`).
**Builds on:** spec 015 (the match-log receiver), spec 016 (P-1 and decision D-1: the per-IP brake the owner asked for on 2026-11-21), spec 014 (the web ACL's rate rule), spec 013 E-03 (the viewer's address is never written). Pending item dt-66 of the owner's panel.

## 1. Problem

The receiver loses the end of long matches. Iron Bastion sends the whole match log, every time under the same key (`clave`), each time a wave ends, once when the match ends, and once more when the player restarts (`src/app/match-recorder.js` in the game: `save()` on `wave-ended`, `game-ended` and `restart`). Each send overwrites the object of the one before, so the last one that arrives is the match. A match has at most 40 waves (`validateLog`: `oleadas.length <= 40`), so at most 42 sends.

The per-IP brake (`infra/lambda/match-log/brakes.mjs`, spec 016 D-1) counts each send as one log and allows `PER_IP_LIMIT = 10` in `PER_IP_WINDOW_MS = 10 min`. Its comment states the assumption that broke: «A real match sends one or two».

Evidence, from the receiver's CloudWatch logs and the bucket on 2026-12-12 (dt-66):
- 86 stored sends were five matches; 16 sends were refused with 429.
- One match on 2026-11-27 lost its last four minutes. Its last stored version is from 23:47:30 UTC, and the five sends after it, up to 23:51:51, got «too many logs from this address».
- Two matches on 2026-11-29 hit the brake too; it released before their end, so their last version was stored.

Waves took 20 to 40 seconds in those matches.

## 2. Outcome

1. A match of any length, played by one person, stores its last version, the result included.
2. A sender who floods the receiver is still refused, and the bounds of spec 016 still hold:
   - the web ACL's 300 requests in 5 minutes per IP;
   - `PER_SECOND = 5` writes a second per instance, with reserved concurrency 3.
3. The viewer's address is still kept only in the instance's memory, for the window, and never written.

## 3. Options

**(a) A limit from the game's own bound.** `PER_IP_LIMIT` goes from 10 to 60 in the same 10 minutes. A full match is at most 42 sends; 60 leaves room for a lost match and a restart in the same window, or for waves shorter than any measured (one send every 10 seconds for 10 minutes). One constant and its tests change; the brake's logic stays.
- *Flood bound:* 60 writes per IP per instance in 10 minutes, at most 180 with three instances. The web ACL lets one IP through only 600 requests in 10 minutes, and the per-second brake still caps every instance at 5 writes a second, whatever the addresses.
- *Cost of a flood from one IP:* at most 180 S3 writes in 10 minutes, a fraction of a cent.

**(b) Count matches, not sends.** Per IP, at most 10 new keys in 10 minutes. A key the instance already stored is updated only when the log grows: more waves than the stored version, or a result it did not have. That bounds a key at 41 writes without a counter.
- *Cost:* the instance keeps a second bounded map, key → waves stored and result seen, and the brake reads the parsed log.
- *Instances:* an update that lands on another instance is a new key there, so it counts towards that instance's 10.
- *Gain:* more precise than (a), with the same flood bounds.

**(c) Send only at the end.** The game sends once, on `game-ended` or `restart`. It loses the match when the tab closes before the end, which the per-wave sends exist to prevent. It also changes another repository and its release.

**Recommended: (a).** The game's 42-send bound comes from the receiver's own schema, the change is one constant with tests, and the flood bounds that matter (the web ACL's rate and the per-second brake) do not change. (b) earns its extra state only if a legitimate pattern beyond 60 sends in 10 minutes ever shows up in the logs.

## 4. Design for (a)

- `infra/lambda/match-log/brakes.mjs`: `PER_IP_LIMIT = 60`. The comment says what a match sends (up to 42: one per wave, the end, a restart) and why 60.
- `specs/016-layered-security/spec.md`, D-1: a dated note that the limit is 60 since this spec, with the reason.
- `scripts/checks/matchLogBrakes.test.ts`:
  - the existing tests keep reading `PER_IP_LIMIT`;
  - a new test replays a 40-wave match from one address, one send every 10 seconds plus the end and a restart, and every send passes;
  - the 61st send in a window is refused.
- Deploy: the infrastructure stack with the receiver, from the owner's machine with the SSO role, as spec 015 does; the function's code changes, nothing else.
- Trip test after the deploy (spec 016, P-3 style): 61 sends with one key from one machine; the first 60 store, the 61st answers 429 with `Retry-After`; then the test objects are deleted.

## 5. Non-goals

- Changing the game's send cadence, or the per-second brake.
- Recovering the four minutes lost on 2026-11-27: the refused sends were never stored.
- A store shared by the instances (DynamoDB or similar): spec 016 rejected it for P-1, and the bounds above do not need it.

## 6. Decisions for the owner

- **D-1. How the brake counts.** (a) 60 sends per IP in 10 minutes; (b) matches, not sends; (c) the game sends only at the end. Recommended: (a).

## 7. Acceptance

1. `matchLogBrakes.test.ts` passes, with the full-match replay and the refused 61st send.
2. The infrastructure CI job (CDK synth, `npm audit`) is green.
3. After the deploy, the trip test of §4 gives 60 stored and the 61st refused, and its objects are deleted.
4. In the first week after the deploy, the receiver's logs show no «too many logs from this address» for a match that is still sending (checked by hand in CloudWatch, as dt-66 was found).

## 8. Files

`infra/lambda/match-log/brakes.mjs`, `scripts/checks/matchLogBrakes.test.ts`, `specs/016-layered-security/spec.md` (D-1's note), `specs/README.md`. `docs/architecture.md` does not name the limit and stays as it is.

## 9. Estimate

Under an hour of build and tests, plus the change audit, the owner's deploy and the trip test.
