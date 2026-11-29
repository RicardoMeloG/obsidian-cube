import { Clock } from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { keepClockMonotonic } from './sceneClock'

// dt-53: the cube fell again after the scene went to rest, because changing the
// frame loop set the canvas clock back to zero.

let now = 0
// What React Three Fiber 9.6 does in `setFrameloop` (store, events-*.esm.js).
function setFrameloop(clock: Clock, frameloop: 'always' | 'demand' | 'never') {
  clock.stop()
  clock.elapsedTime = 0
  if (frameloop !== 'never') {
    clock.start()
    clock.elapsedTime = 0
  }
}

describe('keepClockMonotonic', () => {
  beforeEach(() => {
    now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => vi.restoreAllMocks())

  it('reproduces the bug: a plain clock goes back to zero on a frame loop change', () => {
    const clock = new Clock()
    clock.getElapsedTime()
    now = 6000
    expect(clock.getElapsedTime()).toBeCloseTo(6)
    setFrameloop(clock, 'demand')
    expect(clock.getElapsedTime()).toBeCloseTo(0)
  })

  it('keeps counting across the changes to demand and back to always', () => {
    const clock = keepClockMonotonic(new Clock())
    clock.getElapsedTime()
    now = 6000
    expect(clock.getElapsedTime()).toBeCloseTo(6)
    setFrameloop(clock, 'demand')
    expect(clock.getElapsedTime()).toBeCloseTo(6)
    now = 7500
    expect(clock.getElapsedTime()).toBeCloseTo(7.5)
    setFrameloop(clock, 'always')
    now = 8000
    expect(clock.getElapsedTime()).toBeCloseTo(8)
  })

  it('does not count the time the loop was stopped', () => {
    const clock = keepClockMonotonic(new Clock())
    clock.getElapsedTime()
    now = 2000
    clock.getElapsedTime()
    setFrameloop(clock, 'never')
    now = 60000
    setFrameloop(clock, 'always')
    now = 61000
    expect(clock.getElapsedTime()).toBeCloseTo(3)
  })

  it('keeps the time a clock already had when it is patched', () => {
    const clock = new Clock()
    clock.getElapsedTime()
    now = 1500
    clock.getElapsedTime()
    keepClockMonotonic(clock)
    setFrameloop(clock, 'demand')
    expect(clock.elapsedTime).toBeCloseTo(1.5)
  })
})
