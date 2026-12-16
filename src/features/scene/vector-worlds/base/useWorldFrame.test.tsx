import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useWorldFrame } from './useWorldFrame'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const pointer = { x: -0.3, y: 0.5 }
const size = { width: 1440, height: 900 }
const centre = { x: 0, y: 0 }
const draw = vi.fn()
type State = { pointer: typeof pointer; size: typeof size; clock: { elapsedTime: number } }
const frame = vi.hoisted(() => vi.fn<(callback: (state: State, delta: number) => void) => void>())
vi.mock('@react-three/fiber', () => ({ useFrame: frame }))

function Probe({ stillTime }: { stillTime?: number }) {
  useWorldFrame(draw, stillTime)
  return null
}

function tick(elapsedTime: number, dimensions = size) {
  const [paint] = frame.mock.calls[frame.mock.calls.length - 1]
  paint({ clock: { elapsedTime }, pointer, size: dimensions }, 0.016)
}

describe('world motion in the cube and in art mode', () => {
  let root: ReturnType<typeof createRoot>
  let media: EventTarget & { matches: boolean }
  const mount = (stillTime?: number) => act(() => root.render(<Probe stillTime={stillTime} />))

  beforeEach(() => {
    draw.mockClear()
    frame.mockClear()
    root = createRoot(document.createElement('div'))
    media = Object.assign(new EventTarget(), { matches: true })
    vi.stubGlobal('matchMedia', vi.fn(() => media))
  })
  afterEach(() => {
    act(() => root.unmount())
    vi.unstubAllGlobals()
  })

  it('paints once at a visible pose without advancing time, simulation or parallax', () => {
    mount(18)
    expect(window.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
    tick(1)
    tick(2)
    tick(3)
    expect(draw.mock.calls).toEqual([[18, 0, centre, size]])
  })

  it('repaints a still after a resize or new props at the same time', () => {
    mount()
    tick(1)
    const portrait = { width: 390, height: 844 }
    tick(2, portrait)
    tick(3, portrait)
    mount()
    tick(4, portrait)
    expect(draw.mock.calls).toEqual([[0, 0, centre, size], [0, 0, centre, portrait], [0, 0, centre, portrait]])
  })

  it('responds to a live preference change in either direction and leaves the canvas clock alone', () => {
    media.matches = false
    mount()
    tick(1)
    tick(2)
    media.matches = true
    media.dispatchEvent(new Event('change'))
    tick(3)
    tick(4)
    media.matches = false
    media.dispatchEvent(new Event('change'))
    tick(5)
    expect(draw.mock.calls).toEqual([
      [1, 0.016, pointer, size],
      [2, 0.016, pointer, size],
      [0, 0, centre, size],
      [5, 0.016, pointer, size],
    ])
  })

  it('removes the preference listener when switching worlds', () => {
    const remove = vi.spyOn(media, 'removeEventListener')
    mount()
    act(() => root.render(null))
    expect(remove).toHaveBeenCalledWith('change', expect.any(Function))
  })
})
