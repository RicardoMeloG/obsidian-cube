// @vitest-environment node
// aXet as the change auditor (spec 012, D-6): how a bridge answer becomes an
// audit run the push gate can count, and how the instance list is read.
import { describe, expect, it } from 'vitest'
import { axetInstances, isOwnLinkedWorktree, mergeParts, toRun } from '../lib/axet.mjs'

const parse = (text: string) => {
  const findings = JSON.parse(/\{[\s\S]*\}/.exec(text)?.[0] ?? '').findings
  if (!Array.isArray(findings)) throw new Error('no findings list')
  return findings
}
const model = { id: 'model-1', nombre: 'model-a', proveedor: 'openai' }

describe('toRun', () => {
  it('a finished pass records the model, its provider and the findings', () => {
    const run = toRun({ instancia: 'openai', estado: 'terminada', tarea: '17', modelo: model, respuesta: '```json\n{"findings":[]}\n```', segundos: 25 }, parse)
    expect(run).toMatchObject({ model: 'axet:model-a', provider: 'openai', modelId: 'model-1', instance: 'openai', task: '17', findings: [], seconds: 25 })
    expect(run.error).toBeUndefined()
  })

  it('an answer without a findings list is not an audit', () => {
    const run = toRun({ instancia: 'openai', estado: 'terminada', modelo: model, respuesta: 'Done, nothing to report.' }, parse)
    expect(run.findings).toBeNull()
    expect(run.error).toBeTruthy()
  })

  it('a pass that waits for a person, timed out or ran another model is not an audit', () => {
    for (const estado of ['espera', 'tiempo', 'modelo', 'panel']) {
      const run = toRun({ instancia: 'openai', estado, modelo: model, detalle: 'why', respuesta: '{"findings":[]}' }, parse)
      expect(run.findings).toBeNull()
      expect(run.error).toBe(`${estado}: why`)
    }
  })

  it('a pass whose model is unknown keeps the instance name and no provider', () => {
    const run = toRun({ instancia: 'anthropic', estado: 'error', detalle: 'the bridge printed no JSON' }, parse)
    expect(run).toMatchObject({ model: 'axet:anthropic', provider: undefined, findings: null })
  })
})

it('the instance list is comma separated and ignores blanks', () => {
  expect(axetInstances(' openai, anthropic ,,')).toEqual(['openai', 'anthropic'])
  expect(axetInstances(undefined)).toEqual([])
})

describe('isOwnLinkedWorktree', () => {
  const porcelain = ['worktree E:/repo', 'HEAD 1', 'branch refs/heads/main', '', 'worktree E:/wt/axet-openai', 'HEAD 2', 'detached', ''].join('\n')
  it('accepts a linked worktree whose top folder is the folder itself', () => {
    expect(isOwnLinkedWorktree('E:/wt/axet-openai', porcelain, 'e:/wt/axet-openai')).toBe(true)
  })
  it('refuses the main working folder, a plain folder inside a worktree and an unlisted folder', () => {
    expect(isOwnLinkedWorktree('E:/repo', porcelain, 'E:/repo')).toBe(false)
    expect(isOwnLinkedWorktree('E:/repo/audit-runs/axet-openai', porcelain, 'E:/repo')).toBe(false)
    expect(isOwnLinkedWorktree('E:/elsewhere/axet-openai', porcelain, 'E:/elsewhere/axet-openai')).toBe(false)
  })
})

// A long diff goes to aXet in parts; a model's pass stands for the diff only
// when it answered every part (2026-12-12).
describe('mergeParts', () => {
  const part = (task: string, findings: unknown[] | null, extra = {}) => toRun({ instancia: 'openai', estado: findings ? 'terminada' : 'error', tarea: task, modelo: model, respuesta: findings ? JSON.stringify({ findings }) : '', segundos: 30, detalle: 'timed out', ...extra }, parse)

  it('joins the findings, tasks and time of every answered part', () => {
    const run = mergeParts([part('1', [{ file: 'a' }]), part('2', []), part('3', [{ file: 'b' }])], 3)
    expect(run).toMatchObject({ model: 'axet:model-a', provider: 'openai', task: '1,2,3', seconds: 90, parts: 3, findings: [{ file: 'a' }, { file: 'b' }] })
    expect(run.error).toBeUndefined()
  })

  it('has no findings when a part failed, and says which', () => {
    const run = mergeParts([part('1', []), part('2', null)], 3)
    expect(run.findings).toBeNull()
    expect(run.error).toMatch(/^part 2 of 3: error: timed out/)
  })

  it('has no findings when it stopped before the last part', () => {
    const run = mergeParts([part('1', []), part('2', [])], 3)
    expect(run.findings).toBeNull()
    expect(run.error).toMatch(/^part 2 of 3/)
  })

  it('a single part is the plain run', () => {
    expect(mergeParts([part('7', [])], 1)).toMatchObject({ task: '7', parts: 1, findings: [] })
  })
})
