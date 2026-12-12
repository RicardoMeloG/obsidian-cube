import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LABEL_FONT, useLabelFontReady } from './labelFont'

// The cube's lettering waits for the site's sans (spec 023, §3.2): drawn with
// the fallback until the font is ready, then again; a font that never loads
// never blocks the cube.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let seen: boolean[] = []
function Probe() {
  seen.push(useLabelFontReady())
  return null
}

type Fonts = { check: (font: string) => boolean; load: (font: string) => Promise<unknown> }
const original = Object.getOwnPropertyDescriptor(document, 'fonts')
const setFonts = (fonts: Fonts | undefined) => Object.defineProperty(document, 'fonts', { value: fonts, configurable: true })

describe('useLabelFontReady', () => {
  let root: ReturnType<typeof createRoot>
  const mount = () => act(() => root.render(<Probe />))
  const last = () => seen[seen.length - 1]

  beforeEach(() => {
    seen = []
    root = createRoot(document.createElement('div'))
  })
  afterEach(() => {
    act(() => root.unmount())
    if (original) Object.defineProperty(document, 'fonts', original)
    else Reflect.deleteProperty(document, 'fonts')
  })

  it('is ready at once when the font has already loaded, without asking for it', () => {
    const load = vi.fn()
    setFonts({ check: (font) => font === LABEL_FONT, load })
    mount()
    expect(seen).toEqual([true])
    expect(load).not.toHaveBeenCalled()
  })

  it('draws with the fallback first, then becomes ready when the font arrives', async () => {
    let arrive = () => {}
    const load = vi.fn(() => new Promise<void>((resolve) => (arrive = resolve)))
    setFonts({ check: () => false, load })
    mount()
    expect(last()).toBe(false)
    expect(load).toHaveBeenCalledWith(LABEL_FONT)
    await act(async () => arrive())
    expect(last()).toBe(true)
  })

  it('keeps the fallback when the font fails to load', async () => {
    setFonts({ check: () => false, load: () => Promise.reject(new Error('no file')) })
    mount()
    await act(async () => {})
    expect(last()).toBe(false)
  })

  it('does not wait where there is no font loading API', () => {
    setFonts(undefined)
    mount()
    expect(seen).toEqual([true])
  })

  it('does not update after the cube has left', async () => {
    let arrive = () => {}
    setFonts({ check: () => false, load: () => new Promise<void>((resolve) => (arrive = resolve)) })
    mount()
    act(() => root.unmount())
    const before = seen.length
    await act(async () => arrive())
    expect(seen.length).toBe(before)
    root = createRoot(document.createElement('div'))
  })
})
