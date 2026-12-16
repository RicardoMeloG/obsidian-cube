// @vitest-environment node
import { randomBytes } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it } from 'vitest'
import budget from './budget.json'

// Exercise the actual CLI without rebuilding the site or writing its limits.
function measure(change: 'none' | 'merged' | 'preload' | 'css' | 'profile' | 'oversized') {
  const dir = mkdtempSync(join(tmpdir(), 'cube-budget-'))
  try {
    const put = (name: string, data: string) => writeFileSync(join(dir, name), data)
    mkdirSync(join(dir, 'assets'))
    for (const file of budget.alwaysLoaded) {
      if (file.includes('*')) continue
      mkdirSync(dirname(join(dir, file)), { recursive: true })
      put(file, '')
    }
    const css = 'assets/DetailBlocks-abc.css'
    const js = 'assets/DetailBlocks-abc.js'
    put(css, 'body{}')
    if (change !== 'merged') {
      const payload = change === 'oversized' ? randomBytes(2 * budget.lazyLimitBytes).toString('base64') : 'dialog'
      put(js, 'export default ' + JSON.stringify(payload))
    }
    let html = '<script type="module"></script>'
    if (change === 'preload') html += `<link href="/${js}" rel="modulepreload">`
    if (change === 'css') html += `<link rel='stylesheet' href='/${css}'>`
    if (change === 'profile') put('profile.html', `<link rel="preload" href="/${css}">`)
    put('index.html', html)
    return spawnSync(process.execPath, ['scripts/check-budget.mjs', '--out-dir=' + dir], { encoding: 'utf8' })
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
