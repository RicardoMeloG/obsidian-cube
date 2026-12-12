// Performance gate (spec 019): a ratchet per metric on what a visitor waits
// for and what the page costs while it stays open.
//
// It builds its own copy of the working tree with the committed example
// (OBSIDIAN_CONTENT=example, D-5), serves it with `vite preview` on port 4180
// (the production security headers), opens it in Playwright's headless
// Chromium on the integrated GPU (D-7), runs every scenario three times round
// robin, each in a fresh browser, and compares each metric's median with its
// limit in scripts/checks/perf.json. Run it on demand on the owner's machine
// (D-2, D-4): when a change touches the scene, the app shell, the build or
// what the first view loads, and with `--all --runs=5` before a stage's
// acceptance. The decisions are in scripts/lib/perf.mjs.
//
//   npm run check:perf                  the three costliest pages (D-6)
//   npm run check:perf -- --all         also /es and the other three faces
//   npm run check:perf -- --runs=5      five runs instead of three
//   npm run check:perf -- --update      lower limits on a real gain; the first run accepts them
//
// For the acceptance experiments only (they make --update refuse):
//   --only=phone,desktop,laptop,canvas  a part of the scenarios
//   --refuse-webgl                      the page gets no WebGL context
//
// Exit: 0 pass; 1 a metric over its limit or missing; 2 inconclusive, or a
// metric without a limit yet; 3 refused or stopped (section 2).

import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { cpus, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gpuMemory, gpuProcesses, gpuUtilization } from './lib/gpu-guard.mjs'
import {
  adapterVerdict, busyShare, cadence, canvasProblems, cardVerdict, compareProvenance, copyProblems, cpuBusy, exitCode, judge, METRICS, metricId,
  nameReadable, normaliseAdapter, restWindowOpen, totalBlockingTime, updateLimits, updateRefusal,
} from './lib/perf.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const PLAYWRIGHT_VERSION = require('playwright/package.json').version

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const PERF_PATH = fileURLToPath(new URL('./checks/perf.json', import.meta.url))
const CONTENT = join(ROOT, 'public', 'content')
const PORT = 4180
const BASE = `http://127.0.0.1:${PORT}`
// Section 5.5: at or over this share of the CPU busy, the machine is not quiet.
const CPU_BUSY_PERCENT = 25
// Section 4.1, D-7: the hardware adapter in the headless shell, and the integrated one.
const BROWSER_ARGS = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_low_power_gpu']
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const sha256 = (data) => createHash('sha256').update(data).digest('hex')

const args = process.argv.slice(2)
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3)
const update = args.includes('--update')
const all = args.includes('--all')
const refuseWebgl = args.includes('--refuse-webgl')
const runs = Number(option('runs') ?? 3)
const only = option('only')?.split(',')
if (!Number.isInteger(runs) || runs < 1) throw new Error('--runs must be a whole number of runs')
const diagnostic = [only && `--only=${only.join(',')}`, refuseWebgl && '--refuse-webgl'].filter(Boolean).join(' ')

// Section 4.1: the profiles. Throughput in bytes a second.
const PROFILES = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, cpu: 4, network: { latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 } },
  desktop: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, cpu: 1 },
  laptop: { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, cpu: 4 },
}

// ---------------------------------------------------------------------------
// The instrumentation (section 5.1), installed before any page script.

function instrument({ nudgeSeen, refuseWebgl, siteDocument }) {
  if (window.__perf) return
  const S = (window.__perf = { scene: 0, art: 0, other: 0, detached: 0, frames: [], firstDraw: null, firstSize: null, renderer: null, visibleAt: null, firstPaint: null, longTasks: [] })
  try {
    if (nudgeSeen && location.protocol.startsWith('http')) localStorage.setItem('obsidian-cube:nudge-seen', '1')
  } catch {
    // about:blank has no storage
  }
  if (refuseWebgl) {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return /^(webgl2?|experimental-webgl)$/.test(type) ? null : getContext.call(this, type, ...rest)
    }
  }
  // Which canvas a draw call is for, cached once the canvas is in the document;
  // a canvas taken out of it counts as detached again.
  const kinds = new WeakMap()
  const kindOf = (canvas) => {
    if (!canvas || typeof canvas.closest !== 'function') return 'other'
    if (!canvas.isConnected) return 'detached'
    const known = kinds.get(canvas)
    if (known) return known
    const kind = canvas.closest('.cube-canvas') ? 'scene' : canvas.closest('.art-mode__canvas') ? 'art' : 'other'
    kinds.set(canvas, kind)
    return kind
  }
  const count = (gl) => {
    const kind = kindOf(gl.canvas)
    S[kind]++
    if (kind !== 'scene' || S.firstDraw !== null) return
    S.firstDraw = performance.now()
    S.firstSize = { width: gl.canvas.width, height: gl.canvas.height, cssWidth: gl.canvas.clientWidth, cssHeight: gl.canvas.clientHeight }
    try {
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      S.renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null
    } catch {
      S.renderer = null
    }
  }
  for (const proto of [window.WebGLRenderingContext?.prototype, window.WebGL2RenderingContext?.prototype]) {
    if (!proto) continue
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
      if (!Object.prototype.hasOwnProperty.call(proto, name)) continue
      const original = proto[name]
      proto[name] = function (...callArgs) {
        count(this)
        return original.apply(this, callArgs)
      }
    }
    const getExtension = proto.getExtension
    proto.getExtension = function (name) {
      const extension = getExtension.call(this, name)
      if (extension && name === 'ANGLE_instanced_arrays' && !extension.__perfCounted) {
        const gl = this
        for (const method of ['drawArraysInstancedANGLE', 'drawElementsInstancedANGLE']) {
          const original = extension[method]
          extension[method] = function (...callArgs) {
            count(gl)
            return original.apply(this, callArgs)
          }
        }
        extension.__perfCounted = true
      }
      return extension
    }
  }
  // Section 4.2: the name is readable in the first frame after the site
  // document arrives in which the heading is visible and fully opaque.
  const nameVisible = () => {
    const document_ = performance.getEntriesByType('resource').find((entry) => entry.name.endsWith(siteDocument))
    if (!document_?.responseEnd) return false
    const heading = document.querySelector('.stage-top h1')
    if (!heading?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
    const box = heading.getBoundingClientRect()
    if (box.width === 0 || box.height === 0) return false
    let opacity = 1
    for (let element = heading; element; element = element.parentElement) opacity *= Number(getComputedStyle(element).opacity)
    return opacity >= 0.99
  }
  let seen = 0
  const tick = () => {
    if (S.scene !== seen) {
      seen = S.scene
      S.frames.push(performance.now())
    }
    if (S.visibleAt === null && nameVisible()) S.visibleAt = performance.now()
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (entry.name === 'first-contentful-paint') S.firstPaint = entry.startTime
    }).observe({ type: 'paint', buffered: true })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) S.longTasks.push({ startTime: entry.startTime, duration: entry.duration })
    }).observe({ type: 'longtask', buffered: true })
  } catch {
    // an engine without these observers gives missing values, which fail
  }
}

const readState = (page) =>
  page.evaluate(() => {
    const S = window.__perf
    const marks = performance.getEntriesByType('mark').filter((mark) => mark.name.startsWith('scene-')).map((mark) => ({ name: mark.name, startTime: mark.startTime, detail: mark.detail }))
    return { now: performance.now(), scene: S.scene, frameCount: S.frames.length, firstDraw: S.firstDraw, firstSize: S.firstSize, renderer: S.renderer, visibleAt: S.visibleAt, firstPaint: S.firstPaint, marks }
  })

async function pollUntil(page, done) {
  for (;;) {
    const state = await readState(page)
    if (done(state)) return state
    await sleep(100)
  }
}

async function cdpMetrics(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics')
  return Object.fromEntries(metrics.filter(({ name }) => name === 'TaskDuration' || name === 'Timestamp').map(({ name, value }) => [name, value]))
}

const canvasSize = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('.cube-canvas canvas')
    return canvas ? { width: canvas.width, height: canvas.height, cssWidth: canvas.clientWidth, cssHeight: canvas.clientHeight } : null
  })

// ---------------------------------------------------------------------------
// The scenarios (sections 4.2 and 4.3). Each measure returns its values by
// metric key ("P-5 /systems"), the causes that fail a key outright, notes,
// and the adapter its scene canvas drew on.

const NAME_DEADLINE = 30_000
const REST_DEADLINE = 20_000

function loadScenario(id, profile, locale, firstVisit) {
  const page = locale === 'es' ? '/es' : '/'
  const path = firstVisit ? page : `${page}?intro=0`
  const [nameId, extraId] = { 'phone-load': ['P-1a', 'P-4'], 'phone-first': ['P-1b', 'P-3'], 'desktop-load': ['P-2a'], 'desktop-first': ['P-2b'] }[id]
  return {
    name: `${id} ${page}`,
    group: profile,
    profile,
    path,
    locale,
    firstVisit,
    keys: [nameId, extraId].filter(Boolean).map((metric) => `${metric} ${page}`),
    async measure(tab) {
      const waitFrame = Boolean(extraId)
      const state = await pollUntil(tab, (s) => {
        const named = (s.visibleAt !== null && s.firstPaint !== null) || s.now > NAME_DEADLINE
        if (!waitFrame) return named
        const framed = s.firstDraw !== null ? s.now >= s.firstDraw + (extraId === 'P-4' ? 5000 : 0) : s.now > NAME_DEADLINE
        const marked = extraId !== 'P-3' || s.marks.some((mark) => mark.name === 'scene-ready') || s.now > NAME_DEADLINE
        return named && framed && marked
      })
      const values = { [`${nameId} ${page}`]: nameReadable(state.visibleAt, state.firstPaint) }
      const causes = {}
      if (extraId === 'P-4') {
        const longTasks = await tab.evaluate(() => window.__perf.longTasks)
        values[`P-4 ${page}`] = totalBlockingTime(longTasks, state.firstPaint, state.firstDraw)
      }
      if (extraId === 'P-3') {
        const ready = state.marks.find((mark) => mark.name === 'scene-ready')
        const key = `P-3 ${page}`
        values[key] = state.firstDraw
        if (state.firstDraw === null) causes[key] = 'no draw on the scene canvas within 30 s'
        else if (!ready) causes[key] = 'no scene-ready mark'
        else if (ready.detail === 'timeout') causes[key] = 'the 3 s fallback started the drawing, not compiled shaders'
      }
      return { values, causes, renderer: state.renderer }
    },
  }
}

function restScenario(path, { pointer = false } = {}) {
  const page = path.split('?')[0]
  const keys = ['P-5', 'P-7', 'P-8', ...(pointer ? ['P-6'] : [])].map((metric) => `${metric} ${page}`)
  return {
    name: `laptop ${page}`,
    group: 'laptop',
    profile: 'laptop',
    path,
    locale: 'en',
    firstVisit: false,
    keys,
    async measure(tab, cdp, viewport) {
      const values = Object.fromEntries(keys.map((key) => [key, null]))
      const causes = {}
      const notes = []
      let state = await pollUntil(tab, (s) => s.firstDraw !== null || s.now > NAME_DEADLINE)
      if (state.firstDraw === null) return { values, causes, notes: ['no first 3D frame within 30 s'], renderer: null }
      let opensAt = null
      state = await pollUntil(tab, (s) => {
        opensAt = restWindowOpen(s.marks, s.firstDraw, s.now)
        return (opensAt !== null && s.now >= opensAt) || s.now > s.firstDraw + REST_DEADLINE
      })
      if (opensAt === null || state.now < opensAt) {
        for (const key of keys) causes[key] = 'rest not marked'
        notes.push(`rest not marked within 20 s of the first 3D frame; the window below was measured from then (${Math.round(state.now)} ms)`)
      }
      // One window for the three measures, each ratio on one clock (section 5.2).
      const start = await readState(tab)
      const startMetrics = await cdpMetrics(cdp)
      const end = await pollUntil(tab, (s) => s.now >= start.now + 6000)
      const endMetrics = await cdpMetrics(cdp)
      const frames = await tab.evaluate((from) => window.__perf.frames.slice(from), start.frameCount)
      const drawn = frames.filter((time) => time > start.now && time <= end.now).length
      values[`P-7 ${page}`] = cadence(frames, start.now, end.now)
      values[`P-8 ${page}`] = drawn > 0 ? (end.scene - start.scene) / drawn : null
      values[`P-5 ${page}`] = busyShare(startMetrics, endMetrics)
      if (pointer) {
        // Section 4.2, P-6: 40 moves, one every 100 ms, across the cube and back.
        const y = Math.round(viewport.height * 0.45)
        const x = (share) => Math.round(viewport.width * share)
        const before = await cdpMetrics(cdp)
        for (let step = 1; step <= 40; step++) {
          const share = step <= 20 ? 0.35 + (0.3 * step) / 20 : 0.65 - (0.3 * (step - 20)) / 20
          await tab.mouse.move(x(share), y)
          await sleep(100)
        }
        values[`P-6 ${page}`] = busyShare(before, await cdpMetrics(cdp))
      }
      return { values, causes, notes, renderer: state.renderer }
    },
  }
}

function canvasScenario(scale) {
  const key = scale === 1 ? 'P-9a /' : 'P-9b /'
  return {
    name: `canvas ×${scale}`,
    group: 'canvas',
    profile: 'desktop',
    deviceScaleFactor: scale,
    path: '/?intro=0',
    locale: 'en',
    firstVisit: false,
    keys: [key],
    invariant: true,
    async measure(tab) {
      let state = await pollUntil(tab, (s) => s.firstDraw !== null || s.now > NAME_DEADLINE)
      const samples = []
      let rested = false
      if (state.firstDraw !== null) {
        // At density 2, every second until the rest; at density 1, at the rest.
        for (;;) {
          state = await readState(tab)
          const opensAt = restWindowOpen(state.marks, state.firstDraw, state.now)
          rested = opensAt !== null && state.now >= opensAt
          if (scale === 2 || rested) samples.push(await canvasSize(tab))
          if (rested || state.now > state.firstDraw + REST_DEADLINE) break
          await sleep(scale === 2 ? 1000 : 100)
        }
      }
      // Without the rest the invariant is unproven: the scenario fails (section 5.2).
      // A canvas gone when it is measured fails too (canvasProblems on no sample).
      const drawn = samples.filter(Boolean)
      const problems = []
      if (state.firstDraw !== null && !rested) problems.push('rest not marked within 20 s of the first 3D frame')
      if (rested || state.firstDraw === null || drawn.length) problems.push(...canvasProblems({ first: state.firstSize, samples: drawn }, scale))
      // Every sample must find the canvas: one that did not is never covered by the others.
      if (drawn.length && drawn.length < samples.length) problems.push('no scene canvas when measured')
      const last = samples.filter(Boolean).at(-1)
      return { invariant: { key, problems, detail: last ? `${last.width}×${last.height} (CSS ${last.cssWidth}×${last.cssHeight})` : 'no canvas' }, renderer: state.renderer }
    },
  }
}

const scenarios = [
  loadScenario('phone-load', 'phone', 'en', false),
  loadScenario('phone-first', 'phone', 'en', true),
  loadScenario('desktop-load', 'desktop', 'en', false),
  loadScenario('desktop-first', 'desktop', 'en', true),
  ...(all ? [loadScenario('phone-load', 'phone', 'es', false), loadScenario('phone-first', 'phone', 'es', true), loadScenario('desktop-load', 'desktop', 'es', false), loadScenario('desktop-first', 'desktop', 'es', true)] : []),
  restScenario('/?intro=0', { pointer: true }),
  restScenario('/systems?intro=0'),
  restScenario('/research?intro=0'),
  ...(all ? [restScenario('/products?intro=0'), restScenario('/security?intro=0'), restScenario('/contact?intro=0')] : []),
  canvasScenario(1),
  canvasScenario(2),
].filter((scenario) => !only || only.includes(scenario.group))

async function runScenario(scenario) {
  const profile = PROFILES[scenario.profile]
  const browser = await chromium.launch({ args: BROWSER_ARGS })
  try {
    const context = await browser.newContext({
      viewport: profile.viewport,
      deviceScaleFactor: scenario.deviceScaleFactor ?? profile.deviceScaleFactor,
      isMobile: profile.isMobile ?? false,
      hasTouch: profile.hasTouch ?? false,
      locale: 'en-US',
      reducedMotion: 'no-preference',
    })
    await context.addInitScript(instrument, { nudgeSeen: !scenario.firstVisit, refuseWebgl, siteDocument: `/content/site.${scenario.locale}.json` })
    const tab = await context.newPage()
    const cdp = await context.newCDPSession(tab)
    await cdp.send('Performance.enable')
    await cdp.send('Network.enable')
    if (profile.network) await cdp.send('Network.emulateNetworkConditions', { offline: false, ...profile.network })
    if (profile.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu })
    await tab.goto(`${BASE}${scenario.path}`, { waitUntil: 'commit' })
    return await scenario.measure(tab, cdp, profile.viewport)
  } finally {
    await browser.close()
  }
}

// ---------------------------------------------------------------------------
// The guard (section 5.5): the CPU before and after every scenario; the RTX
// read and recorded, and gated only when it is the adapter.

let adapterIsNvidia = false
const guardLog = []
async function guard(when, scenario) {
  const before = cpus()
  const [utilization] = await Promise.all([gpuUtilization(), sleep(2000)])
  const cpu = cpuBusy(before, cpus())
  const memory = gpuMemory()
  guardLog.push({ when, scenario: scenario.name, cpu: Math.round(cpu * 10) / 10, rtx: utilization })
  const card = cardVerdict({ nvidia: adapterIsNvidia, utilization, memory, processes: adapterIsNvidia ? gpuProcesses() : [] })
  return { cpu, card }
}

class Stop extends Error {}

async function guardBefore(scenario) {
  let reading = await guard('before', scenario)
  if (reading.cpu >= CPU_BUSY_PERCENT || !reading.card.ok) {
    await sleep(5000)
    reading = await guard('before, again', scenario)
  }
  if (reading.cpu >= CPU_BUSY_PERCENT) throw new Stop(`the CPU is ${reading.cpu.toFixed(1)} % busy before ${scenario.name} (the limit is ${CPU_BUSY_PERCENT} %)`)
  if (!reading.card.ok) throw new Stop(reading.card.reason)
}

// ---------------------------------------------------------------------------
// The copy (section 5.4).

function run(command, commandArgs, options = {}) {
  return new Promise((done, fail) => {
    const child = spawn(command, commandArgs, { stdio: ['ignore', 'pipe', 'pipe'], ...options })
    let output = ''
    child.stdout.on('data', (chunk) => (output += chunk))
    child.stderr.on('data', (chunk) => (output += chunk))
    child.on('error', fail)
    child.on('close', (code) => (code === 0 ? done(output) : fail(new Error(`${commandArgs.slice(0, 2).join(' ')} exited ${code}:\n${output.slice(-2000)}`))))
  })
}

const VITE = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
const EXAMPLE_DOCUMENTS = { 'site.en': 'site.example.en.json', 'site.es': 'site.example.es.json', visual: 'visual.example.json' }

async function buildCopy(folder) {
  await run(process.execPath, [VITE, 'build', '--outDir', folder, '--emptyOutDir', '--logLevel', 'warn'], { cwd: ROOT, env: { ...process.env, OBSIDIAN_CONTENT: 'example' } })
  // The build copies public/ whole, the owner's documents and media included:
  // only the example stays, under the production names the page fetches.
  const content = join(folder, 'content')
  for (const name of readdirSync(content)) {
    if (!/^(site|profile)\.example\.(en|es)\.json$|^visual\.example\.json$/.test(name)) rmSync(join(content, name), { recursive: true, force: true })
  }
  for (const [document, example] of Object.entries(EXAMPLE_DOCUMENTS)) copyFileSync(join(CONTENT, example), join(content, `${document}.json`))
}

async function waitForServer() {
  for (const limit = Date.now() + 30_000; Date.now() < limit; await sleep(300)) {
    try {
      if ((await fetch(BASE)).ok) return
    } catch {
      // not up yet
    }
  }
  throw new Stop(`vite preview did not answer on ${BASE}`)
}

async function servedHashes() {
  const hashes = {}
  for (const document of Object.keys(EXAMPLE_DOCUMENTS)) {
    const response = await fetch(`${BASE}/content/${document}.json`)
    if (response.ok && (response.headers.get('content-type') ?? '').includes('application/json')) hashes[document] = sha256(Buffer.from(await response.arrayBuffer()))
  }
  return hashes
}

async function probeAdapter() {
  const browser = await chromium.launch({ args: BROWSER_ARGS })
  try {
    const tab = await browser.newPage()
    const renderer = await tab.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl')
      const info = gl?.getExtension('WEBGL_debug_renderer_info')
      return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null
    })
    return { renderer, chromium: browser.version() }
  } finally {
    await browser.close()
  }
}

const git = (...gitArgs) => execFileSync('git', gitArgs, { cwd: ROOT, encoding: 'utf8' }).trim()

// ---------------------------------------------------------------------------

function printResults(judged, invariants) {
  const unitOf = (key) => METRICS[metricId(key)].unit
  const show = (key, value) => (typeof value === 'number' ? `${unitOf(key) === 'ms' ? Math.round(value) : value.toFixed(1)}` : '—')
  for (const item of judged) {
    const { key, verdict, reason, hint, values, limit, skipped } = item
    if (skipped) {
      console.log(`  skip  ${key.padEnd(16)} ${skipped}`)
      continue
    }
    const numbers = values.filter((value) => typeof value === 'number')
    const range = numbers.length ? `${show(key, Math.min(...numbers))} · ${show(key, item.median)} · ${show(key, Math.max(...numbers))}` : 'no value'
    const label = { pass: 'pass', fail: 'FAIL', missing: 'MISS', inconclusive: 'INCO', new: 'new ' }[verdict]
    console.log(`  ${label}  ${key.padEnd(16)} ${range.padEnd(26)} ${unitOf(key).padEnd(5)} limit ${limit ?? '—'}${reason ? `  (${reason})` : ''}${hint ? `  (${hint})` : ''}`)
  }
  for (const { key, problems, detail } of invariants) {
    console.log(`  ${problems.length ? 'FAIL' : 'pass'}  ${key.padEnd(16)} ${detail}${problems.length ? `  (${problems.join('; ')})` : ''}`)
  }
}

async function main() {
  const accepted = existsSync(PERF_PATH) ? JSON.parse(readFileSync(PERF_PATH, 'utf8')) : null
  const folder = mkdtempSync(join(tmpdir(), 'obsidian-perf-'))
  let preview
  let measured = false
  const results = new Map() // key -> { values: [], causes: [], disturbed: false }
  const invariants = new Map() // key -> problems from every run
  const notes = []
  let stopped = null
  try {
    console.log(`check:perf: building the example copy of the working tree in ${folder}`)
    await buildCopy(folder)
    preview = spawn(process.execPath, [VITE, 'preview', '--outDir', folder, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' })
    await waitForServer()
    const indexHtml = readFileSync(join(folder, 'index.html'), 'utf8')
    const served = await servedHashes()
    const example = Object.fromEntries(Object.entries(EXAMPLE_DOCUMENTS).map(([document, file]) => [document, sha256(readFileSync(join(CONTENT, file)))]))
    const fullName = JSON.parse(readFileSync(join(CONTENT, EXAMPLE_DOCUMENTS['site.en']), 'utf8')).identity.fullName
    const problems = copyProblems({ indexHtml, fullName, served, example })
    if (problems.length) throw new Stop(`the measured copy does not carry the example: ${problems.join('; ')}`)

    const probe = await probeAdapter()
    const verdict = adapterVerdict(probe.renderer)
    if (!verdict.ok) throw new Stop(verdict.reason)
    adapterIsNvidia = verdict.nvidia
    const provenance = {
      adapter: verdict.adapter.device,
      backend: verdict.adapter.backend,
      cpu: { model: cpus()[0].model.trim(), cores: cpus().length },
      chromium: probe.chromium,
      playwright: PLAYWRIGHT_VERSION,
      bundle: readdirSync(join(folder, 'assets')).find((name) => /^index-.*\.js$/.test(name)) ?? null,
      indexHtml: sha256(indexHtml),
      content: served,
      commit: git('rev-parse', 'HEAD'),
      uncommitted: git('status', '--porcelain') !== '',
      date: new Date().toISOString().slice(0, 10),
    }
    console.log(`check:perf: ${verdict.adapter.name} · ${provenance.cpu.model} (${provenance.cpu.cores} threads) · Chromium ${provenance.chromium} · ${provenance.bundle} · ${provenance.commit.slice(0, 7)}${provenance.uncommitted ? ' with uncommitted changes' : ''}`)
    const match = compareProvenance(accepted?.accepted, provenance)
    if (match && !match.cpu) throw new Stop(`another CPU than the accepted one (${accepted.accepted.cpu.model}, ${accepted.accepted.cpu.cores} threads): another machine needs its own baseline, accepted by a commit that names spec 019`)
    if (match && !match.adapter) console.log(`check:perf: another adapter than the accepted one (${accepted.accepted.adapter}): P-3 and P-7 are skipped, --update refuses`)
    for (const warning of match?.warnings ?? []) console.log(`check:perf: warning, ${warning} than the accepted run`)
    if (diagnostic) console.log(`check:perf: diagnostic run (${diagnostic}): --update refuses`)
    console.log(`check:perf: ${scenarios.length} scenarios × ${runs} runs, round robin`)

    for (let round = 1; round <= runs; round++) {
      for (const scenario of scenarios) {
        await guardBefore(scenario)
        let outcome
        let disturbed = false
        for (let attempt = 1; attempt <= 2; attempt++) {
          outcome = await runScenario(scenario)
          measured = true
          const after = await guard('after', scenario)
          disturbed = after.cpu >= CPU_BUSY_PERCENT
          if (!disturbed) break
          console.log(`  run ${round} of ${scenario.name}: the CPU was ${after.cpu.toFixed(1)} % busy, ${attempt === 1 ? 'measured again' : 'kept as inconclusive'}`)
        }
        const renderer = normaliseAdapter(outcome.renderer)
        if (renderer && renderer.name !== verdict.adapter.name) throw new Stop(`${scenario.name} drew on ${renderer.name}, not on ${verdict.adapter.name}`)
        for (const note of outcome.notes ?? []) notes.push(`run ${round}, ${scenario.name}: ${note}`)
        if (outcome.invariant) {
          const { key, problems: found, detail } = outcome.invariant
          const entry = invariants.get(key) ?? { key, problems: [], detail }
          entry.problems.push(...found.map((problem) => `run ${round}: ${problem}`))
          entry.detail = detail
          invariants.set(key, entry)
        } else {
          for (const key of scenario.keys) {
            const entry = results.get(key) ?? { values: [], causes: [], disturbed: false }
            entry.values.push(outcome.values[key] ?? null)
            if (outcome.causes[key]) entry.causes.push(outcome.causes[key])
            entry.disturbed ||= disturbed
            results.set(key, entry)
          }
        }
        console.log(`  run ${round}: ${scenario.name} ${scenario.keys.map((key) => `${key.split(' ')[0]} ${outcome.values?.[key] != null ? (METRICS[metricId(key)]?.unit === 'ms' ? Math.round(outcome.values[key]) : outcome.values[key].toFixed?.(1)) : outcome.invariant ? (outcome.invariant.problems.length ? 'fails' : 'holds') : '—'}`).join(', ')}`)
      }
    }

    // The verdicts.
    const judged = [...results].map(([key, entry]) => {
      if (match && !match.adapter && METRICS[metricId(key)].card) return { key, verdict: 'skipped', skipped: 'another adapter than the accepted one', values: entry.values }
      const limit = accepted?.metrics?.[key]?.limit
      return { key, values: entry.values, limit, ...judge(key, entry.values, limit, entry) }
    })
    console.log('')
    console.log(`check:perf: min · median · max of ${runs} run${runs > 1 ? 's' : ''}`)
    printResults(judged, [...invariants.values()])
    for (const note of notes) console.log(`  note: ${note}`)
    const verdicts = [...judged.filter((item) => item.verdict !== 'skipped').map((item) => item.verdict), ...[...invariants.values()].map((item) => (item.problems.length ? 'fail' : 'pass'))]
    const range = (values) => (values.length ? `${Math.min(...values).toFixed(1)} to ${Math.max(...values).toFixed(1)}` : 'none')
    const cpuWhen = (when) => guardLog.filter((entry) => entry.when.startsWith(when)).map((entry) => entry.cpu)
    const rtx = guardLog.map((entry) => entry.rtx).filter((value) => value !== null)
    console.log(`check:perf: guard, CPU busy ${range(cpuWhen('before'))} % before the scenarios and ${range(cpuWhen('after'))} % after; RTX ${rtx.length ? `${Math.min(...rtx)} to ${Math.max(...rtx)} % used` : 'not read'}`)

    if (!accepted && !update) {
      console.log('check:perf: no scripts/checks/perf.json yet: the medians above are accepted only by --update')
      process.exitCode = 3
      return
    }
    if (update) {
      const refusal = updateRefusal({ judged: judged.filter((item) => item.verdict !== 'skipped'), provenance: match, diagnostic, stopped: false }) ??
        (invariants.size && [...invariants.values()].some((item) => item.problems.length) ? 'the canvas invariant fails' : null)
      if (refusal) {
        console.log(`check:perf: --update refuses: ${refusal}`)
        process.exitCode = Math.max(1, exitCode({ verdicts }))
        return
      }
      const next = updateLimits(accepted, judged.map(({ key, values }) => ({ key, values })), { date: provenance.date, provenance })
      if (next === accepted) console.log('check:perf: --update, no limit changed; perf.json left as it was')
      else {
        writeFileSync(PERF_PATH, `${JSON.stringify(next, null, 2)}\n`)
        const changed = Object.keys(next.metrics).filter((key) => JSON.stringify(next.metrics[key]) !== JSON.stringify(accepted?.metrics?.[key]))
        console.log(`check:perf: --update wrote ${changed.length} limit${changed.length === 1 ? '' : 's'}${accepted ? '' : ' and the accepted provenance'}: ${changed.join(', ')}`)
      }
      process.exitCode = 0
      return
    }
    process.exitCode = exitCode({ verdicts })
  } catch (error) {
    if (!(error instanceof Stop)) throw error
    stopped = error.message
  } finally {
    preview?.kill()
    rmSync(folder, { recursive: true, force: true })
  }
  if (stopped) {
    if (measured) {
      console.log(`check:perf: stopped, incomplete: ${stopped}`)
      const partial = [...results].map(([key, entry]) => `${key} ${entry.values.map((value) => (typeof value === 'number' ? value.toFixed(1) : '—')).join(' / ')}`)
      for (const line of partial) console.log(`  measured: ${line}`)
    } else console.log(`check:perf: refused: ${stopped}`)
    process.exitCode = 3
  }
}

await main()
