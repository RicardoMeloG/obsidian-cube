// aXet as the change auditor (spec 012, D-6). aXet is a VS Code agent (a Cline
// fork) with free models; it has no API, so a bridge script outside this
// repository (AXET_BRIDGE, in .env) writes the request to a file, opens aXet's
// vscode:// task link and waits for the answer. aXet runs whichever model is
// selected in its panel: the model is read from VS Code's state before the
// pass and checked against the model the finished task records.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { AXET_PREFIX } from './push-gate.mjs'

const storage = () => join(process.env.APPDATA ?? '', 'Code', 'User', 'globalStorage')

// The model selected for Act mode, as VS Code last saved it.
export async function selectedModel() {
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(storage(), 'state.vscdb'), { readOnly: true })
  try {
    const row = db.prepare("SELECT value FROM ItemTable WHERE key = 'Ntt-Data.axet-plugin'").get()
    const info = row ? JSON.parse(row.value).actModeAxetModelInfo : null
    return info?.id ? { id: info.id, name: info.name, provider: info.providerSlug } : null
  } finally {
    db.close()
  }
}

// The model a finished aXet task ran with, from aXet's own history.
export function taskModelId(taskId) {
  const history = JSON.parse(readFileSync(join(storage(), 'ntt-data.axet-plugin', 'state', 'taskHistory.json'), 'utf8'))
  return history.find((task) => String(task.id) === String(taskId))?.modelId ?? null
}

// The bridge prints "tarea aXet <id>" and the answer; exit 2 means aXet waits
// for a person, 3 that the time ran out.
export function delegate(prompt, hash) {
  const bridge = process.env.AXET_BRIDGE
  if (!bridge || !existsSync(bridge)) throw new Error('AXET_BRIDGE (in .env) must name the bridge script, delegar.ps1')
  mkdirSync('audit-runs', { recursive: true })
  const file = resolve(`audit-runs/axet-request-${hash}.md`)
  writeFileSync(file, prompt)
  try {
    return execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', bridge, '-ArchivoPedido', file, '-MaxMinutos', '20'], {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    })
  } catch (error) {
    throw new Error(`the bridge stopped (exit ${error.status}): ${String(error.stdout ?? '').trim().split('\n').slice(-3).join(' ')}`)
  }
}

export const AXET_RULES = `You are working through a file handed to you. Do not run commands, do not open or edit any file other than the one you are told to write, and do not look at the workspace: answer only from the text below.

`

// One pass with the selected model; the run is shaped like a local model's.
export async function axetPass({ prompt, hash, previous, parse }) {
  const model = await selectedModel()
  if (!model) throw new Error('no aXet model found in VS Code; open VS Code with the aXet panel in Act mode')
  const name = `${AXET_PREFIX}${model.name}`
  const done = previous.find((run) => run.model === name && Array.isArray(run.findings))
  if (done) return { run: done, already: true }
  const started = Date.now()
  const run = { model: name, provider: model.provider, modelId: model.id, findings: null, parts: 1 }
  try {
    const output = delegate(AXET_RULES + prompt, hash)
    const task = /tarea aXet (\d+)/.exec(output)?.[1]
    const ran = task ? taskModelId(task) : null
    if (ran !== model.id) throw new Error(`the task ran with model ${ran ?? 'unknown'}, not the selected ${model.id}; keep one model selected during a pass`)
    run.task = task
    run.findings = parse(output.slice(output.indexOf('=== TERMINADA')))
  } catch (error) {
    run.error = error.message
  }
  run.seconds = Math.round((Date.now() - started) / 1000)
  return { run, already: false }
}
