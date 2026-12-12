// aXet as the change auditor (spec 012, D-6). aXet is a VS Code agent with free
// models and no API. A bridge outside this repository (AXET_BRIDGE in .env)
// opens dedicated VS Code instances (AXET_INSTANCES), each signed in with its
// own model, hands each the request and reports what it answered and which
// model answered. Each instance reads the request in its own clean worktree of
// this repository at the audited commit (AXET_WORKTREES), so it can read the
// code around the diff and never sees the working folder's private files.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { AXET_PREFIX, git } from './push-gate.mjs'

export const axetInstances = (list = process.env.AXET_INSTANCES) => (list ?? '').split(',').map((name) => name.trim()).filter(Boolean)

// Everything the auditor needs is in the request, as for the local models. One
// read and one answer also keep clear of the tool calls some aXet models garble.
export const AXET_RULES = `Everything you need is in this file. Do not open or search any other file, do not run commands, do not create or edit files, and do not use the browser or MCP tools. After reading this file, answer with attempt_completion: its result is ONLY the JSON asked for below.

`

// The file prepareWorktree writes: a folder without it was not made for audits.
const SENTINEL = '.axetpluginenv'
const SENTINEL_TEXT = 'AXET_GRAPHIFY_DISABLED=1\nAXET_RTK_DISABLED=1\n'

// A linked worktree of this repository whose top folder is `folder` itself: a
// plain folder inside a worktree, the main working folder or another
// repository's worktree never qualifies.
const same = (a, b) => resolve(a).toLowerCase() === resolve(b).toLowerCase()
export function isOwnLinkedWorktree(folder, porcelain, toplevel) {
  const listed = porcelain.split(/\r?\n/).filter((line) => line.startsWith('worktree ')).map((line) => line.slice('worktree '.length))
  return listed.slice(1).some((path) => same(path, folder)) && same(toplevel, folder)
}

// A clean checkout of `head` for one instance. An existing folder is reset and
// cleaned only if it is one of this repository's linked worktrees and carries
// the sentinel an audit left there, so a worktree made for other work is never
// wiped.
export function prepareWorktree(name, head, root = process.env.AXET_WORKTREES) {
  if (!root) throw new Error('AXET_WORKTREES (in .env) must name the folder that holds the aXet worktrees')
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) throw new Error(`aXet instance names are lowercase letters, digits and dashes: ${name}`)
  const folder = resolve(root, `axet-${name}`)
  if (!existsSync(folder)) git('worktree', 'add', '--detach', folder, head)
  else {
    if (!isOwnLinkedWorktree(folder, git('worktree', 'list', '--porcelain'), git('-C', folder, 'rev-parse', '--show-toplevel'))) {
      throw new Error(`${folder} is not a linked worktree of this repository; move it away`)
    }
    if (!existsSync(join(folder, SENTINEL)) || readFileSync(join(folder, SENTINEL), 'utf8') !== SENTINEL_TEXT) {
      throw new Error(`${folder} was not made for aXet audits (no ${SENTINEL}); move it away`)
    }
    git('-C', folder, 'checkout', '--detach', '--force', head)
    git('-C', folder, 'clean', '-fdx', '--quiet', '-e', SENTINEL)
  }
  // aXet's token savers rewrite what it reads; an audit wants the plain files.
  writeFileSync(join(folder, SENTINEL), SENTINEL_TEXT)
  mkdirSync(join(folder, '.axet-audit'), { recursive: true })
  return folder
}

// The bridge prints one JSON line on stdout and its progress on stderr.
function bridge(args) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [process.env.AXET_BRIDGE, ...args], { stdio: ['ignore', 'pipe', 'inherit'] })
    let out = ''
    child.stdout.setEncoding('utf8') // a character split between two reads stays whole
    child.stdout.on('data', (chunk) => (out += chunk))
    child.on('error', (error) => done({ error: error.message }))
    child.on('close', () => {
      try {
        done(JSON.parse(out.trim().split('\n').at(-1)))
      } catch {
        done({ error: `the bridge printed no JSON: ${out.slice(0, 200)}` })
      }
    })
  })
}

// A bridge answer as an audit run, shaped like a local model's. A run whose
// model is unknown keeps the instance name and no provider, so the gate never
// counts it.
/** @typedef {{ model: string, provider?: string, modelId?: string, instance?: string, task?: string, findings: unknown[] | null, seconds?: number, error?: string, parts?: number }} AuditRun */
/** @returns {AuditRun} */
export function toRun(result, parse) {
  /** @type {AuditRun} */
  const run = {
    model: `${AXET_PREFIX}${result.modelo?.nombre ?? result.instancia}`,
    provider: result.modelo?.proveedor,
    modelId: result.modelo?.id,
    instance: result.instancia,
    task: result.tarea,
    findings: null,
    seconds: result.segundos,
  }
  if (result.estado !== 'terminada') run.error = `${result.estado ?? 'error'}: ${result.detalle ?? result.error ?? 'no answer'}`
  else {
    try {
      run.findings = parse(result.respuesta ?? '')
    } catch (error) {
      run.error = error.message
    }
  }
  return run
}

// One instance's passes over the parts of a diff, as one run: its findings
// count only when every part was answered, so a pass that stopped part way
// never stands for the whole diff.
/** @param {AuditRun[]} parts @param {number} expected @returns {AuditRun} */
export function mergeParts(parts, expected) {
  const failed = parts.find((run) => !run.findings) ?? (parts.length < expected ? parts.at(-1) : undefined)
  const merged = {
    ...parts[0],
    task: parts.map((run) => run.task).filter(Boolean).join(','),
    seconds: parts.reduce((sum, run) => sum + (run.seconds ?? 0), 0),
    parts: expected,
    findings: failed ? null : parts.flatMap((run) => run.findings ?? []),
  }
  if (failed) merged.error = `part ${parts.indexOf(failed) + 1} of ${expected}: ${failed.error ?? 'no answer'}`
  else delete merged.error
  return merged
}

// Every instance at once, each over the parts in order (an aXet request past
// about 40,000 characters times out at the service, 2026-12-12); an instance
// whose model already audited this diff is skipped.
export async function axetAudit({ prompts, hash, head, previous, parse }) {
  if (!process.env.AXET_BRIDGE || !existsSync(process.env.AXET_BRIDGE)) throw new Error('AXET_BRIDGE (in .env) must name the bridge script, axet.mjs')
  const names = axetInstances()
  if (names.length === 0) throw new Error('AXET_INSTANCES (in .env) must list the bridge instances, e.g. openai,anthropic')
  const status = await bridge(['estado', '--json'])
  if (!Array.isArray(status)) throw new Error(`the bridge did not report its instances: ${status.error ?? ''}`)
  return Promise.all(names.map(async (name) => {
    const model = status.find((row) => row.instancia === name)?.modelo
    const done = model && previous.find((run) => run.model === `${AXET_PREFIX}${model.nombre}` && Array.isArray(run.findings))
    if (done) return { run: done, already: true }
    try {
      const folder = prepareWorktree(name, head)
      const parts = []
      for (const [index, prompt] of prompts.entries()) {
        const request = `.axet-audit/request-${hash}-${index + 1}.md`
        writeFileSync(join(folder, request), AXET_RULES + prompt)
        const result = await bridge(['auditar', '--instancia', name, '--carpeta', folder, '--pedido', request, '--minutos', '20'])
        parts.push(toRun({ instancia: name, ...result }, parse))
        if (!parts.at(-1).findings) break
      }
      return { run: mergeParts(parts, prompts.length), already: false }
    } catch (error) {
      return { run: toRun({ instancia: name, estado: 'error', detalle: error.message }, parse), already: false }
    }
  }))
}
