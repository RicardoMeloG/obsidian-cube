// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { backup } from '../backup-content.mjs'

// No network or database. Even a mistaken URL cannot pick a non-file transport.
function git(cwd: string, ...args: string[]) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
}

let dir: string
let source: string
let clone: string
let remote: string

function client() {
  return {
    connect: vi.fn(async () => {}),
    query: vi.fn(async (sql: string) => ({
      rows: sql.includes('content_drafts') ? [{ doc_id: 'site.es', data: { name: 'fixture' } }] : [],
    })),
    end: vi.fn(async () => {}),
  }
}

beforeEach(() => {
  vi.stubEnv('GIT_ALLOW_PROTOCOL', 'file')
  vi.stubEnv('GIT_CONFIG_GLOBAL', process.platform === 'win32' ? 'NUL' : '/dev/null')
  vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1')
  const scratch = join(process.cwd(), 'node_modules/.tmp')
  mkdirSync(scratch, { recursive: true })
  dir = mkdtempSync(join(scratch, 'backup-test-'))
  source = join(dir, 'source')
  clone = join(dir, 'clone')
  remote = join(dir, 'remote')
  git(dir, 'init', '--quiet', '--bare', remote)
  git(dir, 'init', '--quiet', source)
  git(dir, 'init', '--quiet', '-b', 'main', clone)
  git(clone, 'config', 'user.email', 'fixture@example.com')
  git(clone, 'config', 'user.name', 'Fixture')
  git(clone, 'remote', 'add', 'origin', remote)
  mkdirSync(join(source, 'private'))
})

afterEach(() => {
  vi.unstubAllEnvs()
  rmSync(dir, { recursive: true, force: true })
})

it('preserves the previous drafts and commit when the second query fails', { timeout: 20000 }, async () => {
  await backup(source, clone, client(), false)
  const head = git(clone, 'rev-parse', 'HEAD')
  const db = client()
  db.query.mockResolvedValueOnce({ rows: [] }).mockRejectedValueOnce(new Error('offline'))
  await expect(backup(source, clone, db, false)).rejects.toThrow('offline')
  expect(db.end).toHaveBeenCalled()
  expect(readFileSync(join(clone, 'db/drafts/site.es.json'), 'utf8')).toContain('fixture')
  expect(git(clone, 'rev-parse', 'HEAD')).toBe(head)
  expect(git(clone, 'status', '--porcelain')).toBe('')
})

it('refuses local edits before exporting and never cleans them', { timeout: 20000 }, async () => {
  const db = client()
  writeFileSync(join(clone, 'note'), 'keep')
  await expect(backup(source, clone, db, false)).rejects.toThrow('local changes')
  expect(db.connect).not.toHaveBeenCalled()
  expect(readFileSync(join(clone, 'note'), 'utf8')).toBe('keep')
})

it('refuses a sensitive file without changing the clone', { timeout: 20000 }, async () => {
  writeFileSync(join(source, 'private', '.env'), 'fixture')
  await expect(backup(source, clone, client(), false)).rejects.toThrow('refusing to commit')
  expect(git(clone, 'status', '--porcelain')).toBe('')
  expect(git(clone, 'branch', '--list')).toBe('')
})

it('retries a failed push even if the snapshot is unchanged', { timeout: 20000 }, async () => {
  git(clone, 'remote', 'set-url', 'origin', join(dir, 'missing'))
  await expect(backup(source, clone, client(), true)).rejects.toThrow('push')
  const head = git(clone, 'rev-parse', 'HEAD')
  git(clone, 'remote', 'set-url', 'origin', remote)
  await backup(source, clone, client(), true)
  expect(git(remote, 'rev-parse', 'refs/heads/main')).toBe(head)
})

it('fast-forwards a complete second export while preserving immutable history', { timeout: 20000 }, async () => {
  await backup(source, clone, client(), false)
  const first = git(clone, 'rev-parse', 'HEAD')
  const db = client()
  db.query.mockResolvedValueOnce({ rows: [] })
  writeFileSync(join(source, 'private', 'note'), 'second')
  await backup(source, clone, db, false)
  expect(git(clone, 'rev-parse', 'HEAD^')).toBe(first)
  expect(git(clone, 'ls-files', 'db/drafts')).toBe('')
  expect(readFileSync(join(clone, 'private/note'), 'utf8')).toBe('second')
})

it('refuses any public push URL across SSH and HTTPS aliases, even after a private URL', { timeout: 20000 }, async () => {
  git(source, 'remote', 'add', 'upstream', 'https://github.com/Owner/Project.git')
  git(clone, 'remote', 'set-url', '--add', '--push', 'origin', join(dir, 'private path'))
  git(clone, 'remote', 'set-url', '--add', '--push', 'origin', 'git' + '@github.com:owner/PROJECT')
  const db = client()
  await expect(backup(source, clone, db, false)).rejects.toThrow('public repository')
  expect(db.connect).not.toHaveBeenCalled()
  git(clone, 'config', '--replace-all', 'remote.origin.pushurl', 'ssh://github.com/OWNER/project.git/')
  await expect(backup(source, clone, db, false)).rejects.toThrow('public repository')
})

it('distinguishes full local remote paths sharing the same first word', { timeout: 20000 }, async () => {
  git(source, 'remote', 'add', 'public', join(dir, 'repo public'))
  git(clone, 'remote', 'set-url', 'origin', join(dir, 'repo private'))
  const db = client()
  await backup(source, clone, db, false)
  expect(db.connect).toHaveBeenCalledOnce()
})
