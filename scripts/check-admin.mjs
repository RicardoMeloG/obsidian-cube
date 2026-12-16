// Admin form check (spec 011, AD-04 and section 4): the admin page, with its
// form generated from the kernel's schemas, round-trips every example
// document unchanged, and its editing controls (lists, template switch, image
// upload, field errors) write what they show. The page runs in Chromium
// against a stand-in API answered here, so the check needs neither Postgres
// nor the server, and runs the same in CI. The schemas come from the server's
// own `formSchema`, loaded through Vite so the TypeScript runs as is.
//
//   node scripts/check-admin.mjs
//   node scripts/check-admin.mjs --screenshots   also photographs the form into walkthrough/
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'vite'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const ORIGIN = 'http://admin.test'
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url))
const examples = {
  'site.en': JSON.parse(read('public/content/site.example.en.json')),
  'site.es': JSON.parse(read('public/content/site.example.es.json')),
  visual: JSON.parse(read('public/content/visual.example.json')),
  'profile.en': JSON.parse(read('public/content/profile.example.en.json')),
  'profile.es': JSON.parse(read('public/content/profile.example.es.json')),
}
// The detail blocks (spec 025): the committed examples are empty, so the check
// round-trips the stress fixture, which holds every kind at its budget.
const fixture = JSON.parse(read('scripts/checks/fixtures/detail-blocks.json'))
examples['detail.en'] = fixture.en
examples['detail.es'] = fixture.es
const IMAGE = read('public/examples/project-2.webp')
// A JPEG with an EXIF segment that holds a GPS latitude (spec 025, §3.8): what
// the form uploads after re-encoding it must carry only image chunks.
function withGps(jpeg) {
  const tiff = Buffer.from([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x88, 0x25, 0, 4, 0, 0, 0, 1, 0, 0, 0, 26, 0, 0, 0, 0, 0, 1, 0, 1, 0, 2, 0, 0, 0, 2, 0x53, 0, 0, 0, 0, 0, 0, 0])
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff])
  const segment = Buffer.concat([Buffer.from([0xff, 0xe1, (payload.length + 2) >> 8, (payload.length + 2) & 255]), payload])
  return Buffer.concat([jpeg.subarray(0, 2), segment, jpeg.subarray(2)])
}
const GPS_JPEG = withGps(read('public/og-image.jpg'))
const uploads = []
const UPLOADED = { hash: 'b'.repeat(64), src: `/content/media/${'b'.repeat(64)}.webp`, width: 1600, height: 1000 }

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { formSchema } = await vite.ssrLoadModule('/server/content/docs.ts')
const { inspectWebp } = await vite.ssrLoadModule('/server/media/webp.ts')
const schemas = Object.fromEntries(Object.keys(examples).map((id) => [id, formSchema(id)]))
await vite.close()

// Key order does not matter to the site or the schema.
const canonical = (value) =>
  JSON.stringify(value, (_, node) => (node && typeof node === 'object' && !Array.isArray(node) ? Object.fromEntries(Object.entries(node).sort(([a], [b]) => a.localeCompare(b))) : node))

// The visits view's summary (spec 013), as /api/visits answers it from the
// web ACL sample collector (spec 020): with the probes and the coverage.
const VISITS = {
  days: 30,
  from: '2026-10-15',
  to: '2026-11-13',
  source: 'waf-fixture',
  visits: 42,
  crawlers: 5,
  otherPaths: 2,
  countries: [
    { key: 'CL', visits: 20 },
    { key: 'US', visits: 12 },
    { key: 'ES', visits: 6 },
    { key: 'ZZ', visits: 4 },
  ],
  perDay: Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 9, 15 + i))
    return { key: d.toISOString().slice(0, 10), visits: i % 3 }
  }),
  pages: [
    { key: '/es', visits: 20 },
    { key: '/', visits: 22 },
  ],
  ownerTests: 7,
  probes: {
    total: 9,
    blocked: 6,
    paths: [{ key: '/.env', visits: 5 }, { key: '/wp-admin/install.php', visits: 3 }, { key: '/', visits: 1 }],
    rules: [{ key: 'ExploitablePaths_URIPATH', visits: 5 }, { key: 'permitido (sin página)', visits: 3 }, { key: 'ip-rate-limit-300-5min', visits: 1 }],
    countries: [{ key: 'DE', visits: 6 }, { key: 'SE', visits: 3 }],
    clients: [{ key: 'library: curl', visits: 8 }, { key: 'browser: other', visits: 1 }],
    perDay: [],
  },
  coverage: { hours: 48, missingHours: 2, slices: { complete: 280, sampled: 0, truncated: 1, missing: 6 }, firstHour: '2026-11-12T00', lastHour: '2026-11-13T23' },
}

const failures = []
const fail = (id, detail) => failures.push(detail ? `${id}: ${detail}` : id)

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const saved = []
let validation = { ok: true }
let libraryFails = false
page.on('pageerror', (error) => fail('page-error', error.message))
page.on('dialog', (dialog) => dialog.accept())

await page.route(`${ORIGIN}/**`, async (route) => {
  const request = route.request()
  const { pathname } = new URL(request.url())
  const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: read('server/admin/index.html') })
  if (/^\/form(-kit|-media|-fields)?\.js$/.test(pathname)) return route.fulfill({ contentType: 'text/javascript', body: read(`server/admin${pathname}`) })
  if (pathname === '/auth/me') return json({ authenticated: true, username: 'check' })
  if (/^\/(content\/media|examples)\//.test(pathname)) return route.fulfill({ contentType: 'image/webp', body: IMAGE })
  if (pathname === '/api/media' && request.method() === 'GET') return libraryFails ? json({ message: 'caído' }, 500) : json([])
  if (pathname === '/api/media') {
    uploads.push(request.postDataBuffer())
    return json(UPLOADED)
  }
  if (/^\/api\/media\/[a-f0-9]{64}\/thumb$/.test(pathname)) {
    uploads.push(request.postDataBuffer())
    return json({ thumb: `/content/media/${UPLOADED.hash}-thumb.webp` })
  }
  let match = /^\/api\/schema\/(.+)$/.exec(pathname)
  if (match) return json(schemas[match[1]])
  match = /^\/api\/content\/([^/]+)(\/.*)?$/.exec(pathname)
  if (match) {
    const [, doc, action] = match
    if (!action) return json({ data: structuredClone(examples[doc]), source: 'ejemplo' })
    if (action === '/versions') return json({ message: 'sin BD' }, 503)
    if (action === '/validate') return json(validation)
    if (action === '/draft') {
      saved.push({ doc, body: request.postDataJSON() })
      return json({ ok: true })
    }
  }
  if (pathname === '/visits.js') return route.fulfill({ contentType: 'text/javascript', body: read('server/admin/visits.js') })
  if (pathname === '/visits-probes.js') return route.fulfill({ contentType: 'text/javascript', body: read('server/admin/visits-probes.js') })
  if (pathname === '/world.json') return route.fulfill({ contentType: 'application/json', body: read('server/admin/world.json') })
  if (pathname === '/api/visits') return json(VISITS)
  return json({ message: `unexpected ${request.method()} ${pathname}` }, 404)
})

// Each click that loads a document re-renders the form; wait for it.
async function loading(click) {
  await page.evaluate(() => delete document.getElementById('form').dataset.ready)
  await click()
  await page.waitForSelector('#form[data-ready="true"]')
}
async function open(kind, id, lang) {
  await loading(() => page.click(id ? `.nav-item[data-kind="${kind}"][data-id="${id}"]` : `.nav-item[data-kind="${kind}"]`))
  if (lang && !(await page.$(`#langSwitch button[data-lang="${lang}"].active`))) await loading(() => page.click(`#langSwitch button[data-lang="${lang}"]`))
}
async function save() {
  const before = saved.length
  await page.click('#saveDraft')
  for (let tries = 0; saved.length === before && tries < 100; tries += 1) await page.waitForTimeout(50)
  if (saved.length === before) throw new Error('the draft was not sent')
  return saved[saved.length - 1].body
}

await page.goto(`${ORIGIN}/`)
await page.waitForSelector('#form[data-ready="true"]')

// 1. Round trip: every face in both languages, the site-wide block, the
// profile for machines and the visual document come back exactly as they were
// loaded, each to its own document.
const FACES = examples['site.en'].sections.map((section) => section.id)
for (const lang of ['en', 'es']) {
  for (const face of FACES) {
    await open('face', face, lang)
    const body = await save()
    if (canonical(body) !== canonical(examples[`site.${lang}`])) fail('round-trip', `${face} ${lang}`)
  }
  await open('general', null, lang)
  if (canonical(await save()) !== canonical(examples[`site.${lang}`])) fail('round-trip', `general ${lang}`)
  await open('profile', null, lang)
  if (canonical(await save()) !== canonical(examples[`profile.${lang}`]) || saved.at(-1).doc !== `profile.${lang}`) fail('round-trip', `profile ${lang}`)
}
await open('visual')
if (canonical(await save()) !== canonical(examples.visual)) fail('round-trip', 'visual')
for (const lang of ['en', 'es']) {
  await open('detail', null, lang)
  if (canonical(await save()) !== canonical(examples[`detail.${lang}`]) || saved.at(-1).doc !== `detail.${lang}`) fail('round-trip', `detail ${lang}`)
}

// 2. Lists: add a step and remove it, move one down and back up.
await open('face', 'agentic', 'en')
const steps = '[data-path="composition.steps"]'
await page.click(`${steps} > .sf-add`)
await page.click(`${steps} > ol > li:last-child .sf-remove`)
await page.click(`${steps} > ol > li:first-child button[title="Bajar"]`)
await page.click(`${steps} > ol > li:nth-child(2) button[title="Subir"]`)
if (canonical(await save()) !== canonical(examples['site.en'])) fail('list-controls')

// 3. Template switch: another template and back restores what was written.
await page.selectOption('[data-path="composition.template"] select', 'catalog')
if ((await save()).sections[0].composition.template !== 'catalog') fail('template-switch', 'catalog not applied')
await page.selectOption('[data-path="composition.template"] select', 'showcase')
if (canonical(await save()) !== canonical(examples['site.en'])) fail('template-switch', 'switching back lost the slots')

// 4. A text edit reaches the document.
await page.fill('[data-path="composition.stepsTitle"] input', 'How I work')
if ((await save()).sections[0].composition.stepsTitle !== 'How I work') fail('text-edit')

// 5. Image upload: resized in the browser, stored, and written with its thumbnail and alt.
await open('face', 'products')
uploads.length = 0
await page.setInputFiles('[data-path="composition.items.0.image"] input[type=file]', { name: 'shot.jpg', mimeType: 'image/jpeg', buffer: GPS_JPEG })
await page
  .waitForFunction((hash) => document.querySelector('[data-path="composition.items.0.image"] img.sf-preview')?.getAttribute('src')?.includes(hash), UPLOADED.hash, { timeout: 10000 })
  .catch(async () => fail('image-upload', await page.textContent('[data-path="composition.items.0.image"] .sf-hint')))
const image = (await save()).sections[1].composition.items[0].image
// A new image starts with an empty alternative text (spec 025, §3.8): the old one described another image.
const expected = { src: UPLOADED.src, thumb: `/content/media/${UPLOADED.hash}-thumb.webp`, alt: '', width: 1600, height: 1000 }
if (canonical(image) !== canonical(expected)) fail('image-upload', JSON.stringify(image))
// The image and its thumbnail as the server received them: re-encoded by the
// browser, with no EXIF, XMP or unknown chunk, and only Chromium's sRGB profile.
if (uploads.length !== 2) fail('image-metadata', `${uploads.length} uploads`)
for (const [index, bytes] of uploads.entries()) {
  const checked = inspectWebp(new Uint8Array(bytes ?? []))
  if (!checked.ok) fail('image-metadata', `upload ${index + 1} ${checked.reason}`)
  if (bytes?.includes(Buffer.from('Exif')) || bytes?.includes(Buffer.from('GPS'))) fail('image-metadata', `upload ${index + 1} still carries the EXIF`)
}

if (process.argv.includes('--screenshots')) {
  mkdirSync('walkthrough', { recursive: true })
  for (const [kind, id] of [['face', 'agentic'], ['face', 'products'], ['face', 'contact'], ['general', null], ['profile', null], ['visual', null]]) {
    await open(kind, id)
    await page.screenshot({ path: `walkthrough/admin-${id ?? kind}.png` })
    // The composition's first list item unfolded, as the owner edits it.
    await page.locator('.sf-union .sf-list summary .sf-preview-text').first().click().catch(() => undefined)
    await page.evaluate(() => (document.getElementById('form').scrollTop = 700))
    await page.screenshot({ path: `walkthrough/admin-${id ?? kind}-2.png` })
  }
  await open('face', 'products')
  await page.locator('.sf-union .sf-list summary .sf-preview-text').first().click()
  await page.locator('[data-path="composition.items.0.image"]').scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'walkthrough/admin-image.png' })
  await open('face', 'products')
}

// 5b. The detail blocks (spec 025, §3.8 and §3.10).
await open('detail', null, 'en')
const blocks = '[data-path="faces.security.blocks"]'
const summaries = await page.locator(`${blocks} > ol > li > details > summary .sf-preview-text`).allTextContents()
if (!summaries[0]?.startsWith('Pasos de un método · ')) fail('detail-preview', `the first block reads «${summaries[0]}»`)
if (!(await page.locator(`${blocks} [data-path="faces.security.blocks.0.kind"] .sf-label`).first().textContent())?.includes('Tipo de bloque')) fail('detail-union-label')
// An item stays open when it moves: its fold follows the item, not the position.
await page.locator(`${blocks} > ol > li:nth-child(2) > details > summary .sf-preview-text`).click()
await page.click(`${blocks} > ol > li:nth-child(2) > details > summary button[title="Subir"]`)
if (!(await page.locator(`${blocks} > ol > li:nth-child(1) > details`).evaluate((node) => node.open))) fail('detail-fold-follows', 'the moved block folded')
if (await page.locator(`${blocks} > ol > li:nth-child(2) > details`).evaluate((node) => node.open)) fail('detail-fold-follows', 'the block that took its place opened')
await page.click(`${blocks} > ol > li:nth-child(1) > details > summary button[title="Bajar"]`)
// The evidence box stores the image it was ticked for; a new image unticks it and empties the alt.
await page.evaluate(() => document.querySelectorAll('#form details').forEach((node) => (node.open = true)))
const box = '[data-path="faces.security.blocks.5.redacted"] input[type=checkbox]'
if (await page.isChecked(box)) fail('evidence-box', 'ticked before the owner looked')
await page.check(box)
let evidence = (await save()).faces.security.blocks[5]
if (evidence.redacted !== evidence.image.src) fail('evidence-box', `stored ${evidence.redacted}`)
await page.setInputFiles('[data-path="faces.security.blocks.5.image"] input[type=file]', { name: 'shot.png', mimeType: 'image/png', buffer: read('public/og-image.jpg') })
await page.waitForFunction((hash) => document.querySelector('[data-path="faces.security.blocks.5.image"] img.sf-preview')?.getAttribute('src')?.includes(hash), UPLOADED.hash, { timeout: 10000 }).catch(() => fail('evidence-box', 'the upload did not land'))
await page.evaluate(() => document.querySelectorAll('#form details').forEach((node) => (node.open = true)))
if (await page.isChecked(box)) fail('evidence-box', 'still ticked for a new image')
evidence = (await save()).faces.security.blocks[5]
if (evidence.image.alt !== '') fail('evidence-alt', `kept «${evidence.image.alt}» for a new image`)
// A cleared number is absent, never 0.
await page.fill('[data-path="faces.security.blocks.2.items.0.value"] input', '')
if ('value' in (await save()).faces.security.blocks[2].items[0]) fail('number-clear', 'a cleared value was written')
// A failed library request says so instead of loading forever.
libraryFails = true
await page.click('[data-path="faces.security.blocks.10.image"] .sf-media-actions button')
await page.waitForSelector('[data-path="faces.security.blocks.10.image"] .sf-library .sf-error-text', { timeout: 3000 }).catch(() => fail('library-error'))
libraryFails = false
// An error inside a folded block opens it.
await open('detail', null, 'en')
validation = { ok: false, errors: [{ path: 'faces.security.blocks.7.heading', message: 'Máximo 32 caracteres (tiene 40).' }] }
await page.click('#validate')
await page.waitForSelector('[data-path="faces.security.blocks.7.heading"].sf-error', { state: 'attached', timeout: 3000 }).catch(() => fail('detail-error-marking'))
if (!(await page.locator(`${blocks} > ol > li:nth-child(8) > details`).evaluate((node) => node.open))) fail('detail-error-opens', 'the folded block stayed closed')
validation = { ok: true }
await open('face', 'products', 'en')

// 6. The server's errors mark their fields.
validation = { ok: false, errors: [{ path: 'sections.1.composition.listTitle', message: 'Máximo 24 caracteres (tiene 30).' }] }
await page.click('#validate')
await page.waitForSelector('[data-path="composition.listTitle"].sf-error', { timeout: 3000 }).catch(() => fail('error-marking'))

// 7. The visits view (spec 013): render, tiles, map classes, editor hidden, legend, leave
await page.click('.nav-item[data-kind="visits"]')
let visitsRendered = true
try {
  await page.waitForSelector('#visitsPane[data-ready="true"]', { timeout: 5000 })
} catch {
  fail('visits-render')
  visitsRendered = false
}
if (visitsRendered) {
  const firstTile = (await page.locator('.vz-tile-num').first().textContent()).trim()
  if (firstTile !== '42') fail('visits', `first .vz-tile-num is '${firstTile}' not '42'`)
  const clClass = await page.locator('path[data-cc="CL"]').getAttribute('class')
  if (!clClass.includes('vz-5')) fail('visits', `path[data-cc="CL"] class is '${clClass}', expected vz-5`)
  const esClass = await page.locator('path[data-cc="ES"]').getAttribute('class')
  if (!esClass.includes('vz-2')) fail('visits', `path[data-cc="ES"] class is '${esClass}', expected vz-2 (6 of 20 is the second step)`)
  const frClass = await page.locator('path[data-cc="FR"]').getAttribute('class')
  if (!frClass.includes('vz-0')) fail('visits', `path[data-cc="FR"] class is '${frClass}', expected vz-0`)
  const editorCls = await page.locator('#editorPane').getAttribute('class')
  if (!editorCls.includes('hidden')) fail('visits', '#editorPane is not hidden')
  const legendText = await page.locator('#visitsPane .vz-legend').textContent()
  if (!legendText.includes('4 visitas sin país')) fail('visits', `legend text does not contain '4 visitas sin país'`)
  // Spec 020: the probes panel and the coverage, as the collector reports them.
  const probeRows = await page.locator('#visitsPane .vz-probes .vz-row-name').allTextContents()
  if (probeRows[0] !== '/.env' || !probeRows.includes('ExploitablePaths_URIPATH') || !probeRows.includes('Alemania')) {
    fail('visits-probes', `probe rows are ${JSON.stringify(probeRows.slice(0, 8))}`)
  }
  const hintText = await page.locator('#visitsPane .vz-hint').textContent()
  if (!hintText.includes('48 horas recolectadas') || !hintText.includes('2 horas sin datos') || !hintText.includes('1 tramo truncado')) {
    fail('visits-coverage', `hint is '${hintText}'`)
  }
  if (process.argv.includes('--screenshots')) {
    await page.screenshot({ path: 'walkthrough/admin-visits.png' })
    await page.locator('#visitsPane .vz-probes').scrollIntoViewIfNeeded()
    await page.screenshot({ path: 'walkthrough/admin-visits-probes.png' })
  }
  await loading(() => page.click('.nav-item[data-kind="face"][data-id="agentic"]'))
  const editorAfter = await page.locator('#editorPane').getAttribute('class')
  const visitsAfter = await page.locator('#visitsPane').getAttribute('class')
  if (editorAfter.includes('hidden') || !visitsAfter.includes('hidden')) {
    fail('visits-leave', `editor hidden=${editorAfter.includes('hidden')}, visits hidden=${visitsAfter.includes('hidden')}`)
  }
}

await browser.close()
if (failures.length) {
  console.log(`Admin check failed:\n${failures.map((line) => `  ${line}`).join('\n')}`)
  process.exitCode = 1
} else {
  console.log(`Admin check passed: ${FACES.length * 2 + 7} documents round-trip, lists, template switch, text, image upload, error marking, the detail blocks, the visits view.`)
}
