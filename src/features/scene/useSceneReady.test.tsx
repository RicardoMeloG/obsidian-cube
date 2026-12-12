import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { READY_MARK, useSceneReady } from './useSceneReady'

// The scene canvas draws once its shaders compile, or after the fallback; the
// performance gate reads which one from this mark (spec 019, section 5.1).
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const renders: { ready: boolean; onCompiled: () => void }[] = []
function Probe() {
  const [ready, onCompiled] = useSceneReady(3000)
  renders.push({ ready, onCompiled })
  return null
}
const state = () => renders[renders.length - 1]

describe('useSceneReady', () => {
  let root: ReturnType<typeof createRoot>
  let mark: ReturnType<typeof vi.spyOn>
  const readyMarks = () => mark.mock.calls.filter(([name]) => name === READY_MARK).map(([, options]) => (options as { detail: string }).detail)

  beforeEach(() => {
    vi.useFakeTimers()
    mark = vi.spyOn(performance, 'mark')
    root = createRoot(document.createElement('div'))
    act(() => root.render(<Probe />))
  })
  afterEach(() => {
    act(() => root.unmount())
    mark.mockRestore()
    vi.useRealTimers()
  })

  it('draws once the shaders compile, marks it, and ignores the fallback after', () => {
    expect(state().ready).toBe(false)
    act(() => state().onCompiled())
    expect(state().ready).toBe(true)
    expect(readyMarks()).toEqual(['compiled'])
    act(() => vi.advanceTimersByTime(3000))
    act(() => state().onCompiled())
    expect(readyMarks()).toEqual(['compiled'])
  })

  it('draws after the fallback when the compile never reports, and marks the timeout', () => {
    act(() => vi.advanceTimersByTime(2999))
    expect(state().ready).toBe(false)
    expect(readyMarks()).toEqual([])
    act(() => vi.advanceTimersByTime(1))
    expect(state().ready).toBe(true)
    expect(readyMarks()).toEqual(['timeout'])
    act(() => state().onCompiled())
    expect(readyMarks()).toEqual(['timeout'])
  })
})
