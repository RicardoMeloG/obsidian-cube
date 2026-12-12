# 019: A Performance Gate

**Status:** built on 2026-12-12 in `feat/performance-gate-019`, on `main`'s tree after spec 023 landed (on 2026-12-05, with its layout fix on 2026-12-11). Acceptance 1 to 9 pass (section 14); acceptance 10, the external measurements, is still to do. Before that: accepted by the owner on 2026-12-03, on condition that the confirmation pass of audit 2 found nothing grave: it found no high finding, and its six findings are answered here (`audit-2.md`, Confirmation pass). Revised twice on 2026-12-02, after audit 1 (`audit-1.md`) with the first probes and after audit 2 (`audit-2.md`) with a second round, and once on 2026-12-03 after the confirmation pass, with a third probe (section 10). Asked for by pending item dt-14 (load audit of 2026-11-14, finding M-4). The owner took D-1 to D-4 on 2026-11-21 and D-5 to D-7 on 2026-12-02 (section 3). The build waits for spec 023 to land on `main` (section 11). It adds a gate, so it is a large change (spec 012): spec, independent audit recorded next to it, revision, build, gates, visual verification, and commits that name it.
**Builds on:** spec 018 (idle cadence, ticks by sector, caching), dt-53 (the scene's clock no longer restarts when the frame loop changes at rest), the GPU plexus of dt-12 (C-3), `check:budget` (spec 010, H-07: the ratchet this gate imitates), `scripts/lib/gpu-guard.mjs` (the owner's rule of one large GPU job at a time, `AGENTS.md`), and the load audit of 2026-11-14: its thresholds and its scripts `medir.mjs` and `reposo.mjs`, which stay outside the repository.

## 1. Problem

`check:budget` is a ratchet on bytes: the first view may not grow past its last accepted gzip size plus 1 %. It says nothing about what a visitor waits for or what the page costs while it stays open. No gate measures:

- when the owner's name becomes readable, and when the first 3D frame is drawn;
- long tasks on the main thread during the first view;
- how busy the main thread is at rest and with the pointer moving;
- frames drawn at rest, draw calls per frame, the canvas size.

Every one of these regressed or improved in November without a gate noticing: the idle scene of spec 018 took the main thread at rest from 99.3 % to 24.6 % with the CPU slowed 4× (6.7 % once the plexus moved to the GPU), the GPU plexus took the moving case from 38.6 % to 16.5 % (both measured by hand with scratch scripts), and nothing stops a later change from undoing either.

## 2. Outcome

`npm run check:perf` builds its own copy of the site from the working tree, with the example content (sections 4.1 and 5.4), serves it with `vite preview` (the production security headers, as `check:layout`), opens it in Playwright's Chromium on the integrated GPU (D-7), runs every scenario three times, and compares each metric's median with its limit in `scripts/checks/perf.json`. It prints, per metric, the minimum, median and maximum of the runs, the limit and the verdict, and exits with:

- 0 when every metric is within its limit;
- 1 when a metric is past its limit or has no value (section 5.3: nothing drawn, no mark, no name);
- 2 when nothing failed but a metric is inconclusive (its runs spread more than its margin);
- 3 when it refused to measure or stopped (sections 5.4 and 5.5: a copy that does not carry the example, a busy CPU or card, a software or unnamed adapter, another machine than the accepted one, no `perf.json`).

The order between them: a refusal comes before the first measurement (the build of the copy, the adapter probe, the match with the accepted provenance, the first sample of the guard) and exits 3. If the CPU or the card turns busy before a later scenario, after the retry of section 5.5, the check stops there: it prints what it measured, marked incomplete, and exits 3. Otherwise a failure or a missing value (1) wins over an inconclusive metric (2), which wins over a pass (0). Another adapter than the accepted one is not a refusal: the card's metrics are skipped (section 5.4) and the exit code comes from the rest; only `--update` refuses then. Without `perf.json` the check prints the medians and exits 3: the first limits are accepted only by `--update`.

`--update` lowers limits and never raises them (section 5.3), `--all` widens the scope (section 4.3), `--runs=5` takes five runs instead of three.

The build added two things the draft did not name:
- A metric without a limit yet, such as the pages of `--all` before their first `--update`, is printed as new and exits 2, like an inconclusive one: nothing failed, but not everything was judged.
- Two diagnostic options, for the acceptance experiments of section 8: `--only=phone,desktop,laptop,canvas` runs a part of the scenarios, and `--refuse-webgl` adds the init script that denies the page a WebGL context (acceptance 7). With either, `--update` refuses.

## 3. Decisions taken

The owner's, on 2026-11-21:

- **D-1 What fails: a ratchet per metric.** The limit is the last accepted median plus a margin, it only goes down, and a higher limit needs a spec that says why, as for `check:budget` (spec 021 makes `scripts/checks/` a large change, so a raised limit cannot pass unnoticed). The targets of section 4.2 stay in this spec as the direction, not as limits: P-1 and P-2 cannot meet theirs while the intro hides the name, and the owner keeps the intro as it is (dt-11, 2026-11-21).
- **D-2 Where it runs: on the owner's machine only.** A CI runner has no GPU: SwiftShader would make the frame metrics measure the software renderer, and shared runners make timings noisy. A CI variant can come later with wider margins for P-1 to P-4 only.
- **D-3 Runs per measurement: three, and the median.** Five (`--runs=5`) before a stage's acceptance.
- **D-4 How it gates: a standalone check, run on demand.** Named in `AGENTS.md` next to `check:layout -- --worlds`: run it when a change touches the scene (`src/features/scene/`), the app shell (`src/app/`), the build (`vite.config.ts`, `package.json` dependencies) or what the first view loads, and with `--all --runs=5` before a stage's acceptance. It is neither an item of the definition of done nor a pre-push requirement; the draft's "step of the definition of done" under D-2 contradicted this and is dropped (audit 1, item 1). A pre-push requirement is reconsidered only if a regression gets through.

The owner's, on 2026-12-02, each as recommended:

- **D-5 The content: the committed example**, built into the check's own copy of the site, pages and documents alike (sections 4.1 and 5.4). A text the owner publishes never moves a limit, so a limit that moves means code changed. The real content's weight stays with `check:budget` and its layout with `check:layout`.
- **D-6 The scope: the three costliest pages by default**, all six faces and `/es` with `--all` before a stage's acceptance (section 4.3). A regression in PRODUCTS, SECURITY or CONTACT is caught at the next acceptance instead of at once.
- **D-7 The card: the integrated Radeon**, chosen at launch with `--force_low_power_gpu`. It is closer to a visitor's laptop (the AGENTIC world draws 49 to 54 frames a second at full rate on it, against 60 on the RTX), and the check never uses the RTX, so it never waits for the owner's local models nor disturbs them (section 10). Its rest is less even than the RTX's exact 30 (24 to 31 frames each second), but its 6 s windows read 27.2 to 28.0 across three runs, well inside P-7's margin.

## 4. Scenarios and metrics

### 4.1 What every scenario shares

- **Server.** The check's own build of the working tree (section 5.4) in a temporary folder, served by `vite preview --outDir <folder>` on port 4180 (`--strictPort`), so it clashes neither with the preview's own 5181 nor with `check:layout`'s 4179. The preview sends the production security headers (`vite.config.ts`). It compresses with gzip only, never brotli (section 10); production sends brotli to Chromium, 4 % smaller on the main bundle. Accepted: the network-throttled metrics are slightly pessimistic, the same way in every run. The folder is removed when the check ends.
- **Content (D-5).** The build prerenders every page from the committed example (section 5.4), and in its output `content/site.en.json`, `content/site.es.json` and `content/visual.json` are the example documents (`site.example.*.json`, `visual.example.json`) under the production names. The page fetches them through the throttled network as a visitor's page fetches the published ones, and the preview answers them as `application/json`, which `fetchJson` requires (it ignores any other type, `loadContent.ts`). Neither the static HTML nor the documents carry the owner's content, so the first contentful paint, which the name's definition can fall back to (section 4.2), cannot either. Answering the documents with Playwright's `route.fulfill` instead would bypass the throttling: on the phone profile a fulfilled document took 20 ms, the same document over the network 188 ms (section 10).
- **Browser (D-7).** Playwright's Chromium in its headless shell, launched with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --force_low_power_gpu`. Without the hardware flags the headless shell draws with SwiftShader; with them it draws on the hardware adapter at no more than 60 animation frames a second, whatever the monitor, and `--force_low_power_gpu` (spelled with underscores) picks the Radeon (section 10). The new headless mode and a headed window follow the display instead (165 Hz on the owner's screen), so they are not used.
- **A fresh browser for every run of every scenario** (Playwright starts each on a new temporary profile). Neither the HTTP cache nor the GPU process's compiled shaders carry over: every load is a cold first view, and P-3 does not get faster from the second run on. Locale `en-US` (the bare `/` follows the visitor's language), reduced motion off.
- **Order of the set-up.** One CDP session on the page, opened before anything loads: `Performance.enable`, `Network.enable`, `Network.emulateNetworkConditions` (phone profile), `Emulation.setCPUThrottlingRate`, then the navigation.
- **Order of the runs: round robin.** Run 1 of every scenario, then run 2, then run 3, so a machine that drifts during the check spreads the drift over every scenario instead of loading it onto one.
- **Storage, set before any page script (`addInitScript`).** `localStorage['obsidian-cube:nudge-seen'] = '1'` in every scenario except the two first visits (P-1b, P-2b): the nudge keeps the scene busy for six seconds (`useCubeNudge.ts`) and would delay the rest. No other key: `?intro=0` skips the intro where a scenario says so.
- **Times** are taken from navigation start (the page's `performance.now()` origin).
- **Profiles.**
  - *phone*: 390×844, device scale 3, mobile and touch, CPU 4×, slow 4G (150 ms latency, 1.6 Mbit/s down, 750 kbit/s up, Lighthouse's mobile values);
  - *desktop*: 1920×1080, device scale 1, no throttling;
  - *laptop*: 1366×768, device scale 1, CPU 4×, no network throttling.

### 4.2 The metrics

The probe column is from 2026-12-02 (section 10), on the integrated GPU where that was measured and on the RTX 4090 for P-1 to P-4, which depend on the CPU and the network more than on the card; all of it on `feat/visual-direction-023`, so indicative until the baseline (section 11).

| Id | Metric | Profile and page | From → to | Margin (floor) | Probe, 2026-12-02 | Target (load audit, 2026-11-14) |
|---|---|---|---|---|---|---|
| P-1a | Name readable, load cost | phone, `/?intro=0` | navigation start → the name readable, as defined below | 10 % (100 ms) | 3.73 and 3.75 s (RTX) | < 2.5 s |
| P-1b | Name readable, first visit | phone, `/`, empty storage: the intro plays | as P-1a | 10 % (100 ms) | 6.79 and 6.80 s (RTX) | none while the intro hides the name (dt-11) |
| P-2a | Name readable, load cost | desktop, `/?intro=0` | as P-1a | 10 % (100 ms) | 0.50 to 0.52 s (RTX) | < 1.0 s |
| P-2b | Name readable, first visit | desktop, `/`, empty storage | as P-1a | 10 % (100 ms) | 3.17 to 3.23 s (RTX) | none (dt-11) |
| P-3 | First 3D frame | phone, P-1b's run | navigation start → the first draw call on the scene canvas | 10 % (100 ms) | 4.61 and 4.62 s (RTX) | < 3.0 s |
| P-4 | Total blocking time | phone, P-1a's run | the sum of (duration − 50 ms) over the long tasks that start between the first contentful paint and 5 s after the first 3D frame | 10 % (250 ms) | 0.25 and 0.42 s (RTX) | set from the first baseline |
| P-5 | Main thread busy at rest | laptop, each page in scope | the rest window (section 5.2), 6 s; `TaskDuration` over CDP's `Timestamp`, from `Performance.getMetrics` | 3 points | cube page 7.0 to 9.8 % (nine windows), SYSTEMS 24.1 %, RESEARCH 14.1 and 23.0 % | < 30 % |
| P-6 | Main thread busy with the pointer moving | laptop, the cube page only, right after P-5's window | 40 moves, one every 100 ms (`page.mouse.move` without its own steps): from 35 % to 65 % of the width at 45 % of the height in 20 equal steps, then back in 20; the busy share between CDP readings taken at the first move and after the 40th | 3 points | 12.4 % | set from the first baseline |
| P-7 | Frames drawn per second at rest | laptop, P-5's window | animation frames with at least one scene draw call, per second | 3 frames above; fails under 20 | 27.2 to 28.0 | ≤ 30 |
| P-8 | Draw calls per drawn frame at rest | laptop, P-5's window | scene draw calls over drawn frames | 2 calls | cube page 35.8 to 36.2, SYSTEMS 37, RESEARCH 43 | < 40 |
| P-9a | Canvas size, density 1 | desktop, `/?intro=0` | at the rest; the canvas element's `width` and `height` (its backing store) | none: equals the CSS size | 1920×1080 | 1920×1080 |
| P-9b | Canvas size, density 2 | desktop at device scale 2, `/?intro=0` | at the first 3D frame, then every second until the rest | none: the first frame at 1.5× the CSS size, never above 2× | 2880×1620 throughout (RTX: 3360×1890 after 4 s) | the pixel budget of dt-03 |

**The name is readable** in the first animation frame, after the site document `/content/site.<locale>.json` has arrived (its Resource Timing `responseEnd`), in which `.stage-top h1` passes `checkVisibility({ opacityProperty: true, visibilityProperty: true })`, has a non-empty `getBoundingClientRect()`, and the product of the computed opacities of it and its ancestors is at least 0.99; or at the first contentful paint, if that comes later. Two reasons, both probed. The stage renders the example bundled in the code until the site document arrives (`useSiteContent.ts`): with the document held back 2 s the visibility test held at 97 ms, on the bundled example's name. And the document can hold a visible name before anything is painted: without the hold the test held about 280 ms (desktop) and 490 ms (phone) before the first contentful paint, and the name appeared with that paint. React re-renders the name a frame or two after the document arrives, which this definition does not see; it is the same in every run. On a first visit the intro reveals the name after both, and the visibility test decides.

**P-3** has a ceiling: no draw on the scene canvas within 30 s of navigation fails it. A run whose `scene-ready` mark says `timeout` (the 3 s fallback of `SceneLayer.tsx` started the drawing, not compiled shaders) fails P-3, with the cause printed, and so does a run without the mark; otherwise P-3 is the median of the runs. The fallback's 3 s run from the scene's mount and the compiled path also waits for the face's world, so the rule was probed on the slowest profile: in four phone runs on the Radeon the scene started from compiled shaders every time, 1.06 to 1.21 s after mount and about 1.9 s before the fallback would have fired (section 10).

**P-4** comes from the `?intro=0` run on purpose: on a first visit the intro holds the first contentful paint back until the scene's long tasks are over, so a total counted after it reads 0. The load audit's scripts read exactly that on the phone profile, a total blocking time of 0 with long tasks of up to 468 ms, and the probe read 0 again on both first visits.

**P-6** runs on the cube page only: in cube mode the canvas lies under the whole path (probed), so the moves exercise the pointer's raycast and the scene's parallax; on a face page the same path crosses the composition's text and images.

**P-7** has a floor besides its limit: under 20 drawn frames a second at rest it fails, because a scene that stopped drawing, or barely draws, must not read as a gain.

**P-8**'s target was set on the cube page. PRODUCTS (44) and RESEARCH (43) draw more per frame; each page keeps its own limit.

**P-9** is an invariant, not a ratchet. The density monitor of `SceneLayer.tsx` starts the canvas at the screen's density capped at 1.5 and moves it in steps of 0.25 between 1.25 and 2 with the frame rate, so the exact size after the first frame depends on the card (the same page stayed at 1.5× on the Radeon and reached 1.75× on the RTX); what must hold is the start and the ceiling.

### 4.3 Scope (D-6)

- **By default:** P-1 to P-4 and P-9 on `/`; P-5, P-7 and P-8 on the three costliest pages the probes found (section 10), and P-6 on the first of them:
  - the cube page (`/?intro=0`: cube mode over the AGENTIC world, the only world that does not hold 60 frames a second at full rate on the integrated GPU, 49 to 54);
  - SYSTEMS (`/systems?intro=0`): the most work for the main thread, 24.1 % at rest and 47.2 % in the seconds after it loads;
  - RESEARCH (`/research?intro=0`): next, 14.1 and 23.0 % at rest in two probes.
- **`--all`:** also `/es` for P-1 to P-4, and PRODUCTS, SECURITY and CONTACT for P-5, P-7 and P-8. With `--runs=5` before a stage's acceptance.

A face page opens on its face, not in cube mode.

## 5. Design

### 5.1 Instrumentation

Installed with `addInitScript`, before any page script:

- **Draw calls.** `drawArrays`, `drawElements`, `drawArraysInstanced`, `drawElementsInstanced` and `drawRangeElements` are wrapped on `WebGLRenderingContext.prototype` and `WebGL2RenderingContext.prototype`, each only where the method exists (WebGL 1 has no `drawRangeElements` and no instanced draws of its own), and so are the instanced draws of the `ANGLE_instanced_arrays` extension object when a WebGL 1 context asks for it. A call counts for the scene only when `this.canvas` is in the document and inside `.cube-canvas`; the verdict is cached per canvas in a `WeakMap`, so a draw call costs a lookup, not a walk up the document. At the first draw on the scene canvas the script also reads `UNMASKED_RENDERER_WEBGL` from that same context, through its own `WEBGL_debug_renderer_info`, and keeps it: that string is the adapter the scenario reports (section 5.5). `hasWebGL()`'s probe canvas is never in the document and the art mode's canvas sits in `.art-mode__canvas`, outside `.cube-canvas`: neither counts. Both are counted apart, so a change that makes either draw shows in the output.
- **Drawn frames.** A `requestAnimationFrame` sampler stamps each animation frame in which the scene's draw count changed. At rest the canvas draws on `invalidate` (frame loop `demand`) while `IdleTicker`'s own animation frames keep coming: counting animation frames would say about 60 at rest, counting drawn frames says 30 on the RTX and about 27 on the Radeon (section 10).
- **Name readable.** The same sampler tests the definition of section 4.2 on every frame until it holds, then stops testing.
- **Paint, long tasks, documents.** `PerformanceObserver` with `buffered: true` for `paint` (first contentful paint) and `longtask`; Resource Timing for the site document.
- **The scene's own marks**, added by the build of this spec where they can be tested: `useSceneIdle` (`idleCadence.ts`) calls `performance.mark('scene-rest')` when the rest starts and `performance.mark('scene-active')` when it ends, and a small `useSceneReady` hook, which `SceneLayer.tsx` uses for its `ready` state, calls `performance.mark('scene-ready', { detail: 'compiled' })` or `{ detail: 'timeout' }`. `idleCadence.test.tsx` gains the cases for the first two, and `useSceneReady` gets a test with fake timers for both causes. User Timing costs a visitor nothing and shows in any profiler.
- **Busy time.** CDP `Performance.getMetrics` (`TaskDuration`, `Timestamp`).
- **Its own cost.** One animation-frame callback per frame and a cached lookup per draw call. The build measured P-5 on the cube page without and with the instrumentation, four alternating runs each, on 2026-12-12: medians of 6.1 % and 6.4 %. The 0.3-point difference is inside the runs' own spread (4.9 to 7.7 %).

### 5.2 The rest: the scene's marks

The rest window of P-5, P-7 and P-8 opens at the first moment after the first 3D frame at which the latest of the two rest marks is `scene-rest`: the scene reports it five seconds after it stops being busy and after the last input, however long a busy state (a face transition, the intro, the nudge) delayed it. A `scene-rest` before the first 3D frame counts only if no `scene-active` followed it, and the window then opens 1 s after the first 3D frame, so the first frames do not fall inside it. No input is sent before a window. The marks only say when to measure; what the rest costs is measured.

Audit 1 (item 4) proposed detecting the rest from the cadence alone. On a weaker card a heavy world draws near the rest's rate while still busy: RESEARCH drew 43 to 47 frames a second at full rate on the integrated GPU in November (dt-03), without the CPU slowed. A cadence rule would take a slower case for the rest; the mark is exact.

**One window for the three measures.** The check polls the page for the marks every 100 ms. When the window opens it reads, in one `page.evaluate`, the page's time and its counters (drawn frames, scene draw calls), then CDP's metrics; when 6 s have passed by the page's clock it reads both again. Frames and draw calls are divided by the page's elapsed time, the busy share by CDP's own `Timestamp`: each ratio stays on one clock, and the two spans coincide within the polling interval.

**Without marks.** A missing `scene-rest` within 20 s of the first 3D frame fails the scenario ("rest not marked"); the window is still measured from that moment and printed for the diagnosis: at full rate, spec 018 was undone; at the rest's rate, only the mark was lost. A missing `scene-ready` fails P-3 (section 4.2). `--update` refuses after either. Nothing waits forever.

### 5.3 The ratchet and the verdict

- **`scripts/checks/perf.json`:** `{ "accepted": { provenance }, "metrics": { "<id> <page>": { "limit", "unit", "setBy": { "median", "date" } } } }`.
- **Check.** A median at or under its limit passes, over it fails. A metric whose runs spread (maximum minus minimum) more than its margin is inconclusive: printed with its runs and counted in exit code 2 unless something failed. The remedy is a quieter machine or `--runs=5`, never a wider margin.
- **Missing data fails.** A metric without a value in any run fails (exit 1) and is printed as missing: no first 3D frame within 30 s, no drawn frame in a window (P-7 is then 0, under its floor, and P-8 has nothing to divide by), no mark, no name within 30 s. A page with no canvas at all (no WebGL, or the scene failed and `SceneLayer.tsx` shows its still image) therefore fails P-3, P-7 and P-8 instead of passing on smaller numbers.
- **`--update`.** A new metric gets `median + margin`. An existing limit is lowered to `median + margin` only when that is at least one margin below it (a real gain), and is otherwise left as it is: with audit 1's `min(old limit, median + margin)` every lucky run would lower the limit into the noise, and the next ordinary run would fail. So a limit can sit up to two margins above the current median, and a gain smaller than one margin is not locked in, on purpose (audit 2, F-13). It writes a metric's entry only when its limit changes, and the provenance only on the first acceptance or when a spec re-accepts the baseline on another machine, so an update with no real gain leaves the file byte for byte as it was. It refuses when any metric failed, is missing or is inconclusive, or on a provenance mismatch. It never raises a limit.
- **Margins.** Times: 10 % of the median, at least 100 ms (the probe's repeated runs spread at most 61 ms on the desktop profile and 26 ms on the phone's). Total blocking time: 10 %, at least 300 ms. Busy shares: 4 points. Frames at rest: 3, plus the floor of 20. Draw calls: 2. The draft had 250 ms and 3 points; the build corrected both before the first `--update`, from its runs on `main`'s tree (section 14):
  - Total blocking time is bimodal: the long task of the first 3D frame takes about 170 ms in some runs and about 370 ms in others, everything else equal, so the total reads about 240 or about 450 ms. Over fifteen runs it spread 265 ms, more than 250.
  - Busy shares at rest spread 3.4 points on RESEARCH over eight runs (12.3 to 15.7 %, most near 12.5), 3.0 on SYSTEMS and 2.1 on the cube page; with the pointer moving (P-6) the cube page spread 3.3. Three points made a quiet machine read inconclusive.
- **A hint** when a median sits more than two margins under its limit: run `--update` to lock in the gain.

### 5.4 The check's own build, and provenance

**The check builds what it measures.** It runs `vite build --outDir <temporary folder>` with `OBSIDIAN_CONTENT=example`, a switch `vite.config.ts` gains so that its prerender reads only the committed example and never a local published document (today it prefers `public/content/site.<locale>.json` when the file exists, as it does on the owner's machine). The type check stays with the definition of done; the build alone took 1.1 to 1.6 s in the probes. So neither a stale `dist/` nor the owner's content can reach a measurement (audit 2, F-3 and N-1), and editing a test or reinstalling packages never blocks it. A copy whose prerendered name in `index.html` or whose served documents are not the example's refuses (exit 3).

The build copies `public/` whole, so the owner's documents and media land in the copy too. The check then removes from the copy's `content/` everything but the example files and writes `site.example.en.json`, `site.example.es.json` and `visual.example.json` under the production names (`site.en.json`, `site.es.json`, `visual.json`), which the page fetches. The switch alone would leave the owner's published documents at those names.

`perf.json`'s `accepted` block records: the adapter (vendor and device from `UNMASKED_RENDERER_WEBGL`, normalised by dropping the device id and the shader model: `AMD Radeon(TM) Graphics, D3D11`), the backend, the CPU (model and logical cores, `os.cpus()`), the Chromium and Playwright versions, the hashed name of the main bundle (`assets/index-*.js`), the hashes of the copy's `index.html` and of the served content documents, the commit and whether the working tree had uncommitted changes, and the date.
- **An adapter it cannot name refuses** (exit 3): without `WEBGL_debug_renderer_info` the renderer string says nothing about the card.
- **Another adapter:** the metrics that depend on the card, P-3 (shader compile) and P-7 (the cadence), are skipped with a message; the others are compared; `--update` refuses.
- **Another CPU:** nothing is compared (exit 3). Another machine needs its own baseline, accepted by a commit that names this spec.
- **Another Chromium, bundle or content:** compared, with a warning; `--update` needs the run to pass first.

### 5.5 The guard: the CPU and the cards

The owner's rule (`AGENTS.md`, one large GPU job at a time): measure the card before using it, and never stop a job another session started.

- **The order.** At the start the check launches the configured browser once on a blank page, reads its adapter and closes it: that adapter decides which guard applies, and an unnamed or software one (SwiftShader, Microsoft Basic Render, llvmpipe) refuses at once (exit 3). Every scenario that has a scene canvas then checks that the canvas got the same adapter (read as in section 5.1), and refuses on a difference. A page without a scene canvas (no WebGL, or the still image after a failure) is missing data, a failure (exit 1, section 5.3), not a mismatch.
- **The CPU, before and after every scenario:** `os.cpus()` times over 2 s. At or over 25 % busy before a run, the check refuses; busy during a run, the run is discarded and repeated once, and a second disturbance makes the metric inconclusive.
- **The integrated GPU (D-7).** The check does not use the RTX. In the probe, Chromium never appeared among `nvidia-smi`'s processes, and Windows' per-process GPU engine counters showed its four processes on the Radeon's adapter only, none on the NVIDIA card's (section 10). The RTX is still read before and after every scenario (`gpu-guard.mjs`, extended with the median of five `utilization.gpu` readings 500 ms apart, about 2 s) and recorded in the output, but it does not gate: a local model on it slows neither the Radeon nor this check.
- **If the adapter is the NVIDIA card** (a Chromium update that drops `--force_low_power_gpu` would do it, and section 5.4 refuses `--update` then): the check refuses while the card is busy (utilization at or over 15 % before the run), while it has less than 1,280 MB free (`fitsOnGpu` with 1,024 MB, plus the guard's own 256 MB margin, so a loaded model is never pushed into system memory, the failure that froze the machine on 2026-11-14), and when `nvidia-smi` cannot be read, so the guard never passes blind. It names the processes on the card (`gpuProcesses`; on this Windows machine `--query-compute-apps` lists graphics processes too) and stops none of them.

The build kept the CPU threshold at 25 %. On this machine at rest the CPU reads 3 to 4 % busy. Between scenarios, while one Chromium closes and the next starts, it reads up to about 15 % on a quiet machine, and 20.5 % at most over the build's runs.

What the guard cannot see is work that starts and stops between its samples. Twice during the build the agent ran other work while the check measured: downloads, a TypeScript compile, publishing an artifact. The guard read at most 17.5 and 20.5 %, both under its threshold, yet P-6 read 18.5 and 18.2 % on a page whose quiet runs never passed 15.3 %. One of those runs was inconclusive and the other was over the limit. P-6, the busy share with the pointer moving and the CPU slowed 4×, is the metric most sensitive to other load.

So the check needs the machine left alone while it runs. A failure of P-6 alone after other work is first run again on a quiet machine.

### 5.6 Files

`scripts/check-perf.mjs` (the gate), `scripts/lib/perf.mjs` (pure: margins, comparison, the update rule, the spread, missing values, provenance normalisation and matching, the check of the copy's content (its prerendered name, its documents' hashes), the window's opening from the marks, the cadence over a window, total blocking time), `scripts/checks/perf.test.ts`, `scripts/checks/perf.json`, `scripts/lib/gpu-guard.mjs` (`gpuUtilization`) and its test, `src/features/scene/idleCadence.ts` and its test (the rest marks), `src/features/scene/SceneLayer.tsx` with a `useSceneReady` hook and its test (the ready mark), `vite.config.ts` (the `OBSIDIAN_CONTENT=example` switch), `package.json` (`check:perf`), `AGENTS.md`, `docs/architecture.md` (a row in "Rules and their gates"), `docs/roadmap.md`, `specs/README.md`. The old scripts are not copied: what the check needs is rewritten, and everything committed passes `check:privacy`.

## 6. Time

From the probes' runs (section 10), one run of the default scope:

| Part | Scenarios | Each | Total |
|---|---|---|---|
| Phone (P-1, P-3, P-4) | 2 loads (`?intro=0`, first visit) | about 10 s: the first 3D frame near 4.7 s, then the 5 s window of P-4, with the browser's start and close | 20 s |
| Desktop (P-2) | 2 loads | about 5 s | 10 s |
| Laptop (P-5 to P-8) | 3 pages | about 17 s on the cube page (the first frame near 2 s, the rest about 4 s later, the 6 s window, the 4 s of P-6) and 13 s on the two faces, which skip P-6 | 43 s |
| Canvas (P-9) | 2 loads | about 8 s, to the rest | 16 s |
| The guard | before and after each of the 9 scenarios | about 5 s | 45 s |
| The check's build and the adapter probe | once | a few seconds (the build alone took 1.1 to 1.6 s) | 5 s |

About 2.3 minutes a run, so about **7 minutes** for the three runs of the default, about **12** with `--all`, and about **20** with `--all --runs=5`. The draft's "about 4 minutes" did not hold (audit 1, item 8). The guard is a third of it; the build may sample it once per run instead of per scenario if a disturbance shows in the timings anyway, and corrects this table after the first prototype.

Measured by the build, with the guard before and after every scenario as specified:

| Scope | Time |
|---|---|
| Default, three runs | 5 min 44 s to 5 min 48 s over nine runs, about 1.9 minutes a run |
| `--all`, three runs (sixteen scenarios) | 10 min 9 s, about 3.4 minutes a run |
| `--all --runs=5` | about 17 minutes, by the same rate |

The guard did not need thinning: no run lost a scenario to a disturbance it saw.

## 7. Non-goals

- Fixing any metric. This spec measures and holds the line; the intro (dt-11), splitting the JS (M-1) and the rest of C-5 have their own items.
- Measuring production. `check:live` checks the live site's use cases, and the external checks of acceptance 10 measure the visitor's view.
- CI (D-2), and Safari and iOS: Playwright's WebKit has no CDP throttling.
- The visual result of the scene: `check:layout -- --worlds` and the walkthrough cover it.

## 8. Acceptance

1. Once spec 023 has landed (section 11), `npm run check:perf` passes on `main` with the accepted limits, and three consecutive runs on an unchanged tree give the same verdict, none inconclusive.
2. On a scratch branch where spec 018's cadence is undone (the canvas's frame loop always `always`), P-7 fails on every page in scope. For P-5 the build first measures, on each page in scope, a 6 s window at steady full rate: after the world has loaded, with the pointer moving (P-6's path) so the scene never rests. P-5 must fail on the pages where that window reads at least two margins (6 points) above P-5's median; elsewhere this case asks P-7 alone. The probes cannot settle which pages those are: RESEARCH read 25.8 % with the pointer moving against 14.1 % and 23.0 % at rest in two rounds, SYSTEMS' 47.2 % was read while its world was still loading, and the cube page showed 2.6 to 6.5 points. The build records each page's gap and P-5's result.
3. On a scratch branch where the AGENTIC plexus runs on the CPU (`agenticWorld.tsx` without its `gpuDisplacement`), P-6 or P-5 fails on the cube page. The build records which one; if neither fails at its margin, the scenario or the margin is wrong and this spec is revised before acceptance.
4. Two `--update` runs on an unchanged tree leave `perf.json` byte for byte as it was.
5. With the accepted adapter edited to another device in a scratch copy of `perf.json`, P-3 and P-7 are skipped and `--update` refuses; with the CPU edited, the run refuses with exit 3.
6. In the unit tests, with a fake `nvidia-smi`: with the NVIDIA card as the adapter the check refuses on a busy card, on less than 1,280 MB free and on an unreadable `nvidia-smi`, names the processes and stops nothing; with the Radeon as the adapter none of these refuses. A renderer without `WEBGL_debug_renderer_info` refuses.
7. With WebGL refused to the page (an init script that makes `getContext` return null for WebGL contexts, so `hasWebGL()` is false and the still image shows), and on a scratch branch where the scene throws, the check fails with P-3, P-7 and P-8 missing (exit 1).
8. With the owner's content in `public/content/`, the check's copy still carries only the example: its prerendered name and its documents' hashes are the example's; a copy built without the switch refuses with exit 3.
9. On a scratch branch without the `scene-rest` mark the scenario fails ("rest not marked"), and the marks' unit tests fail too.
10. Once, written down here, not a gate: WebPageTest on a real mid-range Android (4G, three runs, median), PageSpeed Insights, and the owner's laptop on battery.

Acceptance 1 to 9 passed on 2026-12-12 (section 14). Acceptance 10 is still to do: WebPageTest needs an account, PageSpeed Insights' keyless quota refused on 2026-11-21, and the laptop on battery is the owner's.

## 9. Validation

- Unit tests, no browser: the comparison, the update rule (never raised; lowered only by a real gain; no write without a change), the spread, missing values, provenance normalisation and matching, the check of the copy's content, the window's opening from the marks (a rest after the first frame, a rest before it with and without a later `scene-active`, no rest at all), the cadence over synthetic frame series, total blocking time from long tasks, the guard's verdicts from fake `nvidia-smi` output and CPU samples; the marks (`idleCadence.test.tsx`, the `useSceneReady` test).
- The definition of done, `check:privacy` over the new files, the change audit of the build's diff (spec 012), the row in `docs/architecture.md` and the mention in `AGENTS.md`.
- The independent audits of this spec: audit 1 and audit 2, recorded next to it.

## 10. Probes, 2026-12-02

Run on the owner's machine (AMD Ryzen 9 7950X3D, 32 threads, with its integrated Radeon graphics and an RTX 4090; a 165 Hz display) with Playwright 1.60 and its Chromium 148.0.7778.96, on a build of `feat/visual-direction-023` (`6b1c506`) with the example content (section 11 says why not `main`). The scripts stay in the session's scratch space; the check rewrites what it needs (section 5.6).

**The adapter, by launch mode** (`UNMASKED_RENDERER_WEBGL`; `WEBGL_debug_renderer_info` was exposed in every mode):

| Launch | Adapter | Animation frames per second, empty page |
|---|---|---|
| Headless shell (Playwright's default), no flags | SwiftShader (Vulkan, software) | 60.4 |
| Headless shell, `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` | NVIDIA GeForce RTX 4090, D3D11 | 60.2 |
| Headless shell, `--use-angle=swiftshader` | SwiftShader | 60.4 |
| New headless (`channel: 'chromium'`), with or without those flags | RTX 4090, D3D11 | 165.5 |
| Headed, window off screen | RTX 4090, D3D11 | 156.2 |
| Headless shell, the hardware flags and `--force_low_power_gpu` | AMD Radeon(TM) Graphics (the integrated GPU), D3D11 | not measured |

So: the default headless mode measures the software renderer, which is why the check passes the hardware flags; the headless shell then draws at most 60 frames a second whatever the display, while the other two follow the 165 Hz screen. The integrated GPU the load audit measured on in November (Windows' graphics setting for Playwright's Chromium, chosen by the owner on 2026-11-14) was no longer used: the setting is kept per executable path, and every Playwright update installs Chromium under a new one. A launch switch picks it without any Windows setting: `--force_low_power_gpu`, spelled with underscores (the hyphenated `--force-low-power-gpu` and `--use-angle=d3d11on12` left the RTX in place). `chrome://gpu`, where the adapters' identifiers would be listed, does not open in the headless shell.

**Compression.** `vite preview` (Vite 8.3.4) compresses with gzip only: its compression middleware runs with brotli off and a 1 KiB threshold. Production (CloudFront) answered the same main bundle, 1,256,704 bytes raw, with brotli in 344,958 bytes and with gzip in 358,647: 4 % apart. The preview sent the probe build's 1,256,536-byte main bundle gzipped, 352,058 bytes, to a browser that accepts both, and uncompressed to one that accepts only brotli. It also marks every file `no-cache` where production keeps hashed files a year; with a fresh browser per run (section 4.1) that changes nothing.

**First round (13:28 on the RTX, 13:33 on the Radeon).** The fixed waits of the probe stood in for the marks of section 5.1, which do not exist yet.

| What | Result |
|---|---|
| Drawn frames per second, cube page, 1366×768, nothing touched, RTX | 47 in the first second, 60 for three seconds, 30 from about 4 s after the first frame (the rest), back to 60 for the 4 s of pointer moves and the 5 s after them, then 30 again. Animation frames stayed near 60 the whole time (58.5 a second on average), so drawn frames are what separate the rest from full rate |
| Draw calls per drawn frame, cube page | 35.9; none on any other canvas (the probe canvas of `hasWebGL()` draws nothing) |
| Main thread busy, laptop profile, at rest and with the pointer moving, RTX | cube page 7.0 % and 14.0 %; RESEARCH 12.4 % and 26.2 %. Full rate held at 59 to 60 with the CPU slowed |
| Canvas, desktop, RTX | Device scale 1: 1920×1080 throughout. Device scale 2: 2880×1620 at the first frame (1.5×), 3360×1890 (1.75×) four seconds later, no further step once the rest began |
| Name readable, desktop, three runs each, RTX | `?intro=0`: the visibility test held at 217, 225 and 245 ms and the first contentful paint came at 496 to 524 ms, so the name became readable with that paint; first 3D frame 1,027 to 1,065 ms. First visit: 3,171 to 3,232 ms; first 3D frame 957 to 1,018 ms |
| Phone profile, two runs each, RTX | `?intro=0`: first contentful paint 3,732 and 3,752 ms (the visibility test held at 3,246 and 3,251 ms); first 3D frame 4,776 and 4,802 ms; total blocking time 415 and 247 ms (six long tasks, the longest 335 ms). First visit: name 6,789 and 6,800 ms, first 3D frame 4,609 and 4,622 ms, total blocking time 0 |
| The Radeon, the same scenarios | Cube page: full rate 49 to 51 drawn frames a second, the rest between 24 and 31 each second, 36 draw calls per frame; busy with the CPU slowed 5.9 % and 12.4 % on the cube page, 14.1 % and 25.8 % on RESEARCH, which held 60 and an even 30. At device scale 2 the canvas stayed at 2880×1620 |
| Wall time | about 10 s per phone load, 5 s per desktop load, 22 s per laptop page with the probe's fixed waits |

**Second round, for audit 2 (23:33 to 23:40), on the Radeon, laptop profile (CPU 4×).**

Spread: three runs of the cube page, each with three consecutive 6 s windows at rest (frames drawn per second, draw calls per drawn frame, main thread busy).

| Run | Full rate, 2 s after the first frame | Window 1 | Window 2 | Window 3 |
|---|---|---|---|---|
| 1 | 49.4 | 27.6 · 36.2 · 9.8 % | 27.3 · 35.8 · 7.0 % | 27.2 · 36.2 · 9.2 % |
| 2 | 49.4 | 27.8 · 36.2 · 8.1 % | 27.3 · 35.8 · 7.9 % | 27.3 · 35.8 · 7.1 % |
| 3 | 49.4 | 28.0 · 36.0 · 9.1 % | 27.2 · 36.2 · 9.7 % | 27.3 · 35.8 · 9.2 % |

Every world once, and what lies under P-6's path (at 35, 50 and 65 % of the width, 45 % of the height). "Just loaded" is the 2.5 s after the first frame, so its busy share includes the work of loading the world; "at rest" is a 6 s window.

| Page | Just loaded: frames, busy | At rest: frames, busy | Draw calls per frame | Under the pointer's path |
|---|---|---|---|---|
| `/` (cube mode, AGENTIC) | 51.1, 18.7 % | 27.1, 9.4 % | 36 | canvas, canvas, canvas |
| `/agentic` | 53.9, 12.7 % | 28.5, 8.8 % | 36 | a label, canvas, text |
| `/products` | 59.9, 24.5 % | 30.0, 11.2 % | 44 | a label, canvas, an image |
| `/systems` | 59.9, 47.2 % | 30.0, 24.1 % | 37 | a list item, canvas, canvas |
| `/security` | 60.3, 19.9 % | 30.0, 10.4 % | 37 | canvas, canvas, a list item |
| `/research` | 59.9, 31.8 % | 30.0, 23.0 % | 43 | canvas, canvas, text |
| `/contact` | 60.3, 25.6 % | 30.0, 11.8 % | 39 | a text block, canvas, canvas |

One run each: RESEARCH read 14.1 % at rest in the first round and 23.0 % here, so a single run of a heavy world can move by several points; the build's three runs settle it.

The content (section 4.1). The copy of `dist/` answered `/content/site.en.json` as `application/json`; the example-only `dist/` of the probe answered the same address with its HTML fallback (`200 text/html`), which the page ignores before falling back to the bundled example. The copy's document carried a different name, to tell it from the bundled one.

| Case | Visibility test held | Site document (start → end) | First contentful paint |
|---|---|---|---|
| Phone, `?intro=0`, the copy | 3,275 ms, on the bundled example's name | 3,549 → 3,741 ms | 3,744 ms |
| Phone, `?intro=0`, the document by `route.fulfill` | 3,284 ms, on the bundled name | 3,652 → 3,672 ms | 3,860 ms |
| Desktop, `?intro=0`, the copy, the document held back 2 s | 97 ms, on the bundled name | 163 → 2,169 ms | 372 ms |

The cards. `nvidia-smi`, read every second through the three spread runs, never listed Chromium among its processes; the RTX's utilization was 3 % before, peaked at 12, 16 and 21 % during the runs and was 4 % after. Windows' per-process GPU engine counters, read while the headless shell (four processes) drew the cube page on the Radeon, showed engine use only on the adapter with 315 MB of dedicated memory in use, the Radeon, up to 22.6 % of an engine, and none on the adapter with 8,017 MB in use, the RTX (the same figure `nvidia-smi` gave). The RTX's peaks came from other processes.

**Third round, for the confirmation pass (2026-12-03, 13:50), on the Radeon, phone profile.** A build of the same tree with probe-only User Timing marks (never committed) told why the scene started drawing, which the marks of section 5.1 will tell for good:

| Run | Scene mounted | World settled | Reflection file (45 KiB) | Shaders compiled: ready | First 3D frame | The 3 s fallback |
|---|---|---|---|---|---|---|
| First visit | 3,698 ms | 4,466 | 4,154 → 4,534 | 4,796 | 4,890 | would fire at 6,703 |
| First visit | 3,535 | 4,252 | 3,950 → 4,327 | 4,595 | 4,695 | 6,536 |
| First visit | 3,571 | 4,336 | 4,024 → 4,405 | 4,685 | 4,793 | 6,572 |
| `?intro=0` | 3,616 | 4,439 | 4,179 → 4,556 | 4,823 | 4,922 | 6,626 |

Every run started from compiled shaders, 1.06 to 1.21 s after the scene mounted; the chain that sets the time is the reflection's file over the slow network, then the compile, and the world settles before both end.

**What follows for the design:** drawn frames, not animation frames (section 5.1); P-4 on the `?intro=0` run, the name after the site document and the first paint, P-6 on the cube page only, P-9 as an invariant (section 4.2); the content built into the check's own copy (sections 4.1 and 5.4); the margins from the spreads (section 5.3); the default pages from the table of worlds (section 4.3); and the busy shares, which barely move between the cards while the frame rate does, as expected of the main thread.

**Outside this spec.** The probe of the content showed a defect a visitor can see: until the site document arrives, the stage shows the name of the example bundled in the code. On a first visit in a session the intro still hides the name when the document arrives; without the intro (`?intro=0`, or a later page in the same session, since the intro plays once per session) a slow connection shows the example's name first: in the probe, from the first paint at 372 ms until the held-back document arrived at 2,169 ms. It was reported for the owner's pending-work panel (definition of done, item 10) on 2026-12-02, and on 2026-12-03 the owner asked for it to be fixed, as a change of its own; it is not fixed here.

## 11. Before the build

- `main` does not build against the installed packages today: spec 023 removed Inter from `node_modules`, and `main`'s `methodology.css` still imports it. The probes therefore ran on `feat/visual-direction-023`, whose fonts and palette differ from `main` and can move the first paint and the name (P-1, P-2).
- The build waits for spec 023 to land on `main`, with the world colours of its D-4 if the owner keeps them. Its first step measures P-1 to P-4 again on that merged tree, and the baseline (the first `--update`) is taken there. Until then the numbers of section 4.2 are indicative.
- Done: spec 023 landed on `main` on 2026-12-05 and its layout fix on 2026-12-11. `main` builds again, and the baseline was taken on that tree (section 14).
- The owner accepted this spec on 2026-12-03 (status line).

## 12. Audit 1, answered

| # | Finding (audit 1) | Answer in this revision |
|---|---|---|
| 1 | Section 4 read as open options; D-2's "step of the definition of done" contradicted D-4 | Section 3: D-1 to D-4 written as decisions with their date; the definition-of-done step is dropped and `AGENTS.md` will name the check next to `check:layout -- --worlds` |
| 2 | Probe first: the adapter of the headless Chromium, `WEBGL_debug_renderer_info`, the compression of `vite preview` | Section 10: the headless shell draws with SwiftShader unless launched with the hardware flags, which the check uses (section 4.1); the extension is exposed in every mode; the preview compresses with gzip, production with brotli, 4 % apart |
| 3 | The scenario of each metric; P-1 and P-2 as two variants; P-9 at device scale 2 | Sections 4.1 and 4.2: page, profile, storage, throttling, predicate and window per metric; P-1a/P-1b and P-2a/P-2b; P-9b at device scale 2 |
| 4 | Instrumentation: draw calls filtered to the scene's canvas, frames as draws per animation frame, buffered observers, the rest from the cadence, the first frame's cause | Sections 5.1 and 5.2. The first frame's cause and the rest come from User Timing marks the build adds where they can be tested (`idleCadence.ts`, a `useSceneReady` hook), because a cadence rule could take a slow busy world for the rest; a missing mark fails (audit 2, F-4), and nothing waits forever |
| 5 | The ratchet: never raised, margins with floors, spread, hint | Section 5.3, with one change: the limit drops only on a gain of at least one margin, because `min(old, median + margin)` drifts into the noise; P-9 is an invariant, not a ratchet (section 4.2) |
| 6 | Provenance; skip GPU metrics and refuse `--update` on an adapter mismatch | Section 5.4 |
| 7 | The GPU rule: reuse `gpu-guard.mjs`, refuse while a local model holds the card, reject software adapters | Section 5.5: when the NVIDIA card is the adapter, the check refuses while it is busy or has less than 1 GiB free, naming the processes and stopping none; software adapters are refused. With the integrated GPU (D-7) the check does not use the RTX at all, and the NVIDIA rules apply only if the adapter changes |
| 8 | Runtime: four minutes does not hold for six faces | Section 6, from the probes; the default scope is three pages, with `--all` for six (D-6) |
| 9 | The plan of a large change | Sections 5.6 and 9 |
| 10 | Testable acceptance | Section 8 |
| note | The scripts of 2026-11-14 live outside the repository and must pass `check:privacy` | Section 5.6: not copied; rewritten, and checked |

Audit 2's thirteen findings, each checked against the code and answered, are in `audit-2.md`.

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

## 14. Build, 2026-12-12

Built on `feat/performance-gate-019` (`739ff71`), which is `main` at `85a44a9` plus this spec's branch. Measured on the owner's machine: AMD Ryzen 9 7950X3D (32 threads), the integrated Radeon through `--force_low_power_gpu`, Playwright 1.60 and Chromium 148.0.7778.96. The scenarios and the instrumentation are as specified. What the build changed or added is written in sections 2 (exit 2 for a metric without a limit, two diagnostic options), 5.1 (the instrumentation's cost), 5.3 (two margins), 5.4 (the copy's content) and 5.5 (the CPU threshold, and what the guard cannot see).

### 14.1 The baseline

Taken with `--update` on 2026-12-12 from three runs; the medians and the limits they gave, in `scripts/checks/perf.json`:

| Metric | Page | Median | Limit |
|---|---|---|---|
| P-1a name readable, load cost (phone) | `/` | 4,129 ms | 4,542 ms |
| P-1b name readable, first visit (phone) | `/` | 6,849 ms | 7,534 ms |
| P-2a name readable, load cost (desktop) | `/` | 348 ms | 448 ms |
| P-2b name readable, first visit (desktop) | `/` | 3,060 ms | 3,366 ms |
| P-3 first 3D frame (phone) | `/` | 4,672 ms | 5,140 ms |
| P-4 total blocking time (phone) | `/` | 320 ms | 620 ms |
| P-5 main thread busy at rest | cube page, SYSTEMS, RESEARCH | 7.9, 21.7, 15.0 % | 11.9, 25.7, 19.1 % |
| P-6 busy with the pointer moving | cube page | 13.9 % | 18 % |
| P-7 frames drawn per second at rest | cube page, SYSTEMS, RESEARCH | 27.3, 30.0, 30.1 | 30.4, 33.1, 33.2 |
| P-8 draw calls per drawn frame | cube page, SYSTEMS, RESEARCH | 36.0, 37.0, 42.8 | 38, 39, 44.8 |
| P-9a, P-9b the canvas | `/` | 1920×1080 at density 1; 2880×1620 at density 2 | invariants |

Against the probes of section 10: P-2a dropped from about 0.5 s to 0.35 s with spec 023's fonts. P-1a rose from 3.7 s to 4.1 s, a different chain on another card and tree. The rest match.

### 14.2 Acceptance

| # | Case | Result |
|---|---|---|
| 1 | Three consecutive runs on an unchanged tree | All three passed, none inconclusive (2026-12-12, 00:54 to 01:11). Two earlier attempts each lost one run to work the agent ran at the same time (section 5.5): one P-6 inconclusive, one P-6 over its limit |
| 2 | The cadence undone (frame loop always `always`) | P-7 failed on every page: 49.5 fps on the cube page, 60.0 on SYSTEMS, 60.1 on RESEARCH. P-5 failed on SYSTEMS (37.5 %) and RESEARCH (22.3 %) and passed on the cube page (9.6 %, limit 11.9), as the gaps below require |
| 3 | The AGENTIC plexus on the CPU (no `gpuDisplacement`) | Both P-5 (17.8 %, limit 11.9) and P-6 (35.7 %, limit 18) failed on the cube page |
| 4 | Two `--update` runs on an unchanged tree | `perf.json` byte for byte as it was, after both, twice |
| 5 | Another adapter, then another CPU, in a scratch copy of `perf.json` | P-3 and P-7 skipped and `--update` refused ("another adapter than the accepted one"); with the CPU edited, refused before measuring, exit 3 |
| 6 | The card guard with a fake `nvidia-smi` | Unit tests (`scripts/checks/perf.test.ts`): it refuses on the NVIDIA card when busy, under 1,280 MB free or unreadable, names the processes and only ever queries `nvidia-smi`; on the Radeon none of these refuses; a renderer it cannot name refuses |
| 7 | WebGL refused, and the scene throwing | Both: P-3 failed ("no draw on the scene canvas within 30 s"), P-4, P-5, P-6, P-7 and P-8 missing, P-9 failed, exit 1 |
| 8 | The owner's content in `public/content/` | The copy carried only the example, with its served documents' hashes equal to the accepted ones, and the run passed. A copy built without the switch refused, exit 3 ("index.html carries another name than the example's") |
| 9 | No `scene-rest` mark | Every rest scenario failed with "rest not marked", the window still measured and printed from 20 s after the first frame; the marks' unit test failed |

The gaps acceptance 2 asks for: a 6 s window at steady full rate, after the world has loaded, with the pointer moving along P-6's path, three runs each (median), against P-5's baseline median. P-5 must fail where the gap is at least two margins, 8 points.

| Page | At rest (P-5) | Full rate, pointer moving | Gap | P-5 with the cadence undone |
|---|---|---|---|---|
| Cube page | 7.9 % | 12.2 % | 4.3 | passed: not required |
| SYSTEMS | 21.7 % | 39.9 % | 18.2 | failed |
| RESEARCH | 15.0 % | 25.1 % | 10.1 | failed |

The pages of `--all` got their limits from one `--update` run with `--all`, three runs, on 2026-12-12; the default metrics' limits did not change. Medians:

| Metric | `/es` | PRODUCTS | SECURITY | CONTACT |
|---|---|---|---|---|
| P-1a, P-1b | 4,091 ms, 6,843 ms | | | |
| P-2a, P-2b | 346 ms, 3,026 ms | | | |
| P-3, P-4 | 4,664 ms, 216 ms | | | |
| P-5 | | 12.7 % | 10.9 % | 10.8 % |
| P-7 | | 30.1 | 30.0 | 30.1 |
| P-8 | | 43.8 | 37.0 | 38.8 |

### 14.3 What the runs showed

- **Total blocking time is bimodal.** The long task just before the first 3D frame takes about 170 ms in some runs and about 370 ms in others, everything else equal (six phone runs: 176, 367, 372, 163, 174, 374 ms). The extra 200 ms looks like work on the first frame that the scene's precompile does not cover. It is recorded as a finding for the owner's panel, not fixed here.
- **The guard sees only between scenarios** (section 5.5).
- **The Radeon's rest is uneven with the plexus on the GPU.** The cube page rests at 27.3 frames a second; with the plexus on the CPU it rests at an even 30.2. P-7's limit holds either way.
