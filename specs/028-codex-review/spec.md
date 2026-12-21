# 028 · Codex change review

The owner authorizes one capable Codex reviewer for an exact code diff. The current push gate accepts only the older local pair or two aXet providers. Keep both existing workflows and explicit AUDIT_MODELS pins. Never call a model service in Codex mode.

1. Generate a local scope from the same merge base, sorted code paths and patch as the hook. Include deletions and both sides of moves. Review the diff and rules in Codex.
2. Import a separate, manually attested JSON review. Require a matching base, diff hash and complete ordered file list, named Codex model, summary, checks and closed outcomes with evidence. Refuse malformed, stale, unresolved or incomplete reviews. Scope creation must never count as approval.
3. Keep the record in ignored audit-runs. Verify it again at push. This trust model is local like the existing gate. It cannot authenticate who authored a review. All privacy, identity, spec and secret checks remain independent.
4. Test rejection paths and verify a local synthetic push without changing branch history. Re-review after changing code.

## Independent review and revision

An independent Codex reviewer identified missing negative cases for deletions, cross-category moves, duplicate files and empty evidence. The revised gate also binds the AGENTS.md blob and requires a global approved verdict. The explicit model list still takes priority.

## Operator workflow

Run `npm run audit:change -- --branch=main` on committed changes. Exit 2 prints scope only. Review that diff and the rules in Codex. Copy the emitted base, hash, rules and ordered files into a private JSON object. Add reviewer (Codex), model, verdict (approved only after review), summary, checks (non-empty strings) and findings. Each finding needs issue, outcome (fixed, dismissed or explicitly accepted) and evidence. An empty findings array is valid after verification. Do not accept unresolved blockers. Run `npm run audit:change -- --branch=main --review=private/review.json`. No provider is contacted. Optional legacy modes require explicit --via=local or --via=axet and owner authorization.
