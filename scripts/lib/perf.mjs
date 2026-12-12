// The performance gate's decisions (spec 019), with no browser and no files:
// margins, the verdict of a metric, the ratchet's update rule, provenance,
// the check of the measured copy's content, when the rest window opens, the
// cadence over a window, total blocking time, and the guard's verdicts.
// scripts/check-perf.mjs measures; this decides, so every rule is unit-tested
// (scripts/checks/perf.test.ts).
import { fitsOnGpu } from './gpu-guard.mjs'

/** The metrics of section 4.2. `card`: depends on the adapter (skipped on
 *  another one, section 5.4). `floor`: fails under it whatever the limit. */
export const METRICS = {
  'P-1a': { kind: 'time', unit: 'ms', label: 'name readable, load cost (phone, ?intro=0)' },
  'P-1b': { kind: 'time', unit: 'ms', label: 'name readable, first visit (phone)' },
  'P-2a': { kind: 'time', unit: 'ms', label: 'name readable, load cost (desktop, ?intro=0)' },
  'P-2b': { kind: 'time', unit: 'ms', label: 'name readable, first visit (desktop)' },
  'P-3': { kind: 'time', unit: 'ms', label: 'first 3D frame (phone, first visit)', card: true },
  'P-4': { kind: 'blocking', unit: 'ms', label: 'total blocking time (phone, ?intro=0)' },
  'P-5': { kind: 'share', unit: '%', label: 'main thread busy at rest (laptop)' },
  'P-6': { kind: 'share', unit: '%', label: 'main thread busy, pointer moving (laptop)' },
  'P-7': { kind: 'frames', unit: 'fps', label: 'frames drawn per second at rest (laptop)', card: true, floor: 20 },
  'P-8': { kind: 'calls', unit: 'calls', label: 'draw calls per drawn frame at rest (laptop)' },
}

/** The id of a metric key such as "P-5 /systems". */
export const metricId = (key) => key.split(' ')[0]

/** Section 5.3, as the build corrected it from its runs: times 10 % of the
 *  median, at least 100 ms; total blocking time 10 %, at least 300 ms (the
 *  first frame's long task takes about 170 or about 370 ms); busy shares 4
 *  points (RESEARCH spread 3.4 over eight runs); frames 3; draw calls 2. */
export function marginFor(id, median) {
  switch (METRICS[id]?.kind) {
    case 'time':
      return Math.max(0.1 * median, 100)
    case 'blocking':
      return Math.max(0.1 * median, 300)
    case 'share':
      return 4
    case 'frames':
      return 3
    case 'calls':
      return 2
    default:
      throw new Error(`unknown metric ${id}`)
  }
}

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

export const spread = (values) => Math.max(...values) - Math.min(...values)

/** A limit is stored rounded up: whole milliseconds, tenths otherwise. */
export const roundUp = (unit, value) => (unit === 'ms' ? Math.ceil(value) : Math.ceil(value * 10 - 1e-9) / 10)
const roundNear = (unit, value) => (unit === 'ms' ? Math.round(value) : Math.round(value * 10) / 10)

/**
 * One metric's verdict from its runs (section 5.3). A run without a value, a
 * run that failed for a stated cause (`causes`), or a median under the floor
 * fails; a median over the limit fails; runs spread over the margin, or a run
 * the guard disturbed twice, are inconclusive; no limit yet is `new`.
 * @param {string} key
 * @param {Array<number | null>} values
 * @param {number | null | undefined} limit
 * @param {{ causes?: string[], disturbed?: boolean }} [options]
 * @returns {{ verdict: string, reason?: string, hint?: string, median?: number, margin?: number, min?: number, max?: number }}
 */
export function judge(key, values, limit, { causes = [], disturbed = false } = {}) {
  const id = metricId(key)
  const definition = METRICS[id]
  const complete = values.length > 0 && values.every((value) => typeof value === 'number' && Number.isFinite(value))
  const middle = complete ? median(values) : undefined
  const margin = complete ? marginFor(id, middle) : undefined
  const facts = complete ? { median: middle, margin, min: Math.min(...values), max: Math.max(...values) } : {}
  if (causes.length > 0) return { verdict: 'fail', reason: [...new Set(causes)].join('; '), ...facts }
  if (!complete) return { verdict: 'missing', reason: 'no value in every run' }
  if (definition.floor !== undefined && middle < definition.floor) return { verdict: 'fail', reason: `under its floor of ${definition.floor}`, ...facts }
  if (limit !== undefined && limit !== null && middle > limit) return { verdict: 'fail', reason: `over its limit of ${limit}`, ...facts }
  if (disturbed) return { verdict: 'inconclusive', reason: 'the CPU was busy during a run and its repeat', ...facts }
  if (spread(values) > margin) return { verdict: 'inconclusive', reason: `its runs spread ${roundNear(definition.unit, spread(values))} ${definition.unit}, more than its margin`, ...facts }
  if (limit === undefined || limit === null) return { verdict: 'new', reason: 'no limit yet: --update accepts one', ...facts }
  const hint = middle + 2 * margin < limit ? 'more than two margins under its limit: --update locks in the gain' : undefined
  return { verdict: 'pass', hint, ...facts }
}

/** Section 2: a refusal or a stop exits 3; a failure or a missing value 1;
 *  an inconclusive metric, or one without a limit yet, 2; otherwise 0. */
export function exitCode({ stopped = false, verdicts }) {
  if (stopped) return 3
  if (verdicts.some((verdict) => verdict === 'fail' || verdict === 'missing')) return 1
  if (verdicts.some((verdict) => verdict === 'inconclusive' || verdict === 'new')) return 2
  return 0
}

/**
 * `--update` (section 5.3): a new metric gets median + margin; an existing
 * limit drops to median + margin only when that is at least one margin lower
 * (a real gain), and is otherwise left as it is; nothing is ever raised.
 * Returns the same object when nothing changed, so the file is not written.
 */
export function updateLimits(file, results, { date, provenance }) {
  const metrics = { ...(file?.metrics ?? {}) }
  let changed = false
  for (const { key, values } of results) {
    const id = metricId(key)
    const { unit } = METRICS[id]
    const middle = median(values)
    const margin = marginFor(id, middle)
    const proposed = roundUp(unit, middle + margin)
    const old = metrics[key]
    if (old && proposed > old.limit - margin) continue
    metrics[key] = { limit: proposed, unit, setBy: { median: roundNear(unit, middle), date } }
    changed = true
  }
  const accepted = file?.accepted ?? provenance
  if (!changed && file?.accepted) return file
  return { accepted, metrics: Object.fromEntries(Object.entries(metrics).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))) }
}

/**
 * Why `--update` must not write, or null (section 5.3).
 * @param {{ judged: { key: string, verdict: string }[], provenance?: { cpu: boolean, adapter: boolean, warnings: string[] } | null, diagnostic?: string, stopped?: boolean }} input
 * @returns {string | null}
 */
export function updateRefusal({ judged, provenance = null, diagnostic = '', stopped = false }) {
  if (stopped) return 'the run stopped before it measured everything'
  if (diagnostic) return `a diagnostic option (${diagnostic}) measures a changed page`
  if (provenance && !provenance.cpu) return 'another CPU than the accepted one'
  if (provenance && !provenance.adapter) return 'another adapter than the accepted one'
  const bad = judged.filter(({ verdict }) => verdict === 'fail' || verdict === 'missing' || verdict === 'inconclusive')
  return bad.length ? `${bad.map(({ key }) => key).join(', ')} did not pass` : null
}

/** The adapter in `UNMASKED_RENDERER_WEBGL`, without the device id and the
 *  shader model: "AMD Radeon(TM) Graphics, D3D11" (section 5.4). */
export function normaliseAdapter(renderer) {
  if (typeof renderer !== 'string' || !renderer.trim()) return null
  const angle = /^ANGLE \((.*)\)$/.exec(renderer.trim())
  if (!angle) return { device: renderer.trim(), backend: null, name: renderer.trim() }
  const parts = angle[1].split(', ')
  const backend = parts.length >= 3 ? parts.at(-1) : null
  const device = (parts.length >= 3 ? parts.slice(1, -1).join(', ') : parts[0])
    .replace(/\s*\(0x[0-9a-f]+\)/gi, '')
    .replace(/\s+Direct3D\s*\d+.*$/i, '')
    .replace(/\s+vs_\d+_\d+\s+ps_\d+_\d+$/i, '')
    .trim()
  return { device, backend, name: backend ? `${device}, ${backend}` : device }
}

const SOFTWARE = /SwiftShader|Basic Render|llvmpipe|softpipe|Software Rasterizer/i

/** Whether the adapter can be measured on (section 5.5): a named hardware one. */
export function adapterVerdict(renderer) {
  const adapter = normaliseAdapter(renderer)
  if (!adapter) return { ok: false, reason: 'the browser names no adapter (no WEBGL_debug_renderer_info): the card cannot be told' }
  if (SOFTWARE.test(renderer)) return { ok: false, reason: `a software adapter: ${adapter.name}` }
  return { ok: true, adapter, nvidia: /NVIDIA/i.test(renderer) }
}

/** The accepted provenance against this run's (section 5.4). */
export function compareProvenance(accepted, current) {
  if (!accepted) return null
  const same = (key) => JSON.stringify(accepted[key]) === JSON.stringify(current[key])
  return {
    cpu: same('cpu'),
    adapter: accepted.adapter === current.adapter && accepted.backend === current.backend,
    warnings: [['chromium', 'another Chromium'], ['bundle', 'another main bundle'], ['content', 'other content documents'], ['indexHtml', 'another index.html']]
      .filter(([key]) => !same(key))
      .map(([, text]) => text),
  }
}

const unescapeHtml = (text) => text.replace(/&(amp|lt|gt|quot|#39);/g, (_, name) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[name])

/** What keeps the measured copy from being the committed example (section
 *  5.4): its prerendered name, and each served document's hash. */
export function copyProblems({ indexHtml, fullName, served, example }) {
  const problems = []
  const name = /<h1>([^<]*)<\/h1>/.exec(indexHtml)?.[1]
  if (name === undefined) problems.push('index.html has no prerendered name')
  else if (unescapeHtml(name) !== fullName) problems.push('index.html carries another name than the example\'s')
  for (const [document, hash] of Object.entries(example)) {
    if (!served[document]) problems.push(`${document} was not served as JSON`)
    else if (served[document] !== hash) problems.push(`${document} is not the example`)
  }
  return problems
}

/**
 * The page time the rest window opens at (section 5.2), or null while no rest
 * counts: once the latest of the rest marks is `scene-rest`. A rest marked
 * after the first 3D frame opens it at that mark; one marked before it counts
 * only if no `scene-active` followed, and opens it 1 s after the first frame,
 * a time that may still be ahead of `now`: the caller waits until `now` reaches it.
 */
export function restWindowOpen(marks, firstFrame, now) {
  if (typeof firstFrame !== 'number') return null
  const latest = marks
    .filter((mark) => (mark.name === 'scene-rest' || mark.name === 'scene-active') && mark.startTime <= now)
    .sort((a, b) => a.startTime - b.startTime)
    .at(-1)
  if (latest?.name !== 'scene-rest') return null
  return latest.startTime >= firstFrame ? latest.startTime : firstFrame + 1000
}

/** Drawn frames per second over (start, end], from their time stamps. */
export function cadence(frameTimes, start, end) {
  if (!(end > start)) return null
  return frameTimes.filter((time) => time > start && time <= end).length / ((end - start) / 1000)
}

/** Section 4.2, P-4: the sum of (duration − 50 ms) over the long tasks that
 *  start between the first contentful paint and 5 s after the first 3D frame. */
export function totalBlockingTime(longTasks, firstPaint, firstFrame) {
  if (typeof firstPaint !== 'number' || typeof firstFrame !== 'number') return null
  return longTasks
    .filter((task) => task.startTime >= firstPaint && task.startTime <= firstFrame + 5000)
    .reduce((sum, task) => sum + Math.max(0, task.duration - 50), 0)
}

/** Section 4.2: the name is readable at its visibility test after the site
 *  document, or at the first contentful paint if that comes later. */
export const nameReadable = (visibleAt, firstPaint) => (typeof visibleAt === 'number' && typeof firstPaint === 'number' ? Math.max(visibleAt, firstPaint) : null)

/** The main thread's busy share, in %, between two `Performance.getMetrics`
 *  readings: `TaskDuration` over CDP's own `Timestamp` (both seconds). */
export function busyShare(before, after) {
  const span = after.Timestamp - before.Timestamp
  return span > 0 ? ((after.TaskDuration - before.TaskDuration) / span) * 100 : null
}

/** The CPU's busy share, in %, between two `os.cpus()` readings. */
export function cpuBusy(before, after) {
  let total = 0
  let idle = 0
  after.forEach((cpu, index) => {
    const delta = (name) => cpu.times[name] - (before[index]?.times[name] ?? 0)
    const all = ['user', 'nice', 'sys', 'idle', 'irq'].reduce((sum, name) => sum + delta(name), 0)
    total += all
    idle += delta('idle')
  })
  return total > 0 ? ((total - idle) / total) * 100 : 0
}

/** P-9 (section 4.2), an invariant: at density 1 the canvas is its CSS size;
 *  at density 2 its first frame is 1.5× the CSS size and it never passes 2×. */
export function canvasProblems({ first, samples }, scale) {
  const near = (value, target) => Math.abs(value - target) <= 1
  const size = (sample) => `${sample.width}×${sample.height} (CSS ${sample.cssWidth}×${sample.cssHeight})`
  if (!first || samples.length === 0) return ['no scene canvas to measure']
  if (scale === 1) {
    return samples.filter((sample) => !near(sample.width, sample.cssWidth) || !near(sample.height, sample.cssHeight)).map((sample) => `${size(sample)} is not the CSS size`)
  }
  const problems = []
  if (!near(first.width, first.cssWidth * 1.5) || !near(first.height, first.cssHeight * 1.5)) problems.push(`the first frame is ${size(first)}, not 1.5×`)
  for (const sample of samples) {
    if (sample.width > sample.cssWidth * 2 + 1 || sample.height > sample.cssHeight * 2 + 1) problems.push(`${size(sample)} is above 2×`)
  }
  return problems
}

// Section 5.5: on the NVIDIA card the check refuses at 15 % of utilization or
// more, under 1,280 MB free (fitsOnGpu: 1,024 MB plus its 256 MB margin), and
// when nvidia-smi cannot be read, so it never passes blind.
export const CARD_BUSY_PERCENT = 15
export const CARD_NEEDED_MB = 1024

/** The card's guard, before a scenario. Only an NVIDIA adapter is gated; the
 *  RTX is read and recorded either way. It names processes and stops none. */
export function cardVerdict({ nvidia, utilization, memory, processes }) {
  if (!nvidia) return { ok: true }
  const holders = processes.length ? `; on the card: ${processes.join(' | ')}` : ''
  if (utilization === null || memory === null) return { ok: false, reason: `nvidia-smi cannot be read, so the card is not measured${holders}` }
  if (utilization >= CARD_BUSY_PERCENT) return { ok: false, reason: `the card is busy (${utilization} % used)${holders}` }
  const fit = fitsOnGpu(CARD_NEEDED_MB, memory)
  if (!fit.fits) return { ok: false, reason: `too little video memory (${fit.reason})${holders}` }
  return { ok: true }
}
