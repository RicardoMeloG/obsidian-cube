// Spec 028. A local review attestation, separate from provider runs.
// Both the import and the hook recompute the scope from Git.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { git } from './push-gate.mjs'

export function codexScope(base, head, hash, files) {
  const rules = git('rev-parse', head + ':AGENTS.md')
  return { base, hash, rules, files }
}

export const codexPath = hash => 'audit-runs/codex-' + hash + '.json'
const text = value => typeof value === 'string' && value.trim().length > 0

export function validCodexReview(review, scope) {
  return Boolean(review && review.base === scope.base && review.hash === scope.hash &&
    review.rules === scope.rules && scope.files.length > 0 && Array.isArray(review.files) &&
    review.files.length === scope.files.length && scope.files.every((file, i) => review.files[i] === file) &&
    review.reviewer === 'Codex' && text(review.model) && review.verdict === 'approved' &&
    text(review.summary) && Array.isArray(review.checks) && review.checks.length && review.checks.every(text) &&
    Array.isArray(review.findings) && review.findings.every(item => text(item?.issue) &&
      ['fixed', 'accepted', 'dismissed'].includes(item.outcome) && text(item.evidence)))
}

export function codexAudit(scope, input) {
  if (process.env.AUDIT_MODELS) throw new Error('Explicit AUDIT_MODELS requires the named reviewers')
  if (!input) {
    console.log(JSON.stringify(scope, null, 2))
    console.error('Scope only. Review the diff and AGENTS.md in Codex, then import with --review=<file> (spec 028).')
    process.exitCode = 2
    return
  }
  const review = JSON.parse(readFileSync(input, 'utf8'))
  if (!validCodexReview(review, scope)) throw new Error('Incomplete, unresolved or stale Codex review (spec 028)')
  mkdirSync('audit-runs', { recursive: true })
  const path = codexPath(scope.hash)
  writeFileSync(path, JSON.stringify({ ...review, recordedAt: new Date().toISOString() }, null, 2) + '\n')
  console.log('Recorded ' + path)
}
