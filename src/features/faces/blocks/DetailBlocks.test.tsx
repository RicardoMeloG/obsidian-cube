import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import fixture from '../../../../scripts/checks/fixtures/detail-blocks.json'
import { interfaceCopy } from '@/features/content/copy'
import { BLOCK_KINDS, faceBlocks, parseDetailContent, type DetailBlock } from '@/kernel/detailBlocks'
import type { SiteLocale } from '@/kernel/siteContent'
import DetailBlocks from './DetailBlocks'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root
const dialog = document.createElement('div')
dialog.className = 'detail-dialog'

function render(blocks: DetailBlock[], hasLinks = false, locale: SiteLocale = 'en') {
  const panel = document.createElement('div')
  dialog.replaceChildren(panel)
  document.body.append(dialog)
  root = createRoot(panel)
  act(() => root.render(<DetailBlocks blocks={blocks} hasLinks={hasLinks} locale={locale} accent="" />))
  return panel
}

afterEach(() => {
  act(() => root.unmount())
  dialog.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const prose: DetailBlock = { kind: 'text', heading: 'Context', body: 'Short paragraph.' }

describe('the detail sections', () => {
  for (const locale of ['en', 'es'] as const) {
    it(`renders the ${locale} stress fixture in document order with a single title per section`, () => {
      const blocks = faceBlocks(parseDetailContent(fixture[locale]), 'security')
      const panel = render(blocks, true, locale)
      const copy = interfaceCopy(locale)
      const sections = Array.from(panel.querySelectorAll('section'))
      expect(new Set(sections.map((section) => section.dataset.detailBlock))).toEqual(new Set(BLOCK_KINDS))
      expect(panel.querySelectorAll('h3')).toHaveLength(blocks.length + 1)
      expect(panel.querySelector('nav')?.getAttribute('aria-label')).toBe(copy.detailIndex)
      const links = Array.from(panel.querySelectorAll('nav a'))
      expect(links.map((link) => link.textContent)).toEqual([...blocks.map((block) => block.heading), copy.detailLinks])
      links.forEach((link, i) => {
        const id = 'detail-block-' + (i + 1)
        expect(link.getAttribute('href')).toBe('#' + id)
        expect(panel.querySelector('h3#' + id)?.textContent).toBe(link.textContent)
      })
      const labels = panel.querySelectorAll('.detail-case:first-of-type dt')
      expect(Array.from(labels, (label) => label.textContent).slice(0, 3)).toEqual([copy.caseProblem, copy.caseAction, copy.caseResult])
      blocks.forEach((block, position) => {
        const section = sections[position]
        expect(section.dataset.detailBlock).toBe(block.kind)
        if (block.kind === 'evidence') {
          const image = section.querySelector('img')!
          expect(image.alt).toBe(block.image.alt)
          expect(image.getAttribute('src')).toBe(block.image.src)
          expect(image.width).toBe(block.image.width)
          expect(image.height).toBe(block.image.height)
          expect(image.getAttribute('loading')).toBe('lazy')
          expect(image.getAttribute('decoding')).toBe('async')
          expect(section.querySelector('figcaption')?.textContent).toBe(block.caption)
        }
        if (block.kind === 'steps' || block.kind === 'timeline') {
          expect(section.querySelectorAll('li')).toHaveLength(block.items.length)
          expect(section.textContent).toContain(block.items.at(-1)!.title)
        }
        if (block.kind === 'figures') {
          expect(Array.from(section.querySelectorAll('dd'), (item) => item.textContent)).toEqual(block.items.map((item) => item.value))
        }
        if (block.kind === 'line' || block.kind === 'bars') {
          expect(section.querySelector('[role="img"]')).toBeTruthy()
          expect(section.querySelector('figcaption')?.textContent).toBe(block.caption)
        }
      })
    })
  }

  it('counts only drawable blocks, excluding links, when deciding to show the index', () => {
    const blocks = faceBlocks(parseDetailContent({
      locale: 'en',
      faces: { security: { blocks: [prose, { kind: 'future' }, { kind: 'steps', heading: 'Empty', items: [] }, prose] } },
    }), 'security')
    const panel = render(blocks, true)
    expect(panel.querySelector('nav')).toBeNull()
    expect(panel.querySelectorAll('section')).toHaveLength(2)
    expect(panel.querySelector('#detail-block-3')?.textContent).toBe('Links')
    expect(panel.querySelector('a')).toBeNull()
  })

  it('sanitizes rich prose and treats headings and steps as literal text', () => {
    const text = '<strong>one</strong>'
    const panel = render([
      { kind: 'text', heading: text, body: text + '<img src="bad">' },
      { kind: 'steps', heading: 'Steps', items: [{ title: 'First', text }] },
    ])
    expect(panel.querySelector('h3')?.textContent).toBe(text)
    expect(panel.querySelector('li p')?.textContent).toBe(text)
    expect(panel.querySelector('.detail-prose strong')?.textContent).toBe('one')
    expect(panel.querySelector('img')).toBeNull()
  })
})

describe('the sticky section index', () => {
  it.each([
    { reduced: false, behavior: 'smooth' },
    { reduced: true, behavior: 'instant' },
  ])('moves focus without changing the URL and scrolls with $behavior behavior', ({ reduced, behavior }) => {
    vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
    const panel = render([prose, prose, prose])
    const links = panel.querySelectorAll('nav a')
    expect(links).toHaveLength(3)
    expect(panel.querySelector('[aria-current="true"]')).toBe(links[0])
    const heading = panel.querySelector<HTMLElement>('#detail-block-2')!
    heading.scrollIntoView = vi.fn()
    const focus = vi.spyOn(heading, 'focus')
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    act(() => { links[1].dispatchEvent(click) })
    expect(click.defaultPrevented).toBe(true)
    expect(heading.tabIndex).toBe(-1)
    expect(document.activeElement).toBe(heading)
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(heading.scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior })
    expect(panel.querySelector('[aria-current="true"]')).toBe(links[1])
  })

  it('reveals the active phone link without scrolling the panel to the index', () => {
    const panel = render([prose, prose, prose])
    const strip = panel.querySelector<HTMLElement>('nav > div')!
    const heading = panel.querySelector<HTMLElement>('#detail-block-3')!
    const link = strip.querySelectorAll('a')[2]
    Object.defineProperties(strip, { scrollWidth: { value: 360 }, clientWidth: { value: 220 } })
    strip.scrollBy = vi.fn()
    heading.scrollIntoView = vi.fn()
    link.scrollIntoView = vi.fn()
    vi.spyOn(strip, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 220, 44))
    vi.spyOn(link, 'getBoundingClientRect').mockReturnValue(new DOMRect(250, 0, 110, 44))
    act(() => link.click())
    expect(strip.scrollBy).toHaveBeenCalledWith({ left: 140 })
    expect(link.scrollIntoView).not.toHaveBeenCalled()
    expect(heading.scrollIntoView).toHaveBeenCalledOnce()
  })

  it('measures a wrapping index and tracks the last crossed heading or the short final section', () => {
    let measure!: () => void
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { measure = callback }
      observe() {}
      disconnect() {}
    })
    const panel = render([prose, prose, prose], true)
    Object.defineProperties(panel, { scrollHeight: { value: 800 }, clientHeight: { value: 500 } })
    const nav = panel.querySelector('nav')!
    const links = nav.querySelectorAll('a')
    vi.spyOn(nav, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 80))
    panel.querySelectorAll('h3').forEach((heading, i) => {
      vi.spyOn(heading, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 100 + i * 150 - panel.scrollTop, 400, 40))
    })
    act(() => measure())
    expect(panel.style.getPropertyValue('--detail-index-height')).toBe('80px')
    const current = () => nav.querySelector('[aria-current="true"]')
    expect(current()).toBe(links[0])
    panel.scrollTop = 170
    act(() => { panel.dispatchEvent(new Event('scroll')) })
    expect(current()).toBe(links[1])
    panel.scrollTop = 300
    act(() => { panel.dispatchEvent(new Event('scroll')) })
    expect(current()).toBe(links[3])
  })
})
