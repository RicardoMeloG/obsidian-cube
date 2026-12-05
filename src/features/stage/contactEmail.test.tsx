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
import { CopyAddress } from './templates/CopyAddress'

// The fast contact (2026-12-04): «Correo» writes straight away when CONTACT has
// an e-mail channel, and the e-mail row offers to copy the address.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const sections = (locale: 'es' | 'en' = 'es') => resolveSections(getDefaultSiteContent(locale).sections, getDefaultVisualContent())
const contactOf = (list: ResolvedFace[]) => list.find((section) => section.id === 'contact') as ResolvedFace

function withChannels(list: ResolvedFace[], channels: { kind: 'email' | 'github' | 'linkedin' | 'web'; href: string }[]): ResolvedFace[] {
  return list.map((section) =>
    section.id === 'contact' && section.composition.template === 'channels'
      ? { ...section, composition: { ...section.composition, channels: channels.map((channel) => ({ ...channel, label: channel.kind, text: channel.kind })) } }
      : section,
  )
}

describe('emailChannelHref', () => {
  it('takes the first e-mail channel of CONTACT with an allowed mailto', () => {
    expect(emailChannelHref(sections())).toBe('mailto:owner@example.com')
    const list = withChannels(sections(), [
      { kind: 'github', href: 'https://github.com/x' },
      { kind: 'email', href: 'javascript:alert(1)' },
      { kind: 'email', href: 'mailto:second@example.org' },
    ])
    expect(emailChannelHref(list)).toBe('mailto:second@example.org')
  })

  it('gives nothing without an e-mail channel, or when its link is not a mailto', () => {
    expect(emailChannelHref(withChannels(sections(), [{ kind: 'github', href: 'https://github.com/x' }]))).toBeUndefined()
    expect(emailChannelHref(withChannels(sections(), [{ kind: 'email', href: 'https://example.com/contact' }]))).toBeUndefined()
    expect(emailChannelHref([])).toBeUndefined()
  })
})

describe('mailtoAddress', () => {
  it('keeps the bare address', () => {
    expect(mailtoAddress('mailto:owner@example.com')).toBe('owner@example.com')
    expect(mailtoAddress('MAILTO:owner@example.com?subject=Hola')).toBe('owner@example.com')
    expect(mailtoAddress('mailto:o%2Bwner@example.com')).toBe('o+wner@example.com')
    expect(mailtoAddress('mailto:bad%E0@example.com')).toBe('bad%E0@example.com')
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

  it('is a mailto link when CONTACT has an e-mail channel', () => {
    const html = renderToStaticMarkup(<StageTop {...props} contactHref="mailto:owner@example.com" />)
    expect(html).toMatch(/<a class="stage-link focus-ring" href="mailto:owner@example.com">/)
    // A mailto opens the visitor's mail app: no new tab.
    expect(html).not.toMatch(/href="mailto:[^"]*"[^>]*target=/)
  })

  it('keeps going to the CONTACT face without one', () => {
    const html = renderToStaticMarkup(<StageTop {...props} />)
    expect(html).toMatch(/<button class="stage-link focus-ring" type="button">/)
    expect(html).not.toContain('mailto:')
  })
})

describe('the e-mail row', () => {
  it('offers to copy beside the link, never inside it, and opens no new tab', () => {
    const html = renderToStaticMarkup(<StageComposition face={contactOf(sections())} counter="06 / 06" onOpenDetail={() => {}} copy={interfaceCopy('es')} />)
    expect(html).toContain('class="ch-channel--copy"')
    expect(html).toMatch(/<a class="focus-ring" href="mailto:owner@example.com" rel="noreferrer">/)
    expect(html).toMatch(/<\/a><button class="ch-copy focus-ring" type="button" aria-label="Copiar la dirección de correo">/)
    // Only the e-mail row has the button.
    expect(html.match(/ch-copy/g)).toHaveLength(1)
  })

  it('renders without the button when no interface strings are given', () => {
    const html = renderToStaticMarkup(<StageComposition face={contactOf(sections('en'))} counter="06 / 06" onOpenDetail={() => {}} />)
    expect(html).not.toContain('ch-copy')
  })
})

describe('CopyAddress', () => {
  let root: Root | null = null
  let host: HTMLElement | null = null
  const labels = { copy: 'Copiar', copyLabel: 'Copiar la dirección de correo', copied: 'Copiado', failed: 'No se pudo copiar' }
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')

  function mount() {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    act(() => root?.render(<CopyAddress href="mailto:owner@example.com?subject=Hola" labels={labels} />))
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

  it('copies the bare address and says so, then goes back', async () => {
    vi.useFakeTimers()
    const writeText = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const button = mount()
    expect(button.getAttribute('aria-label')).toBe('Copiar la dirección de correo')
    await act(async () => button.click())
    expect(writeText).toHaveBeenCalledWith('owner@example.com')
    expect(button.textContent).toBe('Copiado')
    expect(button.querySelector('[aria-live="polite"]')?.textContent).toBe('Copiado')
    act(() => vi.advanceTimersByTime(2000))
    expect(button.textContent).toBe('Copiar')
  })

  it('says it could not copy when the clipboard is missing or refuses', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    let button = mount()
    await act(async () => button.click())
    expect(button.textContent).toBe('No se pudo copiar')
    act(() => root?.unmount())
    host?.remove()

    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) }, configurable: true })
    button = mount()
    await act(async () => button.click())
    expect(button.textContent).toBe('No se pudo copiar')
  })
})
