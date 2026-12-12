// @vitest-environment node
// The performance gate's rules (spec 019): each with a case that breaks it and
// one that passes. The browser part (scripts/check-perf.mjs) is exercised by
// the acceptance runs written into the spec.
import type { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { gpuMemory, gpuProcesses, gpuUtilization } from '../lib/gpu-guard.mjs'
import {
  adapterVerdict, busyShare, cadence, canvasProblems, cardVerdict, compareProvenance, copyProblems, cpuBusy, exitCode, judge, marginFor,
  nameReadable, normaliseAdapter, restWindowOpen, totalBlockingTime, updateLimits, updateRefusal,
} from '../lib/perf.mjs'

const RADEON = 'ANGLE (AMD, AMD Radeon(TM) Graphics (0x0000164E) Direct3D11 vs_5_0 ps_5_0, D3D11)'
const RTX = 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 (0x00002684) Direct3D11 vs_5_0 ps_5_0, D3D11)'
const SWIFTSHADER = 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)'

describe('margins', () => {
  it('times take 10 % with a 100 ms floor, blocking time 10 % with 300 ms', () => {
    expect(marginFor('P-1a', 3700)).toBeCloseTo(370)
    expect(marginFor('P-2a', 500)).toBe(100)
    expect(marginFor('P-4', 400)).toBe(300)
    expect(marginFor('P-4', 4000)).toBeCloseTo(400)
  })

  it('shares take 4, frames 3, draw calls 2', () => {
    expect([marginFor('P-5', 8), marginFor('P-6', 12), marginFor('P-7', 27), marginFor('P-8', 36)]).toEqual([4, 4, 3, 2])
  })
})

describe('judge', () => {
  it('passes a median at its limit and fails one over it', () => {
    expect(judge('P-5 /', [8, 9, 8.5], 9).verdict).toBe('pass')
    expect(judge('P-5 /', [9, 9.5, 10], 9)).toMatchObject({ verdict: 'fail', reason: 'over its limit of 9' })
  })

  it('fails a missing run, a stated cause and a cadence under its floor', () => {
    expect(judge('P-3 /', [4600, null, 4700], 5200).verdict).toBe('missing')
    expect(judge('P-3 /', [], 5200).verdict).toBe('missing')
    expect(judge('P-3 /', [4600, 4650, 4700], 5200, { causes: ['the 3 s fallback started the drawing'] })).toMatchObject({ verdict: 'fail', reason: 'the 3 s fallback started the drawing' })
    expect(judge('P-7 /', [12, 12.5, 13], 31).verdict).toBe('fail')
  })

  it('calls runs that spread over their margin, or a twice-disturbed run, inconclusive', () => {
    expect(judge('P-5 /', [6, 8, 10.5], 12).verdict).toBe('inconclusive')
    expect(judge('P-5 /', [8, 8, 8], 12, { disturbed: true }).verdict).toBe('inconclusive')
    expect(judge('P-2a /', [500, 540, 590], 700).verdict).toBe('pass')
  })

  it('a failure wins over the spread', () => {
    expect(judge('P-5 /', [6, 14, 20], 12).verdict).toBe('fail')
  })

  it('a metric without a limit is new, and a large gain gets a hint', () => {
    expect(judge('P-8 /', [36, 36, 36], undefined).verdict).toBe('new')
    expect(judge('P-8 /', [30, 30, 30], 36).hint).toMatch(/--update/)
    expect(judge('P-8 /', [33, 33, 33], 36).hint).toBeUndefined()
  })
})

describe('exit code', () => {
  it('a stop wins, then a failure or a missing value, then inconclusive or new, then pass', () => {
    expect(exitCode({ stopped: true, verdicts: ['pass'] })).toBe(3)
    expect(exitCode({ verdicts: ['inconclusive', 'missing'] })).toBe(1)
    expect(exitCode({ verdicts: ['pass', 'fail'] })).toBe(1)
    expect(exitCode({ verdicts: ['pass', 'inconclusive'] })).toBe(2)
    expect(exitCode({ verdicts: ['pass', 'new'] })).toBe(2)
    expect(exitCode({ verdicts: ['pass', 'pass'] })).toBe(0)
  })
})

describe('the ratchet', () => {
  const provenance = { adapter: 'AMD Radeon(TM) Graphics, D3D11', backend: 'D3D11', cpu: { model: 'X', cores: 32 } }
  const file = {
    accepted: provenance,
    metrics: { 'P-5 /': { limit: 11.2, unit: '%', setBy: { median: 8.2, date: '2026-12-11' } } },
  }

  it('gives a new metric its median plus its margin, and records the provenance on the first acceptance', () => {
    const next = updateLimits(undefined, [{ key: 'P-1a /', values: [3700, 3750, 3720] }], { date: '2026-12-11', provenance })
    expect(next).toEqual({ accepted: provenance, metrics: { 'P-1a /': { limit: 4092, unit: 'ms', setBy: { median: 3720, date: '2026-12-11' } } } })
  })

  it('never raises a limit and leaves it for a gain under one margin', () => {
    expect(updateLimits(file, [{ key: 'P-5 /', values: [12, 12, 12] }], { date: '2026-12-12', provenance })).toBe(file)
    expect(updateLimits(file, [{ key: 'P-5 /', values: [6, 6, 6] }], { date: '2026-12-12', provenance })).toBe(file)
  })

  it('lowers a limit on a gain of at least one margin, and keeps the accepted provenance', () => {
    const next = updateLimits(file, [{ key: 'P-5 /', values: [3, 3.2, 3.1] }], { date: '2026-12-12', provenance: { ...provenance, cpu: { model: 'Y', cores: 8 } } })
    expect(next.metrics['P-5 /']).toEqual({ limit: 7.1, unit: '%', setBy: { median: 3.1, date: '2026-12-12' } })
    expect(next.accepted).toBe(provenance)
  })

  it('an update without a change returns the same file, so nothing is written', () => {
    const once = updateLimits(undefined, [{ key: 'P-8 /', values: [36, 36, 36] }], { date: '2026-12-11', provenance })
    expect(updateLimits(once, [{ key: 'P-8 /', values: [36, 36.2, 35.8] }], { date: '2026-12-12', provenance })).toBe(once)
  })

  it('refuses after a failure, a missing or inconclusive metric, another machine, a stop or a diagnostic run', () => {
    const passing = [{ key: 'P-5 /', verdict: 'pass' }, { key: 'P-8 /', verdict: 'new' }]
    expect(updateRefusal({ judged: passing, provenance: { cpu: true, adapter: true, warnings: [] } })).toBeNull()
    expect(updateRefusal({ judged: passing, provenance: null })).toBeNull()
    expect(updateRefusal({ judged: [...passing, { key: 'P-3 /', verdict: 'missing' }] })).toMatch(/P-3/)
    expect(updateRefusal({ judged: [{ key: 'P-5 /', verdict: 'inconclusive' }] })).toMatch(/P-5/)
    expect(updateRefusal({ judged: passing, provenance: { cpu: true, adapter: false, warnings: [] } })).toMatch(/adapter/)
    expect(updateRefusal({ judged: passing, provenance: { cpu: false, adapter: true, warnings: [] } })).toMatch(/CPU/)
    expect(updateRefusal({ judged: passing, stopped: true })).toMatch(/stopped/)
    expect(updateRefusal({ judged: passing, diagnostic: '--refuse-webgl' })).toMatch(/diagnostic/)
  })
})

describe('provenance', () => {
  it('names the adapter without its device id and shader model', () => {
    expect(normaliseAdapter(RADEON)).toEqual({ device: 'AMD Radeon(TM) Graphics', backend: 'D3D11', name: 'AMD Radeon(TM) Graphics, D3D11' })
    expect(normaliseAdapter(RTX)?.name).toBe('NVIDIA GeForce RTX 4090, D3D11')
  })

  it('refuses an adapter it cannot name and a software one', () => {
    expect(adapterVerdict(null)).toMatchObject({ ok: false, reason: expect.stringMatching(/WEBGL_debug_renderer_info/) })
    expect(adapterVerdict(SWIFTSHADER)).toMatchObject({ ok: false, reason: expect.stringMatching(/software/) })
    expect(adapterVerdict(RADEON)).toMatchObject({ ok: true, nvidia: false })
    expect(adapterVerdict(RTX)).toMatchObject({ ok: true, nvidia: true })
  })

  it('tells another CPU and another adapter apart from a warning', () => {
    const accepted = { adapter: 'A', backend: 'D3D11', cpu: { model: 'X', cores: 32 }, chromium: '148', bundle: 'index-a.js', content: { 'site.en': '1' }, indexHtml: 'h' }
    expect(compareProvenance(accepted, { ...accepted })).toEqual({ cpu: true, adapter: true, warnings: [] })
    expect(compareProvenance(accepted, { ...accepted, adapter: 'B', chromium: '149' })).toEqual({ cpu: true, adapter: false, warnings: ['another Chromium'] })
    expect(compareProvenance(accepted, { ...accepted, cpu: { model: 'X', cores: 16 } })?.cpu).toBe(false)
    expect(compareProvenance(undefined, accepted)).toBeNull()
  })
})

describe('the measured copy', () => {
  const example = { 'site.en': 'a', 'site.es': 'b', visual: 'c' }
  it('accepts the example and refuses another name or another document', () => {
    expect(copyProblems({ indexHtml: '<main><h1>Portfolio Owner</h1></main>', fullName: 'Portfolio Owner', served: { ...example }, example })).toEqual([])
    expect(copyProblems({ indexHtml: '<h1>Someone Else</h1>', fullName: 'Portfolio Owner', served: { ...example }, example })).toEqual(['index.html carries another name than the example\'s'])
    expect(copyProblems({ indexHtml: '<h1>Portfolio Owner</h1>', fullName: 'Portfolio Owner', served: { ...example, visual: 'z', 'site.es': undefined }, example })).toEqual(['site.es was not served as JSON', 'visual is not the example'])
  })

  it('reads an escaped name', () => {
    expect(copyProblems({ indexHtml: '<h1>A &amp; B</h1>', fullName: 'A & B', served: example, example })).toEqual([])
  })
})

describe('the rest window', () => {
  const rest = (startTime: number) => ({ name: 'scene-rest', startTime })
  const active = (startTime: number) => ({ name: 'scene-active', startTime })

  it('opens at a rest marked after the first 3D frame', () => {
    expect(restWindowOpen([rest(7000)], 2000, 7100)).toBe(7000)
    expect(restWindowOpen([rest(7000)], 2000, 6900)).toBeNull()
  })

  it('opens 1 s after the first frame for a rest marked before it, unless the scene woke since', () => {
    expect(restWindowOpen([rest(1500)], 2000, 2500)).toBe(3000)
    expect(restWindowOpen([rest(1500), active(2500)], 2000, 2600)).toBeNull()
    expect(restWindowOpen([rest(1500), active(2500), rest(8000)], 2000, 8100)).toBe(8000)
  })

  it('stays shut without a rest or before the first frame', () => {
    expect(restWindowOpen([], 2000, 30000)).toBeNull()
    expect(restWindowOpen([rest(1500)], null, 2500)).toBeNull()
  })
})

describe('frames, blocking time, the name, busy shares', () => {
  it('counts drawn frames per second over the window', () => {
    const thirty = Array.from({ length: 300 }, (_, index) => 1000 + index * (1000 / 30))
    expect(cadence(thirty, 2000, 8000)).toBeCloseTo(30, 0)
    expect(cadence([], 2000, 8000)).toBe(0)
    expect(cadence(thirty, 8000, 8000)).toBeNull()
  })

  it('sums the long tasks over 50 ms between the first paint and 5 s after the first frame', () => {
    const tasks = [{ startTime: 3000, duration: 400 }, { startTime: 3800, duration: 120 }, { startTime: 9000, duration: 300 }, { startTime: 10500, duration: 200 }]
    expect(totalBlockingTime(tasks, 3700, 4800)).toBe(70 + 250)
    expect(totalBlockingTime(tasks, null, 4800)).toBeNull()
  })

  it('the name is readable at the later of its visibility and the first paint', () => {
    expect(nameReadable(3250, 3740)).toBe(3740)
    expect(nameReadable(6800, 3740)).toBe(6800)
    expect(nameReadable(null, 3740)).toBeNull()
  })

  it('divides busy time by CDP time, and CPU time by all time', () => {
    expect(busyShare({ TaskDuration: 1, Timestamp: 100 }, { TaskDuration: 1.6, Timestamp: 106 })).toBeCloseTo(10)
    const cpu = (user: number, idle: number) => ({ times: { user, nice: 0, sys: 0, idle, irq: 0 } })
    expect(cpuBusy([cpu(0, 0), cpu(0, 0)], [cpu(100, 900), cpu(300, 700)])).toBeCloseTo(20)
  })
})

describe('the canvas', () => {
  const sample = (width: number, height: number, cssWidth = 1920, cssHeight = 1080) => ({ width, height, cssWidth, cssHeight })
  it('is its CSS size at density 1', () => {
    expect(canvasProblems({ first: sample(1920, 1080), samples: [sample(1920, 1080)] }, 1)).toEqual([])
    expect(canvasProblems({ first: sample(1920, 1080), samples: [sample(2880, 1620)] }, 1)).toHaveLength(1)
  })

  it('starts at 1.5× and never passes 2× at density 2', () => {
    expect(canvasProblems({ first: sample(2880, 1620), samples: [sample(2880, 1620), sample(3360, 1890)] }, 2)).toEqual([])
    expect(canvasProblems({ first: sample(3840, 2160), samples: [sample(3840, 2160)] }, 2)).toEqual(['the first frame is 3840×2160 (CSS 1920×1080), not 1.5×'])
    expect(canvasProblems({ first: sample(2880, 1620), samples: [sample(4000, 2250)] }, 2)).toHaveLength(1)
    expect(canvasProblems({ first: null, samples: [] }, 2)).toEqual(['no scene canvas to measure'])
  })
})

describe('the card guard, with a fake nvidia-smi', () => {
  // Every call the guard makes, so the test can prove it stops nothing.
  function fakeSmi({ utilization, free, processes }: { utilization: string; free: string; processes: string }) {
    const calls: string[][] = []
    const run = ((command: string, args: string[]) => {
      calls.push([command, ...args])
      if (utilization === 'unreadable') throw new Error('nvidia-smi failed')
      if (args[0].startsWith('--query-gpu=utilization')) return `${utilization}\n`
      if (args[0].startsWith('--query-gpu=memory')) return `${free}, 24564\n`
      return processes
    }) as unknown as typeof execFileSync
    return { run, calls }
  }
  async function guard(nvidia: boolean, smi: ReturnType<typeof fakeSmi>) {
    const utilization = await gpuUtilization(smi.run, { sleep: async () => {} })
    return cardVerdict({ nvidia, utilization, memory: gpuMemory(smi.run), processes: gpuProcesses(smi.run) })
  }
  const busy = { utilization: '40', free: '20000', processes: '20168, python.exe, 8000 MiB\n' }
  const full = { utilization: '2', free: '1100', processes: '20168, ollama.exe, 22000 MiB\n' }
  const unreadable = { utilization: 'unreadable', free: '', processes: '' }

  it('refuses on the NVIDIA card while it is busy, short of 1,280 MB or unreadable, and names who holds it', async () => {
    expect(await guard(true, fakeSmi(busy))).toEqual({ ok: false, reason: 'the card is busy (40 % used); on the card: 20168, python.exe, 8000 MiB' })
    expect(await guard(true, fakeSmi(full))).toMatchObject({ ok: false, reason: expect.stringMatching(/1100 MB free.*1280 MB needed.*ollama\.exe/) })
    expect((await guard(true, fakeSmi(unreadable))).ok).toBe(false)
    expect(await guard(true, fakeSmi({ utilization: '3', free: '1300', processes: '' }))).toEqual({ ok: true })
  })

  it('never refuses on the integrated Radeon', async () => {
    for (const card of [busy, full, unreadable]) expect(await guard(false, fakeSmi(card))).toEqual({ ok: true })
  })

  it('only queries nvidia-smi: it stops no process', async () => {
    const smi = fakeSmi(busy)
    await guard(true, smi)
    expect(smi.calls.every(([command, query]) => command === 'nvidia-smi' && query.startsWith('--query-'))).toBe(true)
  })
})
