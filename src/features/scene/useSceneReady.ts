import { useCallback, useEffect, useRef, useState } from 'react'

/** The User Timing mark of the scene's first permission to draw (spec 019,
 *  section 5.1): its `detail` says whether the shaders compiled or the
 *  fallback fired. The performance gate fails its first 3D frame on a
 *  `timeout`, which would mean the scene compiled on its first frames. */
export const READY_MARK = 'scene-ready'
export type ReadyCause = 'compiled' | 'timeout'

/** Whether the scene canvas may draw: once the scene reports its shaders
 *  compiled, or after `timeoutMs` if that never comes (a stalled compile, a
 *  lost context). The first of the two marks its cause, once. */
export function useSceneReady(timeoutMs: number): [ready: boolean, onCompiled: () => void] {
  const [ready, setReady] = useState(false)
  const settledRef = useRef(false)
  const settle = useCallback((cause: ReadyCause) => {
    if (settledRef.current) return
    settledRef.current = true
    try {
      performance.mark(READY_MARK, { detail: cause })
    } catch {
      // No User Timing: the canvas still draws.
    }
    setReady(true)
  }, [])
  useEffect(() => {
    const timeout = window.setTimeout(() => settle('timeout'), timeoutMs)
    return () => window.clearTimeout(timeout)
  }, [settle, timeoutMs])
  const onCompiled = useCallback(() => settle('compiled'), [settle])
  return [ready, onCompiled]
}
