# 019: A Performance Gate

**Status:** draft, revised on 2026-12-02 after audit 1 (`audit-1.md`) and the probes of section 10; to be audited again (audit 2) and accepted by the owner before anything is built. Asked for by pending item dt-14 (load audit of 2026-11-14, finding M-4). Decisions D-1 to D-4 taken by the owner on 2026-11-21 (section 3); D-5 to D-7 are the owner's to take (section 11). It adds a gate, so it is a large change (spec 012): spec, independent audit recorded next to it, revision, build, gates, visual verification, and commits that name it.
**Builds on:** spec 018 (idle cadence, ticks by sector, caching), dt-53 (the scene's clock no longer restarts when the frame loop changes at rest), the GPU plexus of dt-12 (C-3), `check:budget` (spec 010, H-07: the ratchet this gate imitates), `scripts/lib/gpu-guard.mjs` (the owner's rule of one large GPU job at a time, `AGENTS.md`), and the load audit of 2026-11-14: its thresholds and its scripts `medir.mjs` and `reposo.mjs`, which stay outside the repository.

## 1. Problem

`check:budget` is a ratchet on bytes: the first view may not grow past its last accepted gzip size plus 1 %. It says nothing about what a visitor waits for or what the page costs while it stays open. No gate measures:

- when the owner's name becomes readable, and when the first 3D frame is drawn;
- long tasks on the main thread during the first view;
- how busy the main thread is at rest and with the pointer moving;
- frames drawn at rest, draw calls per frame, the canvas size.

Every one of these regressed or improved in November without a gate noticing: the idle scene of spec 018 took the main thread at rest from 99.3 % to 24.6 % with the CPU slowed 4× (6.7 % once the plexus moved to the GPU), the GPU plexus took the moving case from 38.6 % to 16.5 % (both measured by hand with scratch scripts), and nothing stops a later change from undoing either.

## 2. Outcome

`npm run check:perf` builds nothing. It serves `dist/` with `vite preview` (the production security headers, as `check:layout`), opens it in Playwright's Chromium on the machine's graphics card, runs every scenario three times, and compares each metric's median with its limit in `scripts/checks/perf.json`. It prints, per metric, the minimum, median and maximum of the runs, the limit and the verdict, and exits with:

- 0 when every metric is within its limit;
- 1 when a metric is past its limit;
- 2 when nothing failed but a metric is inconclusive (its runs spread more than its margin);
- 3 when it refused to measure (section 5.5: a busy card or CPU, a software adapter, another machine than the accepted one).

`--update` lowers limits and never raises them (section 5.3), `--all` widens the scope (section 4.3), `--runs=5` takes five runs instead of three.

## 3. Decisions taken (owner, 2026-11-21)

- **D-1 What fails: a ratchet per metric.** The limit is the last accepted median plus a margin, it only goes down, and a higher limit needs a spec that says why, as for `check:budget` (spec 021 makes `scripts/checks/` a large change, so a raised limit cannot pass unnoticed). The targets of section 4.2 stay in this spec as the direction, not as limits: P-1 and P-2 cannot meet theirs while the intro hides the name, and the owner keeps the intro as it is (dt-11, 2026-11-21).
- **D-2 Where it runs: on the owner's machine only.** A CI runner has no GPU: SwiftShader would make the frame metrics measure the software renderer, and shared runners make timings noisy. A CI variant can come later with wider margins for P-1 to P-4 only.
- **D-3 Runs per measurement: three, and the median.** Five (`--runs=5`) before a stage's acceptance.
- **D-4 How it gates: a standalone check, run on demand.** Named in `AGENTS.md` next to `check:layout -- --worlds`: run it when a change touches the scene (`src/features/scene/`), the app shell (`src/app/`), the build (`vite.config.ts`, `package.json` dependencies) or what the first view loads, and with `--all --runs=5` before a stage's acceptance. It is neither an item of the definition of done nor a pre-push requirement; the draft's "step of the definition of done" under D-2 contradicted this and is dropped (audit 1, item 1). A pre-push requirement is reconsidered only if a regression gets through.

## 4. Scenarios and metrics

### 4.1 What every scenario shares

- **Server.** `dist/` served by `vite preview` on port 4180 (`--strictPort`), so it clashes neither with the preview's own 5181 nor with `check:layout`'s 4179. The preview sends the production security headers (`vite.config.ts`). It compresses with gzip only, never brotli (section 10); production sends brotli to Chromium, 4 % smaller on the main bundle. Accepted: the network-throttled metrics are slightly pessimistic, the same way in every run.
- **Content.** Per D-5 (pending, section 11). Recommended: the committed example, served by the check itself, which answers `/content/site.{en,es}.json` with the example documents and `/content/visual.json` with `visual.example.json`, so an edit the owner publishes never moves a limit. The static HTML of each page keeps whatever content built `dist/` (its prerendered text is hidden once the app starts); the content kind and the hashes of the served documents go into the provenance (section 5.4).
- **Browser.** Playwright's Chromium in its headless shell, launched with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, and with `--force_low_power_gpu` if the owner picks the integrated GPU (D-7, recommended). Without those flags the headless shell draws with SwiftShader; with them it draws on the hardware adapter at no more than 60 animation frames a second, whatever the monitor (section 10). The new headless mode and a headed window follow the display instead (165 Hz on the owner's screen), which would make the rest 27.5 frames a second there and the full rate 165, so they are not used.
- **A fresh browser for every run of every scenario** (Playwright starts each on a new temporary profile). Neither the HTTP cache nor the GPU process's compiled shaders carry over: every load is a cold first view, and P-3 does not get faster from the second run on. Locale `en-US` (the bare `/` follows the visitor's language), reduced motion off.
- **Storage, set before any page script (`addInitScript`).** `localStorage['obsidian-cube:nudge-seen'] = '1'` in every scenario except the two first visits (P-1b, P-2b): the nudge keeps the scene busy for six seconds (`useCubeNudge.ts`) and would delay the rest. No other key: `?intro=0` skips the intro where a scenario says so.
- **Times** are taken from navigation start (the page's `performance.now()` origin).
- **Profiles.**
  - *phone*: 390×844, device scale 3, mobile and touch, CPU 4× (`Emulation.setCPUThrottlingRate`), slow 4G (`Network.emulateNetworkConditions`: 150 ms latency, 1.6 Mbit/s down, 750 kbit/s up, Lighthouse's mobile values);
  - *desktop*: 1920×1080, device scale 1, no throttling;
  - *laptop*: 1366×768, device scale 1, CPU 4×, no network throttling.

### 4.2 The metrics

| Id | Metric | Profile and page | From → to | Margin (floor) | Probe, 2026-12-02, RTX 4090 (section 10) | Target (load audit, 2026-11-14) |
|---|---|---|---|---|---|---|
| P-1a | Name readable, load cost | phone, `/?intro=0` | navigation start → the later of the first contentful paint and the first animation frame in which `.stage-top h1` has a box and it and every ancestor are displayed, visible and at an opacity of at least 0.99 | 10 % (100 ms) | 3.73 and 3.75 s | < 2.5 s |
| P-1b | Name readable, first visit | phone, `/`, empty storage: the intro plays | as P-1a | 10 % (100 ms) | 6.79 and 6.80 s | none while the intro hides the name (dt-11) |
| P-2a | Name readable, load cost | desktop, `/?intro=0` | as P-1a | 10 % (100 ms) | 0.50 to 0.52 s | < 1.0 s |
| P-2b | Name readable, first visit | desktop, `/`, empty storage | as P-1a | 10 % (100 ms) | 3.17 to 3.23 s | none (dt-11) |
| P-3 | First 3D frame | phone, P-1b's run | navigation start → the first draw call on the scene canvas, with the cause of the start (compiled shaders or the 3 s fallback, section 5.1) | 10 % (100 ms) | 4.61 and 4.62 s | < 3.0 s |
| P-4 | Total blocking time | phone, P-1a's run | the sum of (duration − 50 ms) over the long tasks that start between the first contentful paint and 5 s after the first 3D frame | 10 % (250 ms) | 0.25 and 0.42 s | set from the first baseline |
| P-5 | Main thread busy at rest | laptop, each page in scope | the rest window: 6 s from the start of the rest (section 5.2); `TaskDuration` over wall time, from CDP `Performance.getMetrics` | 3 points | 7.0 % (cube page), 12.4 % (RESEARCH) | < 30 % |
| P-6 | Main thread busy with the pointer moving | laptop, P-5's run, right after its window | 4 s of pointer moves, one every 100 ms, sweeping from 35 % to 65 % of the width at 45 % of the height and back: over the cube, where the pointer's raycast and the scene's parallax both run | 3 points | 14.0 %, 26.2 % | set from the first baseline |
| P-7 | Frames drawn per second at rest | laptop, P-5's window | animation frames with at least one scene draw call, per second | 3 frames | 30 (about 27 on the integrated GPU) | ≤ 30 |
| P-8 | Draw calls per drawn frame at rest | laptop, P-5's window | scene draw calls over drawn frames | 2 calls | 35.9 (cube page) | < 40 |
| P-9a | Canvas size, density 1 | desktop, `/?intro=0` | at the rest (section 5.2) | none: equals the CSS size | 1920×1080 | 1920×1080 |
| P-9b | Canvas size, density 2 | desktop at device scale 2, `/?intro=0` | at the first 3D frame, then every second until the rest | none: the first frame at 1.5× the CSS size, never above 2× | 2880×1620, then 3360×1890 (2880×1620 throughout on the integrated GPU) | the pixel budget of dt-03 |

The name is readable at the later of the two moments because the document can hold a visible name before anything is painted: in the probe the predicate held about 280 ms (desktop) and 490 ms (phone) before the first contentful paint, and the name appeared with that paint. On a first visit the intro reveals the name after the first paint, and the predicate decides.

P-4 comes from the `?intro=0` run on purpose: on a first visit the intro holds the first contentful paint back until the scene's long tasks are over, so a total counted after it reads 0. The load audit's scripts read exactly that on the phone profile, a total blocking time of 0 with long tasks of up to 468 ms, and the probe read 0 again on both first visits.

P-7 also warns, without failing, under 20 drawn frames a second at rest: the worlds would stop looking alive, and spec 018 keeps them moving at 30.

P-9 is an invariant, not a ratchet. The density monitor of `SceneLayer.tsx` starts the canvas at the screen's density capped at 1.5 and moves it in steps of 0.25 between 1.25 and 2 with the frame rate, so the exact size after the first frame depends on the card and would flap (audit 1, item 5); what must hold is the start and the ceiling.

### 4.3 Scope

Per D-6 (pending, section 11). Recommended:

- **By default:** P-1 to P-4 and P-9 on `/`; P-5 to P-8 on three pages: the cube page (`/?intro=0`: cube mode over the AGENTIC world, the slowest world on the integrated GPU in this revision's probe), RESEARCH (`/research?intro=0`, the world that costs the main thread the most, section 10) and SYSTEMS (`/systems?intro=0`, the slowest after RESEARCH on the integrated GPU in November, dt-03). A face page opens on its face, not in cube mode.
- **`--all`:** also `/es` for P-1 to P-4, and PRODUCTS, SECURITY and CONTACT for P-5 to P-8. With `--runs=5` before a stage's acceptance.

## 5. Design

### 5.1 Instrumentation

Installed with `addInitScript`, before any page script:

- **Draw calls.** `drawArrays`, `drawElements`, `drawArraysInstanced`, `drawElementsInstanced` and `drawRangeElements` of `WebGLRenderingContext.prototype` and `WebGL2RenderingContext.prototype` are wrapped, and so are the instanced draws of the `ANGLE_instanced_arrays` extension object when a WebGL 1 context asks for it. A call counts for the scene only when `this.canvas` is in the document and inside `.cube-canvas`. `hasWebGL()`'s probe canvas is never in the document and the art mode's canvas sits in `.art-mode__canvas`, outside `.cube-canvas`: neither counts. Both are counted apart, so a change that makes either draw shows in the output.
- **Drawn frames.** A `requestAnimationFrame` sampler stamps each animation frame in which the scene's draw count changed. At rest the canvas draws on `invalidate` (frame loop `demand`) while `IdleTicker`'s own animation frames keep coming: counting animation frames would say 60 at rest, counting drawn frames says 30 (section 10).
- **Name readable.** The same sampler tests P-1's predicate on every frame until it holds, then stops testing.
- **Paint and long tasks.** `PerformanceObserver` with `buffered: true` for `paint` (first contentful paint) and `longtask`.
- **The scene's own marks.** In the build of this spec `SceneLayer.tsx` gains two User Timing marks: `performance.mark('scene-ready', { detail: 'compiled' })` or `{ detail: 'timeout' }` where it sets `ready`, and `performance.mark('scene-rest')` each time the rest starts (`useSceneIdle` turns true). User Timing costs a visitor nothing and shows in any profiler. Without the first, a first frame drawn by the 3 s fallback would read as a regression of the shader compiler; the second is section 5.2.
- **Busy time.** CDP `Performance.getMetrics` (`TaskDuration`, `Timestamp`) at the start and the end of a window.
- **Its own cost.** One animation-frame callback per frame and a counter per draw call. The build measures P-5 on the cube page with and without the sampler once and writes the difference here.

### 5.2 The rest: the scene's mark, checked by the cadence

The window of P-5, P-7 and P-8 starts at the scene's `scene-rest` mark (section 5.1), the moment `useSceneIdle` reports the rest: five seconds after the scene stops being busy and the last input, however long a busy state (a face transition, the intro, the nudge) delayed it. No input is sent before a window. The mark only says when to start measuring; what the rest costs is measured: if the mark comes but the canvas keeps drawing at full rate, P-7 fails.

Audit 1 (item 4) proposed detecting the rest from the cadence alone. On a weaker card a heavy world draws near the rest's rate while still busy: RESEARCH drew 43 to 47 frames a second at full rate on the integrated GPU in November (dt-03), without the CPU slowed. A cadence rule would take a slower case for the rest. The mark is exact, and it cannot make a regression pass.

If no mark comes within 20 s of the first 3D frame, the window starts at that moment anyway and the scenario is marked `rest not detected`. P-7 then measures whatever rate the canvas keeps, and fails against its limit when it is the full rate, which is what undoing spec 018 must produce (acceptance 2). Nothing waits forever.

### 5.3 The ratchet and the verdict

- **`scripts/checks/perf.json`:** `{ "accepted": { provenance }, "metrics": { "<id> <page>": { "limit", "unit", "acceptedMedian" } } }`.
- **Check.** A median at or under its limit passes, over it fails. A metric whose runs spread (maximum minus minimum) more than its margin is inconclusive: printed with its runs and counted in exit code 2 unless something failed. The remedy is a quieter machine or `--runs=5`, never a wider margin.
- **`--update`.** A new metric gets `median + margin`. An existing limit is lowered to `median + margin` only when that is at least one margin below it (a real gain), and is otherwise left as it is: with audit 1's `min(old limit, median + margin)` every lucky run would lower the limit into the noise, and the next ordinary run would fail. It refuses when any metric failed or is inconclusive, or on a provenance mismatch. It never raises a limit.
- **Margins.** Times: 10 % of the median, at least 100 ms (the probe's repeated runs spread at most 61 ms on the desktop profile and 26 ms on the phone's). Total blocking time: 10 %, at least 250 ms (its two runs spread 168 ms). Busy shares: 3 points. Frames at rest: 3. Draw calls: 2. The build checks them against three consecutive runs (acceptance 1) and corrects them here before the first `--update`.
- **A hint** when a median sits more than two margins under its limit: run `--update` to lock in the gain.

### 5.4 Provenance

`perf.json`'s `accepted` block records: the adapter (vendor and device from `UNMASKED_RENDERER_WEBGL`, normalised by dropping the device id and the shader model: `AMD Radeon(TM) Graphics, D3D11` or `NVIDIA GeForce RTX 4090, D3D11`), the backend, the CPU (model and logical cores, `os.cpus()`), the Chromium and Playwright versions, the content kind and the hashes of the served documents, the commit and the date.

A run compares only against limits accepted on the same adapter and CPU:

- **Another adapter:** the metrics that depend on the card, P-3 (shader compile) and P-7 (the cadence), are skipped with a message; the others are compared; `--update` refuses.
- **Another CPU:** nothing is compared (exit 3). Another machine needs its own baseline, accepted by a commit that names this spec.
- **Another Chromium or content:** compared, with a warning; `--update` needs the run to pass first.

### 5.5 The guard: the card and the CPU

The owner's rule (`AGENTS.md`, one large GPU job at a time): measure the card before using it, and never stop a job another session started. Before every scenario and after it the check samples the card (`scripts/lib/gpu-guard.mjs`, extended with the median of five `utilization.gpu` readings over 2.5 s) and the CPU (`os.cpus()` times over 2 s), and:

- **refuses (exit 3) on a software adapter** (SwiftShader, Microsoft Basic Render, llvmpipe): not comparable;
- **refuses when the adapter is the NVIDIA card and it is busy** (utilization at or over 15 % before the run) **or nearly full** (less than 1 GiB free, `fitsOnGpu` with 1,024 MB, so a loaded model is never pushed into system memory, the failure that froze the machine on 2026-11-14), naming the processes on the card (`gpuProcesses`) and stopping none of them;
- **refuses when the CPU is busy** (at or over 25 % before the run);
- **discards and repeats a run once** when either becomes busy during it; a second disturbance makes the metric inconclusive.

Without `nvidia-smi` (another machine, no NVIDIA card) the card's part is skipped and the output says so; the CPU part still applies. The build sets both thresholds from readings of this machine at rest and writes them here.

### 5.6 Files

`scripts/check-perf.mjs` (the gate), `scripts/lib/perf.mjs` (pure: margins, comparison, the update rule, the spread, provenance normalisation and matching, the window's start from the mark or the fallback, the cadence over a window, total blocking time), `scripts/checks/perf.test.ts`, `scripts/checks/perf.json`, `scripts/lib/gpu-guard.mjs` (`gpuUtilization`) and its test, `src/features/scene/SceneLayer.tsx` (the two marks), `package.json` (`check:perf`), `AGENTS.md`, `docs/architecture.md` (a row in "Rules and their gates"), `docs/roadmap.md`, `specs/README.md`. The old scripts are not copied: what the check needs is rewritten, and everything committed passes `check:privacy`.

## 6. Time

From the probe's runs (section 10), one run of the default scope:

| Part | Scenarios | Each | Total |
|---|---|---|---|
| Phone (P-1, P-3, P-4) | 2 loads (`?intro=0`, first visit) | about 10 s: the first 3D frame near 4.7 s, then the 5 s window of P-4, with the browser's start and close | 20 s |
| Desktop (P-2) | 2 loads | about 5 s | 10 s |
| Laptop (P-5 to P-8) | 3 pages | about 17 s: the first frame near 2 s, the rest about 4 s later, the 6 s window, the 4 s of pointer moves | 51 s |
| Canvas (P-9) | 2 loads | about 8 s, to the rest | 16 s |
| The guard | before and after each of the 9 scenarios | about 5 s | 45 s |

About 2.4 minutes a run, so about **7 minutes** for the three runs of the default, about **13** with `--all`, and about **22** with `--all --runs=5`. The draft's "about 4 minutes" did not hold (audit 1, item 8). The guard is a third of it; the build may sample it once per run instead of per scenario if a disturbance shows in the timings anyway, and corrects this table after the first prototype.

## 7. Non-goals

- Fixing any metric. This spec measures and holds the line; the intro (dt-11), splitting the JS (M-1) and the rest of C-5 have their own items.
- Measuring production. `check:live` checks the live site's use cases, and the external checks of acceptance 7 measure the visitor's view.
- CI (D-2), and Safari and iOS: Playwright's WebKit has no CDP throttling.
- The visual result of the scene: `check:layout -- --worlds` and the walkthrough cover it.

## 8. Acceptance

1. `npm run check:perf` passes on `main` with the accepted limits, and three consecutive runs on an unchanged tree give the same verdict, none inconclusive.
2. On a scratch branch where spec 018's cadence is undone (the canvas's frame loop always `always`), P-7 and P-5 fail on every page in scope.
3. On a scratch branch where the AGENTIC plexus runs on the CPU (`agenticWorld.tsx` without its `gpuDisplacement`), P-6 or P-5 fails on the cube page. The build records which one; if neither fails at its margin, the scenario or the margin is wrong and this spec is revised before acceptance.
4. Two `--update` runs on an unchanged tree leave `perf.json` unchanged.
5. With the accepted adapter edited to another device in a scratch copy of `perf.json`, P-3 and P-7 are skipped and `--update` refuses; with the CPU edited, the run refuses with exit 3.
6. With a busy card (a fake `nvidia-smi` in the unit tests) the check refuses, names the processes and stops nothing.
7. Once, written down here, not a gate: WebPageTest on a real mid-range Android (4G, three runs, median), PageSpeed Insights, and the owner's laptop on battery.

## 9. Validation

- Unit tests, no browser: the comparison, the update rule (never raised; lowered only by a real gain), the spread, provenance normalisation and matching, the window's start (the mark, or the 20 s fallback when it never comes), the cadence over synthetic frame series, total blocking time from long tasks, the guard's verdicts from fake `nvidia-smi` output and CPU samples.
- The definition of done, `check:privacy` over the new files, the change audit of the build's diff (spec 012), the row in `docs/architecture.md` and the mention in `AGENTS.md`.
- The independent audit of this revision (audit 2) before the build.

## 10. Probes, 2026-12-02

Run on the owner's machine (AMD Ryzen 9 7950X3D, 32 threads, with its integrated Radeon graphics and an RTX 4090; a 165 Hz display) with Playwright 1.60 and its Chromium 148.0.7778.96. The scripts stay in the session's scratch space; the check rewrites what it needs (section 5.6).

**The adapter, by launch mode** (`UNMASKED_RENDERER_WEBGL`; `WEBGL_debug_renderer_info` was exposed in every mode):

| Launch | Adapter | Animation frames per second, empty page |
|---|---|---|
| Headless shell (Playwright's default), no flags | SwiftShader (Vulkan, software) | 60.4 |
| Headless shell, `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` | NVIDIA GeForce RTX 4090, D3D11 | 60.2 |
| Headless shell, `--use-angle=swiftshader` | SwiftShader | 60.4 |
| New headless (`channel: 'chromium'`), with or without those flags | RTX 4090, D3D11 | 165.5 |
| Headed, window off screen | RTX 4090, D3D11 | 156.2 |
| Headless shell, the hardware flags and `--force_low_power_gpu` | AMD Radeon(TM) Graphics (the integrated GPU), D3D11 | not measured |

So: the default headless mode measures the software renderer, which is why the check passes the hardware flags; the headless shell then draws at most 60 frames a second whatever the display, while the other two follow the 165 Hz screen. The integrated GPU the load audit measured on in November (Windows' graphics setting for Playwright's Chromium, chosen by the owner on 2026-11-14) is no longer used: the setting is kept per executable path, and every Playwright update installs Chromium under a new one. A launch switch picks it without any Windows setting: `--force_low_power_gpu`, spelled with underscores (the hyphenated `--force-low-power-gpu` and `--use-angle=d3d11on12` left the RTX in place). `chrome://gpu`, where the adapters' identifiers would be listed, does not open in the headless shell.

**Compression.** `vite preview` (Vite 8.3.4) compresses with gzip only: its compression middleware runs with brotli off and a 1 KiB threshold. Production (CloudFront) answered the same main bundle, 1,256,704 bytes raw, with brotli in 344,958 bytes and with gzip in 358,647: 4 % apart. A build of `feat/visual-direction-023` served by the preview sent its 1,256,536-byte main bundle gzipped, 352,058 bytes, to a browser that accepts both, and uncompressed to one that accepts only brotli. The preview also marks every file `no-cache` where production keeps hashed files a year; with a fresh browser per run (section 4.1) that changes nothing.

**The site.** The same build, the example content, served by the preview, drawn on the RTX 4090 (its utilization was 1 % before and after) unless the row says otherwise; the probe's fixed waits stood in for the marks of section 5.1, which do not exist yet.

| What | Result |
|---|---|
| Drawn frames per second, cube page, 1366×768, nothing touched | 47 in the first second, 60 for three seconds, 30 from about 4 s after the first frame (the rest), back to 60 for the 4 s of pointer moves and the 5 s after them, then 30 again. Animation frames stayed near 60 the whole time (58.5 a second on average), so drawn frames are what separate the rest from full rate |
| Draw calls per drawn frame, cube page | 35.9; none on any other canvas (the probe canvas of `hasWebGL()` draws nothing) |
| Main thread busy, laptop profile (CPU 4×), at rest and with the pointer moving | cube page 7.0 % and 14.0 %; RESEARCH 12.4 % and 26.2 %. Full rate held at 59 to 60 with the CPU slowed, on this card |
| Canvas, desktop | Device scale 1: 1920×1080 throughout. Device scale 2: 2880×1620 at the first frame (1.5×), 3360×1890 (1.75×) four seconds later, no further step once the rest began |
| Name readable, desktop, three runs each | `?intro=0`: the predicate held at 217, 225 and 245 ms and the first contentful paint came at 496 to 524 ms, so the name became readable with that paint; first 3D frame 1,027 to 1,065 ms. First visit: 3,171 to 3,232 ms; first 3D frame 957 to 1,018 ms |
| Phone profile, two runs each | `?intro=0`: first contentful paint 3,732 and 3,752 ms (the predicate held at 3,246 and 3,251 ms); first 3D frame 4,776 and 4,802 ms; total blocking time 415 and 247 ms (six long tasks, the longest 335 ms). First visit: name 6,789 and 6,800 ms, first 3D frame 4,609 and 4,622 ms, total blocking time 0 |
| Wall time | about 10 s per phone load, 5 s per desktop load, 22 s per laptop page with the probe's fixed waits |
| The integrated GPU (`--force_low_power_gpu`), the same scenarios | Cube page: full rate 49 to 51 drawn frames a second, the rest wobbling between 24 and 31 a second (about 27 on average), 36 draw calls per frame. Busy with the CPU slowed: 5.9 % and 12.4 % on the cube page, 14.1 % and 25.8 % on RESEARCH, which held 60 and an even 30. At device scale 2 the canvas stayed at 2880×1620, where on the RTX it had stepped to 3360×1890 |

What follows for the design: drawn frames, not animation frames (section 5.1); P-4 on the `?intro=0` run (section 4.2); the name at the later of the predicate and the first paint (section 4.2); P-9 as an invariant, since the same page settled at two different densities on the two cards; margins from the spreads above (section 5.3); and the busy shares barely move between the cards (5.9 against 7.0 %, 14.1 against 12.4 %), as expected of the main thread, while the frame rate does.

## 11. Decisions for the owner

- **D-5 What content it measures.** (a) The committed example, served by the check (section 4.1): a text the owner publishes never moves a limit, and a limit that moves means code changed. (b) Whatever built `dist/`: the owner's real content, closer to the live site, but an edit in the admin (a longer text, a new image) can fail the gate with no code change. Recommended: (a). The real content's weight is already held by `check:budget`, and its layout by `check:layout`.
- **D-6 The scope of a default run.** (a) The cube page and the two heaviest worlds (RESEARCH, SYSTEMS) by default, all six faces and `/es` with `--all` before a stage's acceptance: about 7 minutes, and 13 with `--all` (section 6). (b) All six faces every time, `/es` only with `--all`: about 10 minutes. Recommended: (a). Each world has its own code, so a regression in PRODUCTS, SECURITY or CONTACT is caught at the next acceptance instead of at once; the three default pages are the costliest the probes found (section 4.3).
- **D-7 The graphics card of record.** (a) The integrated Radeon, chosen at launch with `--force_low_power_gpu`. It is closer to a visitor's laptop: the AGENTIC world drew 49 to 51 frames a second at full rate on it against 60 on the RTX, so a regression in what the scene costs the card shows here first. It never touches the RTX, so the check never waits for the owner's local models and never disturbs them: the GPU rule holds by construction. Its rest wobbles (24 to 31 frames each second, about 27 on average), which the 6 s average and P-7's margin absorb. (b) The RTX 4090, with the hardware flags alone: steadier (an exact 30 at rest and 60 at full rate), but it shares the card with the local models, so the guard refuses while one is busy (at 13:05 on the day of these probes it was at 81 %), and its frame rates flatter the site. Recommended: (a). If a Chromium update drops the switch, the adapter in the provenance changes, the card's metrics are skipped and `--update` refuses (section 5.4), so the change cannot pass unseen.

## 12. Audit 1, answered

| # | Finding (audit 1) | Answer in this revision |
|---|---|---|
| 1 | Section 4 read as open options; D-2's "step of the definition of done" contradicted D-4 | Section 3: D-1 to D-4 written as decisions with their date; the definition-of-done step is dropped and `AGENTS.md` will name the check next to `check:layout -- --worlds` |
| 2 | Probe first: the adapter of the headless Chromium, `WEBGL_debug_renderer_info`, the compression of `vite preview` | Section 10: the headless shell draws with SwiftShader unless launched with the hardware flags, which the check uses (section 4.1); the extension is exposed in every mode; the preview compresses with gzip, production with brotli, 4 % apart |
| 3 | The scenario of each metric; P-1 and P-2 as two variants; P-9 at device scale 2 | Sections 4.1 and 4.2: page, profile, storage, throttling, predicate and window per metric; P-1a/P-1b and P-2a/P-2b; P-9b at device scale 2 |
| 4 | Instrumentation: draw calls filtered to the scene's canvas, frames as draws per animation frame, buffered observers, the rest from the cadence, the first frame's cause | Sections 5.1 and 5.2. The first frame's cause and the start of the rest come from two User Timing marks the build adds to `SceneLayer.tsx`; the cadence checks the rest instead of detecting it, because a slow busy world could pass for the rest; without a mark the window starts after 20 s and nothing waits forever |
| 5 | The ratchet: never raised, margins with floors, spread, hint | Section 5.3, with one change: the limit drops only on a gain of at least one margin, because `min(old, median + margin)` drifts into the noise; P-9 is an invariant, not a ratchet (section 4.2) |
| 6 | Provenance; skip GPU metrics and refuse `--update` on an adapter mismatch | Section 5.4 |
| 7 | The GPU rule: reuse `gpu-guard.mjs`, refuse while a local model holds the card, reject software adapters | Section 5.5: when the NVIDIA card is the adapter, the check refuses while it is busy or has less than 1 GiB free, naming the processes and stopping none; software adapters are refused. With the integrated GPU (D-7, recommended) the check does not use the RTX at all |
| 8 | Runtime: four minutes does not hold for six faces | Section 6, from the probes; the default scope is three pages with `--all` for six (D-6) |
| 9 | The plan of a large change | Sections 5.6 and 9 |
| 10 | Testable acceptance | Section 8 |
| note | The scripts of 2026-11-14 live outside the repository and must pass `check:privacy` | Section 5.6: not copied; rewritten, and checked |

## 13. External baseline, 2026-11-21

A first point of reference, taken before anything here is built (pending item dt-35, part 6). PageSpeed Insights refused the run (the keyless API's shared daily quota was spent), so the same engine ran locally: Lighthouse 12.8.2 against `https://ricardomelog.com` (deploy of `39eca65`), mobile with its default simulated throttling (412×823), desktop with its preset. One run each; the lab numbers of PageSpeed Insights come from the same simulation.

| Page | Perf. | A11y | Best pr. | SEO | LCP | TBT | CLS | Weight |
|---|---|---|---|---|---|---|---|---|
| `/` mobile | 60 | 100 | 96 | 100 | 3.2 s | 2,450 ms | 0 | 471 KiB |
| `/es` mobile | 61 | 100 | 96 | 100 | 3.2 s | 1,750 ms | 0 | 470 KiB |
| `/` desktop | 90 | 100 | 100 | 100 | 0.6 s | 250 ms | 0 | 471 KiB |
| `/es` desktop | 92 | 100 | 100 | 100 | 0.6 s | 230 ms | 0 | 470 KiB |

What it says:

- The mobile score is held down by the main thread, not by the network: 4.0 s of script evaluation in the single bundle, with long tasks of 1.5 s and 0.7 s after the first paint (the scene being built). The LCP element is the name (`h1`). The weight is small and nothing shifts.
- Best practices on mobile loses two audits: no source maps for the bundle (a deliberate choice for a public site) and «Document doesn't use legible font sizes»: on a 412 px phone only 26% of the text is 12 px or larger. The body of the AGENTIC proofs and steps renders at 10.9 px, the proofs' small print at 8.4 px, the dock labels at 9.8 px. `check:layout` proves the text fits; it does not judge its size.
- Not done yet: WebPageTest on a real mid-range Android (needs an account), PageSpeed Insights itself (field data needs traffic CrUX does not have), and the owner's laptop on battery.
