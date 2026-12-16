import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { contrastRatio, MARK_CONTRAST } from '@/kernel/contrast'
import { chartAccent } from './chartAccent'

const css = readFileSync('src/styles/tokens.css', 'utf8')
const token = (name: string) => css.split('--color-' + name + ':')[1].split(';')[0].trim()
const names = ['night-800', 'violet-300', 'chart-context'] as const

describe('the detail charts use the current theme', () => {
  beforeEach(() => {
    for (const name of names) document.documentElement.style.setProperty('--color-' + name, token(name))
  })
  afterEach(() => {
    for (const name of names) document.documentElement.style.removeProperty('--color-' + name)
  })
  it('keeps a contrasting accent and replaces unreadable or invalid accents', () => {
    expect(chartAccent(token('ink-50'))).toBe(token('ink-50'))
    expect(chartAccent(token('night-800'))).toBe(token('violet-300'))
    expect(chartAccent('invalid')).toBe(token('violet-300'))
  })
  it('checks both the context marks and the fallback on the light end of the surface', () => {
    for (const mark of ['chart-context', 'violet-300']) {
      expect(contrastRatio(token(mark), token('night-800'))).toBeGreaterThanOrEqual(MARK_CONTRAST)
    }
  })
})
