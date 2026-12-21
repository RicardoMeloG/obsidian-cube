import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createExperienceStore, ExperienceProvider, initialExperience } from './experienceStore'
import type { ExperienceLayout } from './experienceStore'
import { useFaceTransition } from './useFaceTransition'

function Panels({ reduced }: { reduced: boolean }) {
  useFaceTransition(reduced)
  return null
}

let root: ReturnType<typeof createRoot>
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  root = createRoot(document.createElement('div'))
})
afterEach(() => {
  act(() => root.unmount())
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function mount(layout: ExperienceLayout, reduced = false) {
  const state = initialExperience({ face: 'agentic', introPlays: false, hintVisible: false, layout })
  const store = createExperienceStore(state)
  act(() => root.render(<ExperienceProvider value={store}><Panels reduced={reduced} /></ExperienceProvider>))
  return store
}

it.each(['stage', 'hero'] as const)('only reveals the last face after rapid changes on %s', (layout) => {
  const store = mount(layout)
  const exit = layout === 'stage' ? 400 : 200
  act(() => store.dispatch({ type: 'faceEntered', face: 'systems' }))
  act(() => { vi.advanceTimersByTime(exit - 20) })
  act(() => store.dispatch({ type: 'faceEntered', face: 'contact' }))
  act(() => { vi.advanceTimersByTime(20) })
  expect(store.getState()).toMatchObject({ displayedFace: 'agentic', transition: 'exiting' })
  act(() => { vi.advanceTimersByTime(exit - 20) })
  expect(store.getState()).toMatchObject({ displayedFace: 'contact', transition: 'entering' })
  act(() => { vi.runAllTimers() })
  expect(store.getState()).toMatchObject({ displayedFace: 'contact', transition: 'idle' })
})

it('shows the new face before paint when motion is reduced', () => {
  const store = mount('stage', true)
  act(() => store.dispatch({ type: 'faceEntered', face: 'systems' }))
  expect(store.getState()).toMatchObject({ displayedFace: 'systems', transition: 'idle' })
  expect(vi.getTimerCount()).toBe(0)
})
