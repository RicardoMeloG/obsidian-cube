# 026: The Match-Log Brake Counts Matches, Not Sends

**Status:** draft (2026-12-12), revised after its first audit the same day (`audit-1.md`, aXet with GPT-6.1 Terra and Claude Sonnet 5.5); accepted by the owner the same day with option (b) (D-1). Built, merged (PR #5) and deployed on 2026-12-12: `cdk deploy` of the site stack from the owner's machine, which changed only the function's code. The trip test of §4 ran the same day from one machine at one send a second, all served by one instance: the 40 growing versions and the result stored (204), the repeat refused with 409, nine more new matches stored and the 11th refused with 429 and `Retry-After`, each read from the status code and from the function's log line; its objects were deleted (acceptance 3). Acceptance 4, a week of the receiver's logs, is due on 2026-12-19. A large change: it changes a Lambda function of the infrastructure (`infra/lambda/match-log/`) and its tests (`scripts/checks/`).
**Builds on:** spec 015 (the match-log receiver), spec 016 (P-1 and decision D-1: the per-IP brake the owner asked for on 2026-11-21), spec 014 (the web ACL's rate rule), spec 013 E-03 (the viewer's address is never written). Pending item dt-66 of the owner's panel.

## 1. Problem

The receiver loses the end of long matches.
- **How the game sends.** Iron Bastion sends the whole match log, every time under the same key (`clave`), at three moments (`src/app/match-recorder.js` in the game: `save()` on `wave-ended`, `game-ended` and `restart`):
  - each time a wave ends;
  - once when the match ends;
  - once more when the player restarts.
- **Each send replaces the last.** It overwrites the object of the send before, so the last one stored is the match.
- **At most 42 sends a match.** A match has at most 40 waves (`validateLog`: `oleadas.length <= 40`). The game never retries a send: `post` makes one `fetch`, and its `catch` only warns in the console.

The per-IP brake (`infra/lambda/match-log/brakes.mjs`, spec 016 D-1) counts each send as one log and allows `PER_IP_LIMIT = 10` in `PER_IP_WINDOW_MS = 10 min`. Its comment states the assumption that broke: «A real match sends one or two».

Evidence, from the receiver's CloudWatch logs and the bucket on 2026-12-12 (dt-66):
- 86 stored sends were five matches; 16 sends were refused with 429.
- One match on 2026-11-27 lost its last four minutes. Its last stored version is from 23:47:30 UTC, and the five sends after it, up to 23:51:51, got «too many logs from this address».
- Two matches on 2026-11-29 hit the brake too; it released before their end, so their last version was stored.

Waves took 20 to 40 seconds in those matches.

A second fault, found by the audit: the per-IP map keeps an address past its window until that address comes back or the map is full. Expired timestamps are dropped only when the same IP sends again. Spec 013 E-03 and spec 016 D-1 say the address lives only for the window.

## 2. Outcome

1. A match stores its last version, the result included, however long it runs. This holds also when several people play behind one address (a mobile carrier's shared address, a classroom), up to 10 new matches from that address in 10 minutes.
2. A stale version that arrives after a newer one of the same match does not overwrite it, when both reach the same instance.
3. A sender who floods the receiver is still refused. The hard bounds of spec 016 do not change:
   - the web ACL's 300 requests in 5 minutes per IP;
   - `PER_SECOND = 5` writes a second per instance, with reserved concurrency 3.

   The per-IP brake stays a soft, per-instance bound, as spec 016 D-1 accepted. Lambda can replace an instance, and a new one starts with empty counters.
4. The viewer's address leaves the instance's memory when its window ends, and is never written.

## 3. Options

**(a) A larger limit on sends.** `PER_IP_LIMIT` goes from 10 to 60 in the same 10 minutes: one constant and its tests.
- *Gain:* the simplest change, and it covers one person's match with room to spare.
- *What it leaves:* several players behind one address share the 60. At one send every 30 seconds, three players fill it, so the loss returns. A stale version can still overwrite a newer one.

**(b) Count matches, not sends.**
- *Per IP:* at most 10 new keys in 10 minutes. A new key is one this instance has not stored yet.
- *Known keys:* a key the instance already stored is written again only when the log grows: more waves than the stored version, or the result. A match whose result is stored is over, and nothing replaces it.
- *Nothing new:* a send that adds nothing (the restart's repeat, a stale version) is answered 409 «nothing new in this version» and not written.
- *Gain:* a match is bounded at 41 writes without a counter. Players behind one address are counted by their matches. The same rule keeps a stale version from overwriting a newer one on the same instance.
- *Cost:* a second bounded map in the instance, key → waves stored and result seen, and about thirty lines with their tests. An update that lands on another instance is a new key there: it counts towards that instance's 10, and the ordering guard does not cross instances.

**(c) Send only at the end.** The game sends once, on `game-ended` or `restart`. It loses the match when the tab closes before the end, which the per-wave sends exist to prevent. It also changes another repository and its release.

**Recommended: (b).** The audit showed that (a) keeps the loss for players who share an address, which is common on mobile networks. (b) fixes that and the stale overwrite with the same flood bounds, for about thirty lines.

## 4. Design for (b)

- **The brake** (`infra/lambda/match-log/brakes.mjs`) takes the key, the waves and whether the log has a result, besides the address and the time.
  - Order: the per-second brake first, then the known-key rule, then the per-IP limit on new keys.
  - The per-IP limit stays `PER_IP_LIMIT = 10` in `PER_IP_WINDOW_MS`, now counting new keys. Its comment says what a match sends and why it counts keys.
  - A key, and the new match it counts against its address, are remembered only after its write to S3 succeeded (`stored`). A failed write costs no slot and leaves the same version welcome again, which lets the restart's repeat store a result whose first write failed (found by the change audit). A result is accepted with at least the waves stored.
  - The key map holds at most `MAX_TRACKED_KEYS = 5000`, and a key leaves it two hours after its last write. A match that outlives that, or a key pushed out, counts as new once more.
- **Pruning** (Outcome 4). On every call the brake drops, from the oldest entries of the address map, every address whose last timestamp is past the window, and every key older than two hours. Both maps keep their entries in order of last use, so the sweep stops at the first live entry.
- **The handler** (`index.mjs`) passes `oleadas.length` and `resultado != null` from the validated log. Its log lines name the object key on refusals as on stores: `refused 409 nothing new in this version partidas/<day>/<key>.json ip=found`. The key is the match's random UUID, already logged on every store; the address is still never logged.
- **Spec 016**, D-1: a dated note that the per-IP brake counts matches since this spec, with the reason.
- **Tests** (`scripts/checks/matchLogBrakes.test.ts`):
  - a 40-wave match from one address, one send every 10 seconds plus the end and a restart: every growing send passes, the restart's repeat answers 409;
  - four players behind one address, one send every 30 seconds each, all pass;
  - an 11th new key from one address in the window is refused with 429 and `Retry-After`;
  - a stale version after a newer one answers 409;
  - an address past its window, and a key past two hours, leave the maps on the next call, whoever makes it;
  - the per-second brake still refuses past 5 a second, whatever the keys.
- **Deploy:** the infrastructure stack with the receiver, from the owner's machine with the SSO role, as spec 015 does; only the function's code changes.
- **Trip test after the deploy** (spec 016, P-3 style), from one machine, one send a second, so the per-second brake never answers. Each result is read from the status code and from the function's log line, which names the key:
  - one key with 40 growing versions, then the result: every send is stored (204);
  - the same version again: 409;
  - ten new keys stored, the 11th refused with 429.

  If the 11th passes and the log shows a new instance starting in between, the test runs again. Its objects are deleted afterwards.

## 5. Non-goals

- Changing the game's send cadence, or the per-second brake.
- Recovering the four minutes lost on 2026-11-27: the refused sends were never stored.
- A store shared by the instances (DynamoDB or similar): spec 016 rejected it for P-1, and the bounds above do not need it.
- The actions taken between the last wave's end and a restart in the middle of a match: that send adds no wave and no result, so (b) answers 409 and they are not stored. Counting longer action lists as growth would lift the bound of 41 writes to thousands.
- Ordering across instances: a stale version that lands on another instance can still overwrite. S3 cannot tell which version is newer without reading the object, and every check would cost a read.

## 6. Decisions for the owner

- **D-1. How the brake counts.** (a) 60 sends per IP in 10 minutes; (b) matches, not sends, with the stale-version guard; (c) the game sends only at the end. Recommended: (b). **Taken by the owner on 2026-12-12: (b).**

## 7. Acceptance

1. `matchLogBrakes.test.ts` passes with the cases of §4, and the full suite is green.
2. The infrastructure CI job (CDK synth, `npm audit`) is green.
3. After the deploy, the trip test of §4 gives the expected codes, and its objects are deleted.
4. In the first week after the deploy, the receiver's logs show no 429 for a key that has a stored line before it. Found by hand in CloudWatch, as dt-66 was; the key in every refusal line makes it measurable.

## 8. Files

- `infra/lambda/match-log/brakes.mjs` and `index.mjs`;
- `scripts/checks/matchLogBrakes.test.ts`;
- `specs/016-layered-security/spec.md` (D-1's note);
- `specs/README.md`.

`docs/architecture.md` does not name the limit and stays as it is.

## 9. Estimate

About an hour and a half of build and tests, plus the change audit, the owner's deploy and the trip test.
