import { act, createRef, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { interfaceCopy } from '@/features/content/copy'
import { Cta } from '@/features/stage/blocks'
import type { SiteLocale } from '@/kernel/siteContent'
import * as chunk from './DetailBlocks'
import { DetailDialog } from './DetailDialog'
import { DetailIntent, requestDetail } from './detailIntent'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: ReturnType<typeof createRoot>
const load = vi.fn(async () => chunk)
const fetchJson = vi.fn<typeof fetch>()
const props = {
  faceLabel: 'Security',
  closeLabel: 'Close',
  onClose: vi.fn(),
  restoreFocusRef: createRef<HTMLElement>(),
  detail: {
    title: 'Example',
    summary: 'Initial summary',
    points: ['Point'],
    links: [{ label: 'Link', href: 'https://example.org' }],
  },
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false }
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  vi.stubGlobal('fetch', fetchJson)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

function open(locale: SiteLocale) {
  root.render(
    <StrictMode>
      <DetailDialog {...props} source={{ face: 'security', locale, load, accent: 'var(--color-violet-300)' }} />
    </StrictMode>,
  )
}

function silenceExpectedFailure() {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
}

describe('the optional content of the detail dialog', () => {
  it('prefetches only for the opener, shares its request and retries a failed import without losing the shell', async () => {
    const copy = interfaceCopy('en')
    let resolve!: (response: Response) => void
    fetchJson.mockReturnValueOnce(new Promise<Response>((done) => { resolve = done }))
    const prefetch = vi.fn(() => requestDetail('en'))
    act(() => root.render(
      <DetailIntent value={prefetch}>
        <Cta cta={{ label: 'Website', href: 'https://example.org' }} onOpenDetail={vi.fn()} />
        <Cta cta={{ label: 'Open' }} onOpenDetail={vi.fn()} />
      </DetailIntent>,
    ))
    host.querySelector('a')!.focus()
    expect(fetchJson).not.toHaveBeenCalled()
    const opener = host.querySelector('button')!
    opener.dispatchEvent(new MouseEvent('pointerover', { bubbles: true }))
    opener.focus()
    opener.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    expect(prefetch).toHaveBeenCalledTimes(3)
    expect(fetchJson).toHaveBeenCalledExactlyOnceWith('/content/detail.en.json', { cache: 'no-store', signal: expect.any(AbortSignal) })
    expect(load).not.toHaveBeenCalled()

    await act(async () => open('en'))
    expect(host.querySelector('.busy-ring[aria-busy="true"]')?.getAttribute('aria-label')).toBe(copy.detailLoading)
    expect(host.textContent).toContain('Initial summary')
    expect(load).not.toHaveBeenCalled()

    silenceExpectedFailure()
    load.mockRejectedValueOnce(new Error('offline'))
    const blocks = [
      { kind: 'future', heading: 'Unknown' },
      { kind: 'text', heading: 'Malformed' },
      { kind: 'text', heading: 'Method', body: 'Validated' },
    ]
    await act(async () => resolve(Response.json({ locale: 'en', faces: { security: { blocks } } })))
    expect(host.textContent).toContain(copy.detailFailed)
    expect(host.querySelector('h2')?.textContent).toBe('Example')
    expect(host.querySelector('a')?.textContent).toBe('Link')
    const retry = host.querySelector<HTMLButtonElement>('[role=status] button')!
    expect(retry.textContent).toBe(copy.detailRetry)
    retry.focus()
    await act(async () => retry.click())
    expect(load).toHaveBeenCalledTimes(2)
    expect(fetchJson).toHaveBeenCalledOnce()
    expect(host.querySelector('[aria-busy]')).toBeNull()
    expect(host.querySelector('[role=status]')).toBeNull()
    const order = Array.from(host.querySelectorAll('li, h3, a'), (node) => node.textContent)
    expect(order).toEqual(['Point', 'Method', copy.detailLinks, 'Link'])
    expect(host.textContent).toContain('Validated')
    expect(document.activeElement).toBe(host.querySelector('h2'))
  })

  it('offers a fresh request on network failure and preserves the original DOM if the document is absent', async () => {
    await act(async () => root.render(<DetailDialog {...props} />))
    const original = host.innerHTML
    silenceExpectedFailure()
    fetchJson.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(new Response(null, { status: 404 }))
    await act(async () => open('es'))
    expect(host.textContent).toContain(interfaceCopy('es').detailFailed)
    await act(async () => host.querySelector<HTMLButtonElement>('[role=status] button')!.click())
    expect(fetchJson).toHaveBeenCalledTimes(2)
    expect(load).not.toHaveBeenCalled()
    expect(host.innerHTML).toBe(original)
    await act(async () => root.render(null))
    await act(async () => open('es'))
    expect(fetchJson).toHaveBeenCalledTimes(2)
    expect(host.innerHTML).toBe(original)
  })
})
