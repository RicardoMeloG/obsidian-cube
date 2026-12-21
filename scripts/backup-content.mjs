// Backs up what exists only on this machine to a separate private git
// repository: the published private content, its images, the admin's drafts
// and versions from Postgres, and the local notes in private/. Secrets never
// go: not .env, not the admin users table (password hash, TOTP secret).
//
//   npm run backup:content                 # export, commit and push
//   npm run backup:content -- --no-push    # export and commit only
//
// The target is CONTENT_BACKUP_DIR (in .env or the environment), a clone of
// the private repository; it defaults to ../obsidian-cube-content.
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import pg from 'pg'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function loadEnv() {
  const file = join(ROOT, '.env')
  if (!existsSync(file)) return
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([\w.]+)\s*=\s*(.*)\s*$/)
    if (match && !(match[1] in process.env)) process.env[match[1]] = match[2].replace(/^["']|["']$/g, '')
  }
}

function git(cwd, ...args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim()
  } catch (cause) {
    // Transport diagnostics can contain the origin URL and credentials.
    throw new Error('git ' + args[0] + ' failed in ' + cwd, { cause })
  }
}

// No secret may reach the repository, whatever the content says. Every
// file is read except images; key and environment files are refused by name.
const SECRET = new RegExp([
  /SESSION_SECRET|ADMIN_PASSWORD|DATABASE_URL|password_hash|totp_secret/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|gh[opsu]_[A-Za-z0-9]{30,}|sk-[A-Za-z0-9_-]{20,}/,
  /[a-z][a-z0-9+.-]*:\/\/[^\s:/@"]+:[^\s@"/]+@/, // a URL with user and password
].map((pattern) => pattern.source).join('|'))
const SECRET_NAME = /^\.env|\.(pem|key|p12|pfx|kdbx|sqlite|db|dump|sql)$|^id_(rsa|ed25519|ecdsa)/i
const IMAGE = /\.(webp|png|jpe?g|gif|avif)$/i
function walk(target, dir = target) {
  for (const entry of readdirSync(dir)) {
    if (entry === '.git' && dir === target) continue
    if (entry.toLowerCase() === '.git') throw new Error('Nested repositories are not backup data')
    const path = join(dir, entry)
    const stat = lstatSync(path)
    if (stat.isSymbolicLink()) throw new Error(`refusing to commit ${relative(target, path)}: a symbolic link`)
    if (stat.isDirectory()) walk(target, path)
    else if (SECRET_NAME.test(entry)) throw new Error(`refusing to commit ${relative(target, path)}: a key, database or environment file`)
    else if (!IMAGE.test(entry) && SECRET.test(readFileSync(path, 'latin1'))) {
      throw new Error(`refusing to commit ${relative(target, path)}: it looks like a secret`)
    }
  }
}

async function prepare(root, target, client) {
  // 1. Files: the private content documents, their images and the local notes.
  const FILES = ['site.en.json', 'site.es.json', 'visual.json', 'profile.en.json', 'profile.es.json', 'detail.en.json', 'detail.es.json']
  mkdirSync(join(target, 'content'), { recursive: true })
  for (const name of FILES) {
    const source = join(root, 'public/content', name)
    if (existsSync(source) && !lstatSync(source).isSymbolicLink()) cpSync(source, join(target, 'content', name))
  }
  for (const [from, to] of [['public/content/media', 'content/media'], ['private', 'private']]) {
    const source = join(root, from)
    // A missing source leaves the last backup in place instead of erasing it.
    if (!existsSync(source) || lstatSync(source).isSymbolicLink()) continue
    rmSync(join(target, to), { recursive: true, force: true })
    // Symbolic links are skipped, so a link cannot pull files from outside.
    cpSync(source, join(target, to), { recursive: true, filter: (path) => !lstatSync(path).isSymbolicLink() })
  }

  // 2. The admin's database: drafts (current state) and versions (append-only).
  // admin_users is never read.
  // A document id becomes a file name: only plain names, never a path.
  const DOC_ID = /^[\w.-]+$/
  const safeId = (id) => {
    if (!DOC_ID.test(id) || id.startsWith('.')) throw new Error(`unexpected document id ${JSON.stringify(id)}`)
    return id
  }
  let drafts = 0
  let versions = 0
  try {
    await client.connect()
    const draftDir = join(target, 'db/drafts')
    rmSync(draftDir, { recursive: true, force: true })
    mkdirSync(draftDir, { recursive: true })
    for (const row of (await client.query('SELECT doc_id, data, updated_at FROM content_drafts ORDER BY doc_id')).rows) {
      writeFileSync(join(draftDir, `${safeId(row.doc_id)}.json`), JSON.stringify({ updatedAt: row.updated_at, data: row.data }, null, 2) + '\n')
      drafts += 1
    }
    for (const row of (await client.query('SELECT id, doc_id, data, published_at FROM content_versions ORDER BY id')).rows) {
      const dir = join(target, 'db/versions', safeId(row.doc_id))
      mkdirSync(dir, { recursive: true })
      if (!/^\d+$/.test(String(row.id))) throw new Error('unexpected version id')
      const file = join(dir, `${String(row.id).padStart(6, '0')}.json`)
      if (!existsSync(file)) {
        writeFileSync(file, JSON.stringify({ publishedAt: row.published_at, data: row.data }, null, 2) + '\n')
        versions += 1
      }
    }
  } finally {
    await client.end().catch(() => {})
  }
  walk(target)
  return { drafts, versions }
}

function checkClean(target) {
  if (git(target, 'status', '--porcelain', '--untracked-files=all')) {
    throw new Error('Backup clone has local changes. Save them before retrying.')
  }
}

// Compare GitHub repositories by owner/name across HTTPS, SSH and scp syntax.
// Keep other transports verbatim, including embedded spaces in local paths.
function repositoryId(address) {
  const scp = address.match(/^(?:[^@/:]+@)?((?:ssh\.)?github\.com):(.+)$/i)
  const url = scp ? new URL('ssh://' + scp[1] + '/' + scp[2])
    : /^[a-z][\w+.-]*:\/\//i.test(address) ? new URL(address) : null
  if (!url || !/^(?:ssh\.)?github\.com\.?$/i.test(url.hostname)) return address
  const path = decodeURIComponent(url.pathname).toLowerCase().replace(/\/+/g, '/').replace(/\/$/, '').replace(/\.git$/, '')
  return 'github.com' + path
}

function remotesOf(cwd) {
  return git(cwd, 'remote').split(/\r?\n/).filter(Boolean).flatMap((name) => {
    const urls = (...args) => git(cwd, 'remote', 'get-url', '--all', ...args, name).split(/\r?\n/)
    return [...urls(), ...urls('--push')].map(repositoryId)
  })
}

export async function backup(root, target, client, push) {
  if (!existsSync(join(target, '.git'))) throw new Error(`${target} is not a git clone of the private backup repository`)
  // Every remote of the target must differ from every remote of this public
  // repository, whatever they are called.
  const targetRemotes = remotesOf(target)
  const publicRemotes = new Set(remotesOf(root))
  if (targetRemotes.length === 0) throw new Error(`${target} has no remote to push to`)
  if (targetRemotes.some((url) => publicRemotes.has(url))) throw new Error('the backup target points at the public repository')
  git(target, 'remote', 'get-url', 'origin')
  checkClean(target)
  const branch = git(target, 'symbolic-ref', 'HEAD')
  const head = () => git(target, 'rev-parse', '--verify', '--quiet', 'HEAD')
  const hasCommit = () => git(target, 'for-each-ref', '--format=%(refname)', branch).split('\n').includes(branch)
  const previous = hasCommit() ? head() : null
  // An empty initial tree lets a freshly cloned repository use the same
  // detached worktree path. Its branch remains unborn until the merge.
  const initial = previous ?? git(target, 'commit-tree', git(target, 'write-tree'), '-m', 'Initialize private backup')
  const temp = mkdtempSync(join(dirname(target), '.backup-'))
  const stage = join(temp, 'snapshot')
  let attached = false
  try {
    git(target, 'worktree', 'add', '--quiet', '--detach', stage, initial)
    attached = true
    // Reject links in the old snapshot before writing through any path.
    walk(stage)
    const { drafts, versions } = await prepare(root, stage, client)
    git(stage, 'add', '-A')
    checkClean(target)
    if (git(target, 'symbolic-ref', 'HEAD') !== branch || (hasCommit() ? head() : null) !== previous) {
      throw new Error('Backup branch moved during export')
    }
    if (git(stage, 'status', '--porcelain')) {
      const stamp = new Date().toISOString().replace('T', ' ').slice(0, 16)
      git(stage, 'commit', '-q', '-m', 'backup: ' + stamp + ' (' + drafts + ' drafts, ' + versions + ' new versions)')
      git(target, 'merge', '--ff-only', '--no-overwrite-ignore', '--quiet', git(stage, 'rev-parse', 'HEAD'))
    }
  } finally {
    if (attached) git(target, 'worktree', 'remove', '--force', stage)
    rmSync(temp, { recursive: true, force: true })
  }
  // A previous push may have failed even when the export was unchanged.
  if (push) git(target, 'push', '-q', 'origin', branch)
}

if (import.meta.main) {
  loadEnv()
  const target = resolve(ROOT, process.env.CONTENT_BACKUP_DIR || '../obsidian-cube-content')
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
  const push = !process.argv.includes('--no-push')
  try {
    await backup(ROOT, target, client, push)
    console.log('backup:content: snapshot ready' + (push ? ' and pushed' : ''))
  } catch (error) {
    console.error('backup:content:', error.message)
    process.exitCode = 1
  }
}
