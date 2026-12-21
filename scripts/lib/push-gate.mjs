// What a push carries and what it must pass (spec 012). Pure functions plus
// the git reads both the pre-push hook (scripts/check-push.mjs) and the change
// audit (scripts/audit-change.mjs) share, so they compute the same diff.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'

// Code: a change here needs an audit of its diff by an approved reviewer.
const CODE = [
  /^src\//,
  /^server\//,
  /^scripts\//,
  /^infra\//,
  /^\.githooks\//,
  /^\.github\//,
  /^package\.json$/,
  /^[^/]+\.config\.[cm]?[jt]s$/,
  /^tsconfig[^/]*\.json$/,
  /^index\.html$/,
  /^docker-compose\.ya?ml$/,
]
// The contract and the gates: a change here also names its spec or ADR.
// The gates' tests and data, their libraries, the edge and Lambda functions
// and the stack's context count too (spec 021): otherwise a push could raise
// budget.json or loosen a gate's test without naming a spec.
const MAJOR = [
  /^src\/kernel\//,
  /^server\/auth\//,
  /^server\/appEnv(\.test)?\.ts$/,
  /^infra\/bin\//,
  /^infra\/lib\//,
  /^infra\/scripts\//,
  /^infra\/edge\//,
  /^infra\/lambda\//,
  /^infra\/cdk\.json$/,
  /^infra\/security-headers\.json$/,
  /^infra\/web-acl\.expected\.json$/,
  /^infra\/visit-log-fields\.json$/,
  /^\.githooks\//,
  /^\.github\/workflows\//,
  /^scripts\/check-[^/]+\.mjs$/,
  /^scripts\/audit-[^/]+\.mjs$/,
  /^scripts\/checks\//,
  /^scripts\/lib\//,
  /^eslint\.config\.js$/,
  /^AGENTS\.md$/,
  /^docs\/decisions\//,
]
// Lockfiles change with every dependency update; the audit reads package.json.
// server/admin/world.json is generated data (spec 013, D-10); its generator is audited.
export const AUDIT_EXCLUDE = ['package-lock.json', 'infra/package-lock.json', 'server/admin/world.json']

export function classify(paths) {
  const major = paths.filter((path) => MAJOR.some((rule) => rule.test(path)))
  const code = paths.filter((path) => CODE.some((rule) => rule.test(path)) && !AUDIT_EXCLUDE.includes(path))
  return { level: major.length ? 'large change' : code.length ? 'change' : 'adjustment', code, major }
}

export const SECRET_NAME = /(^|\/)(\.env(?!\.example$)[^/]*|id_(rsa|ed25519|ecdsa)[^/]*|[^/]+\.(pem|key|p12|pfx|kdbx|sqlite|db|dump|sql))$/i
// Secret values, not names: code may say DATABASE_URL, it may not carry a
// password for a host other than this machine.
export const SECRET_VALUE = new RegExp([
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /AKIA[0-9A-Z]{16}/,
  /gh[opsu]_[A-Za-z0-9]{30,}/,
  /github_pat_[A-Za-z0-9_]{30,}/,
  /sk-[A-Za-z0-9_-]{20,}/,
  /[a-z][a-z0-9+.-]*:\/\/[^\s:/@"']+:[^\s@"'/]+@(?!localhost[:/]|127\.0\.0\.1[:/]|\[::1\][:/])/,
].map((pattern) => pattern.source).join('|'))

// Lines added by a unified diff, with the file each belongs to.
export function addedLines(diff) {
  const lines = []
  let file = null
  for (const line of diff.split(/\r?\n/)) {
    if (line.startsWith('+++ ')) file = line === '+++ /dev/null' ? null : line.replace(/^\+\+\+ b\//, '')
    else if (file && line.startsWith('+')) lines.push({ file, text: line.slice(1) })
  }
  return lines
}

export function secretLines(diff) {
  return addedLines(diff).filter(({ text }) => SECRET_VALUE.test(text))
}

export const SPEC_REFERENCE = /\b(spec|ADR)\s+0*\d{1,3}\b/i

export function namesSpec(messages) {
  return messages.some((message) => SPEC_REFERENCE.test(message))
}

export const diffHash = (diff) => createHash('sha256').update(diff).digest('hex').slice(0, 16)

// --- git ---------------------------------------------------------------------

export const ZERO = /^0+$/
export const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).replace(/\n$/, '')
const tryGit = (...args) => {
  try {
    return git(...args)
  } catch {
    return null
  }
}
const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'

// The commit the push builds on: where the local history meets what the
// remote already has for that branch, or its default branch for a new one.
export function pushBase(head, remote = 'origin', remoteRef = '') {
  const branch = remoteRef.replace(/^refs\/heads\//, '')
  for (const ref of [branch && `refs/remotes/${remote}/${branch}`, `refs/remotes/${remote}/HEAD`, `refs/remotes/${remote}/main`].filter(Boolean)) {
    if (tryGit('rev-parse', '--verify', '-q', ref)) {
      const base = tryGit('merge-base', head, ref)
      if (base) return base
    }
  }
  return EMPTY_TREE
}

export function changedPaths(base, head, { includeDeleted = true } = {}) {
  const out = git('diff', '--name-only', '-z', '--no-renames', includeDeleted ? '--diff-filter=ACDMRT' : '--diff-filter=ACMRT', base, head)
  return out.split('\0').filter(Boolean)
}

// Fixed prefixes, so a diff.noprefix or diff.mnemonicPrefix setting cannot
// change the file names addedLines reads.
const DIFF = ['diff', '--no-color', '--no-ext-diff', '--no-renames', '--full-index', '--src-prefix=a/', '--dst-prefix=b/']
export const fullDiff = (base, head) => git(...DIFF, base, head)

export function codeDiff(base, head, codePaths) {
  if (codePaths.length === 0) return ''
  return git('--literal-pathspecs', ...DIFF, base, head, '--', ...codePaths)
}

export function messages(base, head) {
  const range = base === EMPTY_TREE ? head : `${base}..${head}`
  return git('log', '--format=%B%x00', range).split('\0').map((message) => message.trim()).filter(Boolean)
}

// The author and committer of every commit the push adds, as "Name <e-mail>".
export function identities(base, head) {
  const range = base === EMPTY_TREE ? head : `${base}..${head}`
  return [...new Set(git('log', '--format=%an <%ae>%n%cn <%ce>', range).split('\n').filter(Boolean))]
}

// A public repository shows every commit's author and committer. Only GitHub's
// noreply address may sign them (dt-24: 41 commits went out with a personal
// address because the new clone had no identity of its own). GitHub itself
// commits a merge or an edit made on the web as `GitHub <noreply@github.com>`.
const PUBLIC_EMAIL = /<[^<>@\s]+@users\.noreply\.github\.com>$/i
const GITHUB_WEB = 'GitHub <noreply@github.com>'
export function privateIdentities(list) {
  return list.filter((identity) => identity !== GITHUB_WEB && !PUBLIC_EMAIL.test(identity))
}

// Ignore rules apply to the path even when the file was added with --force.
export function ignoredPaths(paths) {
  if (paths.length === 0) return []
  try {
    return execFileSync('git', ['check-ignore', '--no-index', '-z', '--stdin'], { input: paths.join('\0') + '\0', encoding: 'utf8' }).split('\0').filter(Boolean)
  } catch (error) {
    if (error.status === 1) return [] // nothing ignored
    throw error
  }
}

export const DEFAULT_MODELS = ['qwen3.8:27b', 'gemma4:31b']
// A list that names no model (AUDIT_MODELS=',') means the default pair, never no audit.
export const auditModels = () => {
  const named = (process.env.AUDIT_MODELS ?? '').split(',').map((m) => m.trim()).filter(Boolean)
  return named.length ? named : DEFAULT_MODELS
}

// aXet stands in for the local pair (spec 012, D-6): its passes are recorded as
// "axet:<model>" with the model's provider, and two passes by models of two
// providers count as two independent readers. An explicit AUDIT_MODELS list is
// exact and admits no stand-in.
export const AXET_PREFIX = 'axet:'

// A new run replaces the stored run of its model, unless it has no answer and
// the stored one has: a failed rerun never erases an audit of the same diff.
export function mergeRuns(stored, fresh) {
  const runs = [...stored]
  for (const run of fresh) {
    const index = runs.findIndex((old) => old.model === run.model)
    if (index === -1) runs.push(run)
    else if (Array.isArray(run.findings) || !Array.isArray(runs[index].findings)) runs[index] = run
  }
  return runs
}
export function missingAudits(record, models, { standIn = true } = {}) {
  const runs = (record?.models ?? []).filter((run) => Array.isArray(run.findings))
  const missing = models.filter((model) => !runs.some((run) => run.model === model))
  if (missing.length === 0 || !standIn) return missing
  const providers = new Set(runs.filter((run) => run.model.startsWith(AXET_PREFIX) && run.provider).map((run) => run.provider))
  return providers.size >= 2 ? [] : missing
}
