import { useLayoutEffect } from 'react'
import { useExperience, useExperienceStore } from './experienceStore'

// stage.css fades out while the cube turns. The last of up to three
// incoming panels finishes after 390 ms plus two 50 ms stagger intervals.
const ENTER_MS = 490

export function useFaceTransition(reducedMotion: boolean) {
  const store = useExperienceStore()
  const activeFace = useExperience((state) => state.activeFace)

  useLayoutEffect(() => {
    const { transition, layout } = store.getState()
    if (transition !== 'exiting') return
    const show = () => store.dispatch({ type: 'panelsSwapped' })
    const finish = () => store.dispatch({ type: 'transitionFinished' })
    if (reducedMotion) {
      show()
      finish()
      return
    }
    const exit = layout === 'stage' ? 400 : 200
    const swap = window.setTimeout(show, exit)
    const settle = window.setTimeout(finish, exit + ENTER_MS)
    // A new face before the end restarts the transition towards it.
    return () => {
      window.clearTimeout(swap)
      window.clearTimeout(settle)
    }
  }, [activeFace, store, reducedMotion])
}
