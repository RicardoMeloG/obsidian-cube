// @vitest-environment node
import { randomBytes } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { copyFileSync, readFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it } from 'vitest'
import budget from './budget.json'

// Exercise the actual CLI without rebuilding the site or writing its limits.
function measure(change: 'none' | 'merged' | 'preload' | 'css' | 'profile' | 'oversized' | 'italic' | 'missing' | 'duplicate' | 'late' | 'omitted' | 'unneeded' | 'reserve' | 'absent' | 'example' | 'mixed' | 'invalidDuplicate', update = false) {
  const dir = mkdtempSync(join(update ? process.cwd() : tmpdir(), 'cube-budget-'))
  try {
    const put = (name: string, data: string) => writeFileSync(join(dir, name), data)
    mkdirSync(join(dir, 'assets'))
    mkdirSync(join(dir, 'content'))
    put('content/site.example.en.json', '{}')
    if (change !== 'absent') put('content/site.es.json', JSON.stringify({
      section: { rich: ['italic', 'omitted', 'mixed'].includes(change) ? '<EM class="a">hello</EM>' : 'plain' },
    }))
    if (change === 'example') put('content/site.example.es.json', '{"body":"<i>example</i>"}')
    let html = '<script type="module"></script>'
    for (const pattern of [...budget.alwaysLoaded, budget.conditionalItalic]) {
      const file = pattern.replace('*', 'abc')
      const italic = pattern === budget.conditionalItalic
      if (italic && change === 'missing') continue
      mkdirSync(dirname(join(dir, file)), { recursive: true })
      if (italic && change === 'reserve') writeFileSync(join(dir, file), randomBytes(budget.limitBytes))
      else put(file, '')
      if (!file.endsWith('.woff2') || (italic && !['italic', 'unneeded', 'mixed'].includes(change))) continue
      if (change === 'late') continue
      const preload = `<link href="/${file}" crossorigin as="font" rel="preload">`
      html += change === 'duplicate' ? preload + preload : preload
      if (change === 'invalidDuplicate') html += preload.replace(' crossorigin', '')
    }
    const css = 'assets/DetailBlocks-abc.css'
    const js = 'assets/DetailBlocks-abc.js'
    put(css, 'body{}')
    if (change !== 'merged') {
      const payload = change === 'oversized' ? randomBytes(2 * budget.lazyLimitBytes).toString('base64') : 'dialog'
      put(js, 'export default ' + JSON.stringify(payload))
    }
    if (change === 'preload') html += `<link href="/${js}" rel="modulepreload">`
    if (change === 'css') html += `<link rel='stylesheet' href='/${css}'>`
    if (change === 'profile') put('profile.html', `<link rel="preload" href="/${css}">`)
    put('index.html', html)
    if (change === 'mixed') put('other.html', html.replace('<script ', '<script defer ').replace(/<link[^>]*instrument-sans-latin-wght-italic[^>]*>/, ''))
    if (update) {
      // Run a disposable copy so a regression cannot change the real limits.
      const script = join(dir, 'check-budget.mjs')
      const limits = join(dir, 'checks', 'budget.json')
      mkdirSync(dirname(limits))
      copyFileSync('scripts/check-budget.mjs', script)
      copyFileSync('scripts/checks/budget.json', limits)
      const before = readFileSync(limits, 'utf8')
      const result = spawnSync(process.execPath, [script, '--out-dir=' + dir, '--update', '--content=published'], { encoding: 'utf8' })
      expect(readFileSync(limits, 'utf8')).toBe(before)
      return result
    }
    return spawnSync(process.execPath, ['scripts/check-budget.mjs', '--out-dir=' + dir, '--content=' + (change === 'example' ? 'example' : 'published')], { encoding: 'utf8' })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

it('keeps separate dialog files off the first view', () => {
  const result = measure('none')
  expect(result.status).toBe(0)
  expect(result.stdout).toContain('Rich dialog:')
})

it.each([
  ['merged', 'Expected one separate'],
  ['preload', 'must not load from index.html'],
  ['css', 'must not load from index.html'],
  ['profile', 'must not load from profile.html'],
  ['oversized', 'Rich dialog over budget'],
] as const)('rejects a %s dialog build', (change, reason) => {
  const result = measure(change)
  expect(result.status).toBe(1)
  expect(result.stderr).toContain(reason)
})

it('counts an optional italic preload with href before rel', () => {
  const result = measure('italic')
  expect(result.status).toBe(0)
  expect(result.stdout).toContain('Reading italic on demand: 0 bytes')
})

it.each(['missing', 'duplicate', 'late'] as const)('rejects a %s font asset or preload', (change) => {
  const result = measure(change)
  expect(result.status).toBe(1)
  expect(result.stdout + result.stderr).toMatch(/Expected one asset|Missing or duplicate font preload/)
})

it.each([
  ['omitted', 'Missing or duplicate font preload'],
  ['example', 'Missing or duplicate font preload'],
  ['unneeded', 'Unexpected italic'],
  ['reserve', 'Over budget'],
  ['absent', 'Missing site document'],
  ['invalidDuplicate', 'Missing or duplicate font preload'],
] as const)('rejects %s independently of the preload tags', (change, reason) => {
  const result = measure(change)
  expect(result.status).toBe(1)
  expect(result.stdout + result.stderr).toContain(reason)
})

it('checks application pages with reordered module attributes', () => {
  const result = measure('mixed')
  expect(result.status).toBe(1)
  expect(result.stdout).toContain('Missing or duplicate font preload in other.html')
})

it('refuses to update the ceiling when the reserve exceeds it', () => {
  const result = measure('reserve', true)
  expect(result.status).toBe(1)
  expect(result.stdout).toContain('Not raising the limit')
})
