import { act, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { getDefaultSiteContent } from '@/kernel/siteContent'
import type { SiteContent } from '@/kernel/siteContent'
import { useSiteContent } from './useSiteContent'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function mount() {
  const host = document.createElement('div')
  const root = createRoot(host)
  const requests: ((r: Response) => void)[] = []
  vi.stubGlobal('fetch', () => new Promise<Response>((resolve) => requests.push(resolve)))
  function View() {
    const { content, ready, setLocale, pendingLocale } = useSiteContent()
    return <button aria-busy={!!pendingLocale} disabled={!ready} onClick={() => setLocale('es')}>{ready ? content.identity.displayName : ''}</button>
  }
  act(() => root.render(<StrictMode><View /></StrictMode>))
  const published = (name: string, locale: SiteContent['locale'] = 'en') => {
    const doc = getDefaultSiteContent(locale)
    const data = { ...doc, identity: { ...doc.identity, displayName: name } }
    return Response.json(data)
  }
  return { button: host.querySelector('button')!, requests, published, close: () => act(() => root.unmount()) }
}

beforeEach(() => {
  vi.useFakeTimers()
  window.history.replaceState(null, '', '/agentic')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  window.history.replaceState(null, '', '/')
  document.documentElement.lang = 'en'
  localStorage.clear()
})

it('ignores a superseded load, reveals real content and keeps it during a language change', async () => {
  const { button, requests, published, close } = mount()
  await act(async () => requests[0](published('Obsolete')))
  act(() => vi.advanceTimersByTime(2200))
  expect(button.disabled).toBe(true)
  expect(button.textContent).toBe('')
  await act(async () => requests[1](published('Site author')))
  expect(button.textContent).toBe('Site author')
  act(() => button.click())
  expect(button.textContent).toBe('Site author')
  expect(button.getAttribute('aria-busy')).toBe('true')
  expect(document.documentElement.lang).toBe('en')
  await act(async () => requests[2](published('Autor', 'es')))
  expect(button.getAttribute('aria-busy')).toBe('false')
  expect(document.documentElement.lang).toBe('es')
  expect(button.textContent).toBe('Autor')
  close()
})

it('bounds the wait and replaces the fallback when a stalled request recovers', async () => {
  const { button, requests, published, close } = mount()
  act(() => vi.advanceTimersByTime(2999))
  expect(button.disabled).toBe(true)
  act(() => vi.advanceTimersByTime(1))
  expect(button.textContent).toBe(getDefaultSiteContent('en').identity.displayName)
  await act(async () => requests[1](published('Site author')))
  expect(button.textContent).toBe('Site author')
  close()
})

it('allows the example immediately on a missing document and cancels the deadline on unmount', async () => {
  const { button, requests, close } = mount()
  await act(async () => requests[1](new Response(null, { status: 404 })))
  expect(button.disabled).toBe(false)
  expect(button.textContent).toBe(getDefaultSiteContent('en').identity.displayName)
  act(() => button.click())
  // Flush jsdom's storage event, scheduled by rememberLocale on click.
  act(() => vi.advanceTimersByTime(0))
  expect(vi.getTimerCount()).toBe(1)
  close()
  expect(vi.getTimerCount()).toBe(0)
})

it('keeps the published language on a timeout and ignores the late response after retry', async () => {
  const { button, requests, published, close } = mount()
  await act(async () => requests[1](published('Current')))
  act(() => button.click())
  act(() => vi.advanceTimersByTime(3000))
  expect(button.textContent).toBe('Current')
  expect(button.getAttribute('aria-busy')).toBe('false')
  act(() => button.click())
  await act(async () => requests[3](published('Nuevo', 'es')))
  await act(async () => requests[2](published('Tarde', 'es')))
  expect(button.textContent).toBe('Nuevo')
  expect(localStorage.getItem('obsidian-cube:locale')).toBe('es')
  close()
})

it.each(['503', 'malformed', 'wrong language', 'offline'])('retains the published document and permits retry on %s', async (cause) => {
  const { button, requests, published, close } = mount()
  await act(async () => requests[1](published('Current')))
  if (cause === 'offline') vi.stubGlobal('fetch', async () => { throw new Error('offline') })
  await act(async () => button.click())
  if (cause !== 'offline') {
    const response = cause === '503' ? new Response(null, { status: 503 })
      : cause === 'malformed' ? new Response('{', { headers: { 'content-type': 'application/json' } }) : published('Wrong')
    await act(async () => requests[2](response))
  }
  expect(button.textContent).toBe('Current')
  expect(button.getAttribute('aria-busy')).toBe('false')
  expect(document.documentElement.lang).toBe('en')
  expect(localStorage.getItem('obsidian-cube:locale')).toBeNull()
  vi.stubGlobal('fetch', async () => published('Nuevo', 'es'))
  await act(async () => button.click())
  expect(button.textContent).toBe('Nuevo')
  close()
})
