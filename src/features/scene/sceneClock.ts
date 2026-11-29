import type { Clock } from 'three'

// dt-53. The scene's timelines read the canvas clock as "seconds since the
// scene started": the intro fall, the invitation turns, the worlds' motion.
// React Three Fiber (9.6) sets that clock back to zero every time the frame
// loop changes (`setFrameloop`: always, demand at rest, never while the art
// mode pauses it). Since the rest at 30 frames a second (idleCadence, dt-12)
// that happens a few seconds after every visit settles, so on a first visit
// the cube read a time before its landing and fell again, even with a section
// open. This keeps the clock's elapsed time from going back: a reset is
// ignored and the count goes on from where it was. Time the loop is stopped
// still does not count, because `start()` moves the reference to now.

/** Makes `clock.elapsedTime` monotonic: any write that would lower it is
 *  ignored. Patches the instance in place (no new Clock, which three r183
 *  deprecates with a console warning) and returns it. */
export function keepClockMonotonic(clock: Clock): Clock {
  let elapsed = clock.elapsedTime
  Object.defineProperty(clock, 'elapsedTime', {
    configurable: true,
    enumerable: true,
    get: () => elapsed,
    set: (value: number) => {
      elapsed = Math.max(elapsed, value)
    },
  })
  return clock
}
