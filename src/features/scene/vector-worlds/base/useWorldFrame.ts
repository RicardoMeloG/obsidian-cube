import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Size } from '@react-three/fiber'

type Pointer = { x: number; y: number }
type Draw = (seconds: number, delta: number, pointer: Pointer, size: Size) => void
const CENTRE = { x: 0, y: 0 }

// All six worlds share this clock, both behind the cube and in art mode.
// A paused frame loop would also stop the cube and leave empty geometry
// on mount. Paint the world once instead, with no parallax or simulation step.
// A new size or a React commit (e.g. a new colour or geometry) needs a repaint.
export function useWorldFrame(draw: Draw, stillTime = 0) {
  const reduced = useRef(false)
  const painted = useRef<Size | null>(null)
  useLayoutEffect(() => {
    painted.current = null
  })
  useLayoutEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!media) return
    const sync = () => {
      reduced.current = media.matches
      painted.current = null
    }
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useFrame(({ clock, pointer, size }, delta) => {
    if (!reduced.current) {
      draw(clock.elapsedTime, delta, pointer, size)
      return
    }
    if (painted.current === size) return
    draw(stillTime, 0, CENTRE, size)
    painted.current = size
  })
}
