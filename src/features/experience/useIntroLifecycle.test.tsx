import { act, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createExperienceStore, ExperienceProvider, initialExperience } from './experienceStore'
import { INTRO_SEEN_KEY, planIntro } from './introPlan'
import type { IntroPlan } from './introPlan'
import { useIntroLifecycle } from './useIntroLifecycle'

function Intro({ plan }: { plan: IntroPlan }) {
  useIntroLifecycle(plan)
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
  sessionStorage.removeItem(INTRO_SEEN_KEY)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function mount(plan = planIntro('', sessionStorage, false), webgl = true) {
  const store = createExperienceStore(initialExperience({ face: 'agentic', introPlays: plan.play && webgl, hintVisible: false }))
  vi.spyOn(store, 'dispatch')
  act(() => root.render(<StrictMode><ExperienceProvider value={store}><Intro plan={plan} /></ExperienceProvider></StrictMode>))
  return store
}

function advance(ms: number) {
  act(() => { vi.advanceTimersByTime(ms) })
}

it('skips a stalled intro exactly once at four seconds and ignores a late landing', () => {
  const store = mount()
  expect(sessionStorage.getItem(INTRO_SEEN_KEY)).toBe('1')
  advance(3999)
  expect(store.getState().intro).toBe('pending')
  advance(1)
  expect(store.dispatch).toHaveBeenCalledExactlyOnceWith({ type: 'introSkipped' })
  const skipped = store.getState()
  expect(skipped).toMatchObject({ intro: 'done', introSkipped: true })
  act(() => store.dispatch({ type: 'introLanded' }))
  expect(store.getState()).toBe(skipped)
  expect(vi.getTimerCount()).toBe(0)
})

it('cancels the safety timer on landing and settles two seconds after the first landing', () => {
  const store = mount()
  advance(3500)
  act(() => store.dispatch({ type: 'introLanded' }))
  advance(500)
  act(() => store.dispatch({ type: 'introLanded' }))
  advance(1499)
  expect(store.getState().intro).toBe('reveal')
  advance(1)
  expect(store.getState()).toMatchObject({ intro: 'done', introSkipped: false })
  expect(store.dispatch).not.toHaveBeenCalledWith({ type: 'introSkipped' })
  expect(vi.getTimerCount()).toBe(0)
})

it('captures a press even when the cube stops propagation, then releases the skip listeners', () => {
  const store = mount()
  document.body.addEventListener('pointerdown', (event) => event.stopPropagation(), { once: true })
  act(() => { document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })) })
  expect(store.getState()).toMatchObject({ intro: 'done', introSkipped: true })
  act(() => { window.dispatchEvent(new Event('pointerdown')) })
  advance(5000)
  expect(store.dispatch).toHaveBeenCalledExactlyOnceWith({ type: 'introSkipped' })
})

it.each(['keydown', 'wheel'])('cancels the staged reveal on %s', (type) => {
  const store = mount()
  act(() => store.dispatch({ type: 'introLanded' }))
  act(() => { window.dispatchEvent(new Event(type)) })
  expect(store.getState()).toMatchObject({ intro: 'done', introSkipped: true })
  // Flush React's scheduled work as well as both intro deadlines. A stale
  // settle or safety callback would dispatch even if the reducer ignored it.
  advance(5000)
  expect(store.dispatch).not.toHaveBeenCalledWith({ type: 'introSettled' })
  expect(store.dispatch).toHaveBeenCalledTimes(2)
  expect(vi.getTimerCount()).toBe(0)
})

it.each([
  ['disabled intro', planIntro('?intro=0', null, false), true],
  ['returning visitor', planIntro('', { getItem: (key) => key === INTRO_SEEN_KEY ? '1' : null }, false), true],
  ['reduced motion', planIntro('?intro=1', null, true), true],
  ['missing WebGL', planIntro('', null, false), false],
] as const)('keeps the interface ready without timers or skip handlers for %s', (_, plan, webgl) => {
  const store = mount(plan, webgl)
  expect(vi.getTimerCount()).toBe(0)
  act(() => { window.dispatchEvent(new Event('pointerdown')) })
  expect(store.dispatch).not.toHaveBeenCalled()
  expect(store.getState()).toMatchObject({ intro: 'done', introSkipped: false })
})
