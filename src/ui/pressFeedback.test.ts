// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { pressFeedback } from './pressFeedback'

afterEach(() => { vi.unstubAllGlobals() })

it('acknowledges a click on a nested label without cancelling the link or moving reduced-motion controls', () => {
  const host = document.createElement('div')
  host.innerHTML = '<a href="mailto:demo@example.org"><span>Email</span></a>'
  const link = host.querySelector('a')!
  const animate = vi.fn()
  link.animate = animate
  const preference = { matches: false }
  vi.stubGlobal('matchMedia', () => preference)
  host.addEventListener('click', event => {
    if (event.target) pressFeedback({ target: event.target })
  }, true)
  const activate = () => {
    const click = new Event('click', { bubbles: true, cancelable: true })
    expect(link.firstElementChild!.dispatchEvent(click)).toBe(true)
  }
  activate()
  expect(animate).toHaveBeenCalledWith(expect.objectContaining({ scale: [1, 0.97, 1] }), expect.anything())
  preference.matches = true
  activate()
  expect(animate).toHaveBeenLastCalledWith(expect.objectContaining({ filter: ['brightness(1.3)', 'none'], scale: [] }), expect.anything())
})

it('leaves disabled controls and non-interactive content alone', () => {
  const host = document.createElement('div')
  host.innerHTML = '<button disabled></button><button aria-disabled="true"></button><a></a><span></span>'
  for (const target of host.children) {
    target.animate = vi.fn()
    pressFeedback({ target })
    expect(target.animate).not.toHaveBeenCalled()
  }
})

it('moves the external action icon once and respects a change in motion preference', () => {
  const link = document.createElement('a')
  link.href = 'https://example.org'
  link.target = '_blank'
  link.innerHTML = '<span>Project</span><svg><path /></svg>'
  const icon = link.querySelector('svg')!
  icon.animate = vi.fn()
  const preference = { matches: false }
  vi.stubGlobal('matchMedia', () => preference)
  pressFeedback({ target: icon.firstElementChild! })
  expect(icon.animate).toHaveBeenCalledOnce()
  preference.matches = true
  pressFeedback({ target: link })
  expect(icon.animate).toHaveBeenCalledOnce()
})

it('pulses only the activated dock icon, including repeat and keyboard activations', () => {
  const dock = document.createElement('nav')
  dock.innerHTML = '<a href="/products"><span class="stage-dock__icon"><svg /></span></a>'.repeat(2)
  const [current, other] = dock.querySelectorAll('span')
  current.animate = vi.fn()
  other.animate = vi.fn()
  const preference = { matches: false }
  vi.stubGlobal('matchMedia', () => preference)
  pressFeedback({ target: current.firstElementChild! })
  pressFeedback({ target: current.parentElement! })
  expect(current.animate).toHaveBeenCalledTimes(2)
  expect(other.animate).not.toHaveBeenCalled()
  preference.matches = true
  pressFeedback({ target: current })
  expect(current.animate).toHaveBeenCalledTimes(2)
})
