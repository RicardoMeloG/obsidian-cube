// First-view budget (spec 010, H-07).
//
// Counts everything a visitor downloads before the first face is shown: the
// page's HTML, the entry script and its preloaded chunks, the stylesheets, and
// the public files the first view always loads (listed in the budget file).
// Every page of the site is a first view (one per language and face, ADR 009),
// and the heaviest one counts. Sizes are gzip, as a CDN serves them.
// The limit is a ratchet: it is the last
// accepted value, plus 1% so builds with the example or the private content
// both fit, and it only goes down unless a spec raises it.
//
//   node scripts/check-budget.mjs           check dist/ against the limit
//   node scripts/check-budget.mjs --content=example  match a forced example build
//   node scripts/check-budget.mjs --update  lower the limit to the current size
//
// Requires `npm run build` first.

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve as resolvePath } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { parse } from 'parse5'

const BUDGET_PATH = fileURLToPath(new URL('./checks/budget.json', import.meta.url))
const reviewBuild = process.argv.find(arg => arg.startsWith('--out-dir='))?.slice('--out-dir='.length)
const DIST = reviewBuild ? resolvePath(reviewBuild) : fileURLToPath(new URL('../dist', import.meta.url))
console.log(`Build measured: ${DIST}`)

const budget = JSON.parse(readFileSync(BUDGET_PATH, 'utf8'))

// alwaysLoaded entries may use * for the hash in a built file name.
const builtFiles = readdirSync(join(DIST, 'assets')).map((name) => `assets/${name}`)
const resolve = (pattern) =>
  pattern.includes('*') ? builtFiles.filter((file) => new RegExp(`^${pattern.replace(/[.]/g, '\\.').replace('*', '[^/]+')}$`).test(file)) : [pattern]
function requiredAsset(pattern) {
  const matches = resolve(pattern)
  if (matches.length !== 1) throw new Error(`Expected one asset matching ${pattern}, found ${matches.length}`)
  return matches[0]
}
const alwaysLoaded = budget.alwaysLoaded.map(requiredAsset)
const italic = requiredAsset(budget.conditionalItalic)

// Check the documents the build selected, independently of the generated links.
const mode = process.argv.find(arg => arg.startsWith('--content='))?.slice(10)
  ?? (process.env.OBSIDIAN_CONTENT || 'published')
if (!['example', 'published'].includes(mode)) throw new Error('Expected --content=published or --content=example')
function readSite(locale) {
  const published = join(DIST, 'content', 'site.' + locale + '.json')
  const file = mode === 'published' && existsSync(published)
    ? published : join(DIST, 'content', 'site.example.' + locale + '.json')
  if (!existsSync(file)) throw new Error('Missing site document: ' + file)
  return JSON.parse(readFileSync(file, 'utf8'))
}
function hasEmphasis(value) {
  if (typeof value === 'string') return /<(?:em|i)(?=[\s/>])/i.test(value)
  return value && typeof value === 'object' && Object.values(value).some(hasEmphasis)
}
const withItalic = ['en', 'es'].map(readSite).some(hasEmphasis)

function firstView(page) {
  const html = readFileSync(join(DIST, page), 'utf8')
  let app = false
  const referenced = []
  const declared = []
  const preloads = []
  function visit(node) {
    if (node.tagName === 'script' || node.tagName === 'link') {
      const attrs = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]))
      if (node.tagName === 'script' && attrs.type?.toLowerCase() === 'module') app = true
      const rel = (attrs.rel ?? '').toLowerCase().split(/\s+/)
      const url = node.tagName === 'script' ? attrs.src : attrs.href
      if (url?.startsWith('/') && !url.startsWith('//')) {
        if (node.tagName === 'script' || rel.some((r) => ['modulepreload', 'stylesheet', 'preload'].includes(r))) referenced.push(url.slice(1))
        if (rel.includes('preload')) declared.push(url.slice(1))
        if (rel.includes('preload') && attrs.as === 'font' && ['', 'anonymous'].includes(attrs.crossorigin)) preloads.push(url.slice(1))
      }
    }
    for (const child of node.childNodes ?? []) visit(child)
  }
  visit(parse(html))
  if (!app) return null
  const sizes = [...new Set([page, ...referenced, ...alwaysLoaded])].map((file) => ({ file, gzip: gzipSync(readFileSync(join(DIST, file))).length }))
  // Include the link markup in the hypothetical rich first view as well.
  const tag = '<link rel="preload" href="/' + italic + '" as="font" type="font/woff2" crossorigin="">'
  const at = Math.max(0, html.indexOf('<link rel="preload"'))
  const rich = html.slice(0, at) + tag + '\n    ' + html.slice(at)
  const markup = withItalic ? 0 : Math.max(0, gzipSync(rich).length - sizes[0].gzip)
  return { page, preloads, declared, referenced, sizes, markup, total: sizes.reduce((sum, entry) => sum + entry.gzip, 0) }
}

const views = readdirSync(DIST, { recursive: true })
  .map((name) => relative(DIST, join(DIST, name)).replaceAll('\\', '/'))
  .filter((file) => file.endsWith('.html'))
  .map(firstView).filter(Boolean)
if (!views.some(view => view.page === 'index.html')) throw new Error('Missing app entry in index.html')
const heaviest = views.reduce((worst, view) => (view.total > worst.total ? view : worst))
const total = heaviest.total
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`

for (const entry of heaviest.sizes) console.log(`  ${kb(entry.gzip).padStart(9)}  ${entry.file}`)
console.log(`First view: ${kb(total)} gzip, ${heaviest.page}, the heaviest of ${views.length} pages (limit ${kb(budget.limitBytes)})`)

// A built file the first view always needs is announced in every page, so the
// browser fetches it at once instead of after the CSS that names it (ADR 006).
// An update on a plain-text site must leave room for an editor to add emphasis.
const optionalBytes = withItalic ? 0 : gzipSync(readFileSync(join(DIST, italic))).length
const fullSize = Math.max(...views.map(view => view.total + view.markup + optionalBytes))
console.log('Headroom including emphasis:', budget.limitBytes - fullSize, 'bytes')
console.log(`First-view headroom: ${budget.limitBytes - total} bytes. Reading italic on demand: ${optionalBytes} bytes.`)
const requiredFonts = alwaysLoaded.filter((file) => file.endsWith('.woff2'))
if (withItalic) requiredFonts.push(italic)
for (const view of views) {
  if (!withItalic && view.referenced.includes(italic)) {
    console.error('Unexpected italic reference in ' + view.page)
    process.exitCode = 1
  }
  const late = requiredFonts.filter(file =>
    view.declared.filter(url => url === file).length !== 1 || !view.preloads.includes(file))
  for (const file of late) console.log(`Missing or duplicate font preload in ${view.page}: ${file}`)
  if (late.length > 0) process.exitCode = 1
}

// The renderer and its CSS travel only when a dialog needs them. A missing
// chunk (e.g. a static import) must fail even if the total still fits.
const chunks = ['js', 'css'].map((extension) => resolve(`assets/DetailBlocks-*.${extension}`))
if (chunks.some((files) => files.length !== 1)) {
  console.error('Expected one separate DetailBlocks script and one stylesheet. Check the lazy import and rebuild.')
  process.exit(1)
}
const lazy = chunks.flat().reduce((sum, file) => sum + gzipSync(readFileSync(join(DIST, file))).length, 0)
for (const page of readdirSync(DIST, { recursive: true }).filter((name) => name.endsWith('.html'))) {
  const html = readFileSync(join(DIST, page), 'utf8')
  if (/<(?:script|link)\b[^>]*\b(?:src|href)\s*=\s*["'][^"']*\bDetailBlocks-[^"']+\.(?:js|css)\b/i.test(html)) {
    console.error(`Dialog assets must not load from ${page}.`)
    process.exitCode = 1
  }
}
if (!Number.isSafeInteger(budget.lazyLimitBytes) || budget.lazyLimitBytes <= 0) {
  console.error('Missing or invalid lazyLimitBytes.')
  process.exit(1)
}
console.log(`Rich dialog: ${kb(lazy)} gzip (limit ${kb(budget.lazyLimitBytes)}).`)
if (lazy > budget.lazyLimitBytes) {
  console.error(`Rich dialog over budget by ${lazy - budget.lazyLimitBytes} bytes.`)
  process.exitCode = 1
}

if (process.argv.includes('--update')) {
  if (process.exitCode) process.exit(1)
  if (fullSize > budget.limitBytes) {
    console.log('Not raising the limit: a larger first view needs a spec that says why.')
    process.exitCode = 1
  } else {
    // Never above the current limit: the 1% headroom must not let the ratchet climb.
    const limitBytes = Math.min(budget.limitBytes, Math.ceil(fullSize * 1.01))
    const lazyLimitBytes = Math.min(budget.lazyLimitBytes, Math.ceil(lazy * 1.01))
    writeFileSync(BUDGET_PATH, `${JSON.stringify({ ...budget, limitBytes, lazyLimitBytes }, null, 2)}\n`)
    console.log(`Limits set to ${kb(limitBytes)} and ${kb(lazyLimitBytes)}.`)
  }
} else if (fullSize > budget.limitBytes) {
  console.log(`Over budget by ${kb(fullSize - budget.limitBytes)}.`)
  process.exitCode = 1
} else if (fullSize < budget.limitBytes * 0.94) {
  console.log('More than 5% under the limit: run with --update to lock in the gain.')
}
