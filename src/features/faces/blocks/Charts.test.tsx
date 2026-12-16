import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { normalizeBlocks } from '@/kernel/detailBlocks'
import { lineTicks, visibleTicks } from './chartScale'
import { Chart } from './Charts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const bars = {
  kind: 'bars' as const,
  heading: 'Time',
  unit: 's',
  items: [{ label: 'B', value: 3.25 }, { label: 'A', value: 6.5 }, { label: 'C', value: 1 }],
  caption: 'Sample',
}

describe('chart scales', () => {
  it('starts at zero with two clean, distinct steps even on flat or fractional data', () => {
    expect(lineTicks(0)).toEqual([0, 1, 2])
    expect(lineTicks(0.01)).toEqual([0, 0.01, 0.02])
    expect(lineTicks(0.03)).toEqual([0, 0.02, 0.04])
    expect(lineTicks(42)).toEqual([0, 25, 50])
    expect(lineTicks(999999999.99)).toEqual([0, 500000000, 1000000000])
  })

  it('uses the smallest stride at 48 px, suppressing a close neighbour of the last tick', () => {
    const widths = Array(6).fill(20)
    expect(visibleTicks(240, widths)).toEqual([0, 1, 2, 3, 4, 5])
    expect(visibleTicks(239, widths)).toEqual([0, 2, 5])
    expect(visibleTicks(100, widths)).toEqual([0, 5])
    expect(visibleTicks(47, widths)).toEqual([5])
    expect(visibleTicks(240, Array(6).fill(68))).toEqual([0, 2, 5])
  })

  it('keeps long labels apart at phone and desktop widths, always including the final tick', () => {
    const labels = [81, 70, 38, 76, 75, 80, 52, 68, 57, 71, 65, 50]
    for (const width of [120, 154, 224, 256, 330, 590, 810]) {
      const indices = visibleTicks(width, labels)
      expect(indices.at(-1)).toBe(11)
      for (let i = 1; i < indices.length; i++) {
        const a = indices[i - 1]
        const b = indices[i]
        const distance = ((b - a) * width) / 11
        expect(distance).toBeGreaterThanOrEqual(48)
        expect(distance).toBeGreaterThan((labels[a] + labels[b]) / 2)
      }
    }
  })
})

describe('charts in the detail dialog', () => {
  let host: HTMLDivElement
  let root: Root
  beforeEach(() => {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  })

  const texts = (selector: string) => Array.from(host.querySelectorAll(selector), (node) => node.textContent)
  const widths = () => Array.from(host.querySelectorAll<HTMLElement>('.chart-bar'), (mark) => mark.style.width)

  it('sorts without mutating, keeps the original highlight and names both extremes', () => {
    act(() => root.render(<Chart block={{ ...bars, highlight: 0 }} locale="es" />))
    expect(bars.items.map((row) => row.label)).toEqual(['B', 'A', 'C'])
    expect(texts('[data-chart-label="category"]')).toEqual(['A', 'B', 'C'])
    expect(texts('[data-chart-label="value"]')).toEqual(['6,5', '3,25', '1'])
    expect(widths().slice(0, 2)).toEqual(['100%', '50%'])
    expect(host.querySelectorAll('[data-context]')).toHaveLength(2)
    expect(texts('.chart-row[data-highlighted] [data-chart-label]')).toEqual(['B', '3,25'])
    expect(host.querySelector('[role="img"]')?.getAttribute('aria-label'))
      .toBe('Time. Mínimo: C 1 s. Máximo: A 6,5 s. Destacada: B 3,25 s')
    expect(texts('figcaption')).toEqual(['Sample'])
  })

  it('opens and closes an associated, localized table with the same highlighted row', () => {
    act(() => root.render(<Chart block={{ ...bars, highlight: 0 }} locale="es" />))
    const toggle = host.querySelector('button')!
    const table = host.querySelector('table')!
    expect(toggle.getAttribute('aria-controls')).toBe(table.id)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(table.hidden).toBe(true)
    expect(toggle.textContent).toBe('Ver como tabla')
    act(() => toggle.click())
    expect(table.hidden).toBe(false)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(texts('th[scope="col"]')).toEqual(['Rótulo', 'Valor (s)'])
    expect(texts('th[scope="row"]')).toEqual(['A', 'B (Destacada)', 'C'])
    expect(texts('td')).toEqual(['6,5', '3,25', '1'])
    expect(toggle.textContent).toBe('Ocultar tabla')
    act(() => toggle.click())
    expect(table.hidden).toBe(true)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })

  it('respects given order and shows every bar in the accent when none is highlighted', () => {
    act(() => root.render(<Chart block={{ ...bars, order: 'given' }} locale="en" />))
    expect(texts('[data-chart-label="category"]')).toEqual(['B', 'A', 'C'])
    expect(texts('td')).toEqual(['3.25', '6.5', '1'])
    expect(host.querySelector('[data-context], [data-highlighted]')).toBeNull()
    expect(host.querySelector('[role="img"]')?.getAttribute('aria-label')).not.toContain('Highlighted')
  })

  it('prints a single defensive zero and ignores an invalid highlight', () => {
    const [block] = normalizeBlocks([{ ...bars, items: [{ label: 'A', value: -1 }], highlight: 9 }])
    if (block.kind !== 'bars') throw Error('Expected a bar chart')
    act(() => root.render(<Chart block={block} locale="en" />))
    expect(widths()).toEqual(['0%'])
    expect(texts('[data-chart-label="value"]')).toEqual(['0'])
    expect(host.querySelector('[data-highlighted], [data-context]')).toBeNull()
  })

  it('draws at the actual width and redraws with fewer labels after resizing', () => {
    let measure: () => void
    const disconnect = vi.fn()
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { measure = callback }
      observe() {}
      disconnect = disconnect
    })
    const points = Array.from({ length: 6 }, (_, i) => ({ label: String(i + 1), value: i * 2 }))
    act(() => root.render(<Chart block={{ kind: 'line', heading: 'Count', points }} locale="en" />))
    const svg = host.querySelector('svg[role="img"]')!
    let width = 260
    Object.defineProperty(svg, 'clientWidth', { get: () => width })
    act(() => measure())
    expect(svg.hasAttribute('viewBox')).toBe(false)
    expect(texts('[data-chart-label="x"]')).toEqual(['1', '2', '3', '4', '5', '6'])
    expect(svg.querySelector('polyline')?.getAttribute('points')).toMatch(/^10,174 .*250,30$/)
    expect(texts('[data-chart-label="y"]')).toEqual(['0', '5', '10'])
    expect(texts('[data-chart-label="value"]')).toEqual(['10'])
    width = 180
    act(() => measure())
    expect(texts('[data-chart-label="x"]')).toEqual(['1', '3', '6'])
    expect(svg.querySelector('polyline')?.getAttribute('points')).toMatch(/^10,174 .*170,30$/)
    act(() => root.render(null))
    expect(disconnect).toHaveBeenCalledOnce()
  })

  it('gives every point a hover title and a table row, without keyboard stops', () => {
    const block = { kind: 'line' as const, heading: bars.heading, points: bars.items, unit: bars.unit }
    act(() => root.render(<Chart block={block} locale="en" />))
    expect(host.querySelector('[role="img"]')?.getAttribute('aria-label'))
      .toBe('Time. Minimum: C 1 s. Maximum: A 6.5 s')
    expect(texts('circle title')).toEqual(['B: 3.25 s', 'A: 6.5 s', 'C: 1 s'])
    expect(host.querySelector('svg [tabindex]')).toBeNull()
    expect(texts('button')).toEqual(['View as table'])
    expect(texts('th[scope="row"]')).toEqual(['B', 'A', 'C'])
    expect(texts('td')).toEqual(['3.25', '6.5', '1'])
  })

  it('keeps a two-point zero line drawable and its values readable', () => {
    const points = [{ label: 'Q1', value: 0 }, { label: 'Q2', value: 0 }]
    act(() => root.render(<Chart block={{ kind: 'line', heading: 'Tests', points }} locale="es" />))
    expect(texts('td')).toEqual(['0', '0'])
    expect(texts('[data-chart-label="value"]')).toEqual(['0'])
    expect(host.querySelector('polyline')?.getAttribute('points')).toMatch(/^\d+,174 \d+,174$/)
  })
})
