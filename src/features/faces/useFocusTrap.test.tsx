import { act, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFocusTrap } from './useFocusTrap'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const close = vi.fn()
const opener = document.createElement('button')
const restore = { current: opener }
let host: HTMLDivElement
let root: ReturnType<typeof createRoot>

function Panel() {
  const { dialogRef, titleRef } = useFocusTrap(close, restore)
  return (
    <dialog ref={dialogRef}>
      <h3 id="before" tabIndex={-1}>First heading</h3>
      <button disabled>Disabled</button>
      <button id="close">Close</button>
      <h2 ref={titleRef} tabIndex={-1}>Title</h2>
      <a href="#after">Index</a>
      <h3 id="middle" tabIndex={-1}>Section</h3>
      <button id="table">Table</button>
      <h3 id="after" tabIndex={-1}>Last heading</h3>
      <div hidden><button>Hidden</button></div>
      <div inert><a href="#before">Inert</a></div>
      <button tabIndex={-1}>Out of sequence</button>
      <button style={{ visibility: 'hidden' }}>Invisible</button>
      <button data-collapsed>Collapsed</button>
    </dialog>
  )
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false }
  // jsdom does not do layout. Only the collapsed element lacks a box.
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(function (this: HTMLElement) {
    return { length: this.hasAttribute('data-collapsed') ? 0 : 1 } as DOMRectList
  })
  host = document.createElement('div')
  document.body.append(opener, host)
  document.documentElement.style.overflow = 'auto'
  root = createRoot(host)
  act(() => root.render(<StrictMode><Panel /></StrictMode>))
})

afterEach(() => {
  act(() => root.unmount())
  document.documentElement.style.overflow = ''
  host.remove()
  opener.remove()
  vi.restoreAllMocks()
})

function press(key: string, shiftKey = false) {
  const event = new KeyboardEvent('keydown', { key, shiftKey, cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

const element = (selector: string) => host.querySelector<HTMLElement>(selector)!

describe('the detail dialog focus cycle', () => {
  it('survives StrictMode and releases the scroll lock and focus on dismissal', () => {
    expect(document.activeElement).toBe(element('h2'))
    expect(document.documentElement.style.overflow).toBe('hidden')
    expect(press('Escape')).toBe(true)
    expect(close).toHaveBeenCalledOnce()
    act(() => root.render(null))
    expect(document.activeElement).toBe(opener)
    expect(document.documentElement.style.overflow).toBe('auto')
    expect(press('Escape')).toBe(false)
  })

  it('wraps at the title and real controls, skipping disabled, hidden, inert and collapsed controls', () => {
    expect(press('Tab')).toBe(true)
    expect(document.activeElement).toBe(element('#close'))
    expect(press('Tab', true)).toBe(true)
    expect(document.activeElement).toBe(element('#table'))
    expect(press('Tab')).toBe(true)
    expect(document.activeElement).toBe(element('#close'))
    element('h2').focus()
    expect(press('Tab', true)).toBe(true)
    expect(document.activeElement).toBe(element('#table'))
  })

  it('wraps from a focused heading only if the next Tab would leave the dialog', () => {
    element('#middle').focus()
    expect(press('Tab')).toBe(false)
    expect(press('Tab', true)).toBe(false)
    element('#after').focus()
    expect(press('Tab', true)).toBe(false)
    expect(press('Tab')).toBe(true)
    expect(document.activeElement).toBe(element('#close'))
    element('#before').focus()
    expect(press('Tab', true)).toBe(true)
    expect(document.activeElement).toBe(element('#table'))
  })

  it('discovers newly collapsed controls on every Tab and falls back to the title', () => {
    element('#table').hidden = true
    element('a').focus()
    expect(press('Tab')).toBe(true)
    expect(document.activeElement).toBe(element('#close'))
    element('a').hidden = true
    element('#close').hidden = true
    expect(press('Tab')).toBe(true)
    expect(document.activeElement).toBe(element('h2'))
  })
})
