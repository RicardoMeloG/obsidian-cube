// @vitest-environment node
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expect, it } from 'vitest'
import { validCodexReview } from '../lib/codex-review.mjs'

const scope = { base: 'base', rules: 'rules', hash: 'hash', files: ['src/a', 'src/b'] }
const attestation = {
  reviewer: 'Codex', model: 'test', verdict: 'approved', summary: 'test review',
  checks: ['unit tests'], findings: [{ issue: 'test', outcome: 'fixed', evidence: 'unit test' }],
}
it('requires a complete attestation bound to the exact patch and rules', () => {
  const review = { ...scope, ...attestation }
  expect(validCodexReview(review, scope)).toBe(true)
  for (const invalid of [
    { hash: 'old' }, { rules: 'old' }, { base: 'old' }, { files: ['src/a'] }, { files: ['src/b', 'src/b'] },
    { verdict: 'pending' }, { checks: [] }, { checks: [' '] }, { summary: '' }, { reviewer: '' }, { model: null },
    { findings: [null] }, { findings: [{ issue: 'bug', outcome: 'open', evidence: 'see tests' }] },
    { findings: [{ issue: 'test', outcome: 'fixed', evidence: '' }] },
  ]) expect(validCodexReview({ ...review, ...invalid }, scope)).toBe(false)
})

it('checks a synthetic push including a deletion and a move out of code, with no network', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'codex-review-'))
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(GIT_|AUDIT_MODELS)/i.test(key)))
  const git = (...args: string[]) => execFileSync('git', args, { cwd, env, encoding: 'utf8' }).trim()
  const save = (name: string, data: string) => writeFileSync(join(cwd, name), data)
  const audit = (...args: string[]) => spawnSync(process.execPath, [resolve('scripts/audit-change.mjs'), ...args], { cwd, env, encoding: 'utf8' })
  const push = (pin = '') => spawnSync(process.execPath, [resolve('scripts/check-push.mjs')], {
    cwd, env: { ...env, AUDIT_MODELS: pin }, input: 'refs/heads/main ' + git('rev-parse', 'HEAD') + ' refs/heads/main ' + git('rev-parse', 'origin/main'),
  }).status
  try {
    git('init', '-q', '-b', 'main')
    git('config', 'user.email', 'test@users.noreply.github.com')
    git('config', 'user.name', 'Test')
    git('config', 'commit.gpgsign', 'false')
    mkdirSync(join(cwd, 'src'))
    save('src/a', 'first')
    save('src/b', 'second')
    save('src/niño.ts', 'third')
    save('obsolete.key', 'dummy')
    save('AGENTS.md', 'rules')
    git('add', 'src', 'AGENTS.md', 'obsolete.key')
    git('commit', '-qm', 'initial')
    git('update-ref', 'refs/remotes/origin/main', 'HEAD')
    git('mv', 'src/a', 'document.md')
    git('rm', 'src/b', 'src/niño.ts', 'obsolete.key')
    git('commit', '-qm', 'test: spec 028')
    const result = audit('--via=codex')
    expect(result.status).toBe(2)
    const actual = JSON.parse(result.stdout)
    expect(actual.files).toEqual([...scope.files, 'src/niño.ts'])
    expect(push()).toBe(1)
    save('input.json', JSON.stringify({ ...actual, ...attestation }))
    expect(audit('--review=input.json').status).toBe(0)
    expect(push()).toBe(0)
    expect(push('pinned')).toBe(1)
    save('AGENTS.md', 'revised')
    git('commit', '-qam', 'docs: spec 028')
    expect(push()).toBe(1)
    expect(audit('--review=input.json').status).not.toBe(0)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 30000)
