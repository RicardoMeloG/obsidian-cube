import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getDefaultSiteContent } from '@/kernel/siteContent'
import { getDefaultVisualContent, resolveSections } from '@/kernel/visualContent'
import type { ResolvedFace } from '@/kernel/visualContent'
import { interfaceCopy } from '@/features/content/copy'
import { emailChannelHref, mailtoAddress } from './contactEmail'
import { StageComposition } from './StageComposition'
import { StageTop } from './StageTop'
import { StageView } from './StageView'
import { CopyAddress } from './templates/CopyAddress'

// The fast contact (2026-12-04): «Correo» writes straight away when CONTACT has
// an e-mail channel, and the e-mail row offers to copy the address.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type Kind = 'email' | 'github' | 'linkedin' | 'web'
const sections = (locale: 'es' | 'en' = 'es') => resolveSections(getDefaultSiteContent(locale).sections, getDefaultVisualContent())
const contactOf = (list: ResolvedFace[]) => list.find((section) => section.id === 'contact') as ResolvedFace

function withChannels(list: ResolvedFace[], channels: { kind: Kind; href: string }[]): ResolvedFace[] {
  return list.map((section) =>
    section.id === 'contact' && section.composition.template === 'channels'
      ? { ...section, composition: { ...section.composition, channels: channels.map((channel) => ({ ...channel, label: channel.kind, text: channel.kind })) } }
      : section,
  )
}

describe('emailChannelHref', () => {
  it('takes the first e-mail channel of CONTACT with an allowed mailto, in any case', () => {
    expect(emailChannelHref(sections())).toBe('mailto:owner@example.com')
    const list = withChannels(sections(), [
      { kind: 'github', href: 'https://github.com/x' },
      { kind: 'email', href: 'javascript:alert(1)' },
      { kind: 'email', href: 'MAILTO:second@example.org' },
      { kind: 'email', href: 'mailto:third@example.org' },
    ])
    expect(emailChannelHref(list)).toBe('MAILTO:second@example.org')
  })

  it('gives nothing without an e-mail channel, when its link is not a mailto, or for a mailto on another kind', () => {
    expect(emailChannelHref(withChannels(sections(), [{ kind: 'github', href: 'https://github.com/x' }]))).toBeUndefined()
    expect(emailChannelHref(withChannels(sections(), [{ kind: 'email', href: 'https://example.com/contact' }]))).toBeUndefined()
    expect(emailChannelHref(withChannels(sections(), [{ kind: 'web', href: 'mailto:owner@example.com' }]))).toBeUndefined()
    expect(emailChannelHref([])).toBeUndefined()
  })
})

describe('mailtoAddress', () => {
  it('keeps the one bare address', () => {
    expect(mailtoAddress('mailto:owner@example.com')).toBe('owner@example.com')
    expect(mailtoAddress('MAILTO:owner@example.com?subject=Hola')).toBe('owner@example.com')
    expect(mailtoAddress('mailto:a@b#f')).toBe('a@b')
    expect(mailtoAddress('mailto:o%2Bwner@example.com')).toBe('o+wner@example.com')
  })

  it('gives nothing when there is not exactly one plain address', () => {
    expect(mailtoAddress('mailto:subject?x@y')).toBeUndefined()
    expect(mailtoAddress('mailto:a@b,c@d')).toBeUndefined()
    expect(mailtoAddress('mailto:a%0A@b')).toBeUndefined()
    expect(mailtoAddress('mailto:bad%E0@example.com')).toBeUndefined()
    expect(mailtoAddress('mailto:')).toBeUndefined()
  })
})

describe('the top bar\'s «Correo»', () => {
  const props = {
    identity: getDefaultSiteContent('es').identity,
    copy: interfaceCopy('es'),
    locale: 'es' as const,
    localeOptions: [{ value: 'es' as const, label: 'ES' }],
    onLocaleChange: () => {},
    explore: false,
    onExplore: () => {},
    onContemplate: () => {},
    onContact: () => {},
  }

  it('disables contemplation when the active face has no enabled world', () => {
    const html = renderToStaticMarkup(<StageTop {...props} onContemplate={undefined} />)
    expect(html).toMatch(/<button class="stage-explore focus-ring" type="button" disabled/)
  })

  it('is a mailto link, in the same tab, when CONTACT has an e-mail channel', () => {
    const html = renderToStaticMarkup(<StageTop {...props} contactHref="mailto:owner@example.com" />)
    expect(html).toMatch(/<a class="stage-link focus-ring" href="mailto:owner@example.com">/)
    expect(html).not.toMatch(/href="mailto:[^"]*"[^>]*target=/)
  })

  it('keeps going to the CONTACT face without one, and still calls onContact', () => {
    const onContact = vi.fn()
    const host = document.createElement('div')
    const root = createRoot(host)
    act(() => root.render(<StageTop {...props} onContact={onContact} />))
    const button = host.querySelector('.stage-actions button.stage-link') as HTMLButtonElement
    expect(host.innerHTML).not.toContain('mailto:')
    act(() => button.click())
    expect(onContact).toHaveBeenCalledTimes(1)
    act(() => root.unmount())
  })

  it('is wired by the stage from CONTACT\'s channels', () => {
    const base = {
      identity: getDefaultSiteContent('en').identity,
      copy: interfaceCopy('en'),
      locale: 'en' as const,
      localeOptions: [{ value: 'en' as const, label: 'EN' }],
      onLocaleChange: () => {},
      activeFace: 'agentic' as const,
      transition: 'idle' as const,
      explore: false,
      onRequestFace: () => {},
      onExplore: () => {},
      onContemplate: () => {},
      onOpenDetail: () => {},
    }
    const list = sections('en')
    const withEmail = renderToStaticMarkup(<StageView {...base} sections={list} displayedSection={list[0]} />)
    expect(withEmail).toMatch(/<a class="stage-link focus-ring" href="mailto:owner@example.com">.*Email/)
    const without = withChannels(list, [{ kind: 'github', href: 'https://github.com/x' }])
    expect(renderToStaticMarkup(<StageView {...base} sections={without} displayedSection={without[0]} />)).not.toContain('mailto:')
  })
})

describe('the e-mail row', () => {
  it('offers to copy beside the link, never inside it, and opens no new tab', () => {
    const html = renderToStaticMarkup(<StageComposition face={contactOf(sections())} counter="06 / 06" onOpenDetail={() => {}} copy={interfaceCopy('es')} />)
    expect(html).toContain('class="ch-channel--copy"')
    expect(html).toMatch(/<a class="focus-ring" href="mailto:owner@example.com" rel="noreferrer">/)
    expect(html).toMatch(/<\/a><button class="ch-copy focus-ring" type="button" aria-label="Copiar la dirección de correo"/)
    expect(html).toMatch(/<\/button><span class="sr-only" role="status"><\/span>/)
    expect(html.match(/class="ch-copy /g)).toHaveLength(1)
  })

  it('speaks English in the English stage', () => {
    const html = renderToStaticMarkup(<StageComposition face={contactOf(sections('en'))} counter="06 / 06" onOpenDetail={() => {}} copy={interfaceCopy('en')} />)
    expect(html).toContain('aria-label="Copy the email address"')
    expect(html).toContain('>Copy<')
  })

  it('has no button for a second e-mail channel that is not one plain address, nor without interface strings', () => {
    const list = withChannels(sections(), [
      { kind: 'email', href: 'mailto:owner@example.com' },
      { kind: 'email', href: 'mailto:a@b,c@d' },
    ])
    const html = renderToStaticMarkup(<StageComposition face={contactOf(list)} counter="06 / 06" onOpenDetail={() => {}} copy={interfaceCopy('es')} />)
    expect(html.match(/class="ch-copy /g)).toHaveLength(1)
    expect(renderToStaticMarkup(<StageComposition face={contactOf(sections('en'))} counter="06 / 06" onOpenDetail={() => {}} />)).not.toContain('ch-copy')
  })
})

describe('CopyAddress', () => {
  let root: Root | null = null
  let host: HTMLElement | null = null
  const labels = { copy: 'Copiar', copyLabel: 'Copiar la dirección de correo', copied: 'Copiado', failed: 'No se pudo copiar' }
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const status = () => host?.querySelector('[role="status"]')?.textContent
  const shown = () => host?.querySelector('.ch-copy__text [data-on]')?.textContent

  function mount() {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    act(() => root?.render(<CopyAddress address="owner@example.com" labels={labels} />))
    return host.querySelector('button') as HTMLButtonElement
  }

  afterEach(() => {
    act(() => root?.unmount())
    host?.remove()
    root = null
    host = null
    if (original) Object.defineProperty(navigator, 'clipboard', original)
    else delete (navigator as { clipboard?: unknown }).clipboard
    vi.useRealTimers()
  })

  it('copies the address, says so once outside the button, keeps its name, then goes back', async () => {
    vi.useFakeTimers()
    const writeText = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const button = mount()
    expect(status()).toBe('')
    await act(async () => button.click())
    expect(writeText).toHaveBeenCalledWith('owner@example.com')
    expect(status()).toBe('Copiado')
    expect(shown()).toBe('Copiado')
    expect(button.getAttribute('aria-label')).toBe('Copiar la dirección de correo')
    expect(button.querySelector('[role="status"], [aria-live]')).toBeNull()
    act(() => vi.advanceTimersByTime(2000))
    expect(status()).toBe('')
    expect(shown()).toBe('Copiar')
  })

  it('indicates a pending write and ignores repeats until it completes', async () => {
    let resolve!: () => void
    const writeText = vi.fn(() => new Promise<void>(done => { resolve = done }))
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const button = mount()
    act(() => button.click())
    expect(button.getAttribute('aria-busy')).toBe('true')
    expect(shown()).toBe('Copiar')
    act(() => button.click())
    expect(writeText).toHaveBeenCalledTimes(1)
    await act(async () => resolve())
    expect(button.getAttribute('aria-busy')).toBe('false')
    expect(shown()).toBe('Copiado')
  })

  it('copies again on a second click and keeps one message', async () => {
    vi.useFakeTimers()
    const writeText = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const button = mount()
    await act(async () => button.click())
    act(() => vi.advanceTimersByTime(1500))
    await act(async () => button.click())
    expect(writeText).toHaveBeenCalledTimes(2)
    expect(status()).toBe('Copiado')
    expect(host?.querySelectorAll('[role="status"]')).toHaveLength(1)
  })

  it('leaves no timer behind when it unmounts during the 2 s', async () => {
    vi.useFakeTimers()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() }, configurable: true })
    const button = mount()
    await act(async () => button.click())
    act(() => root?.unmount())
    root = null
    expect(vi.getTimerCount()).toBe(0)
  })

  it('says it could not copy when the clipboard is missing or refuses', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    let button = mount()
    await act(async () => button.click())
    expect(status()).toBe('No se pudo copiar')
    act(() => root?.unmount())
    host?.remove()

    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) }, configurable: true })
    button = mount()
    await act(async () => button.click())
    expect(status()).toBe('No se pudo copiar')
  })
})
