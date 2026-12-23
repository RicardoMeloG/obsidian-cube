import { useEffect, useRef, useState } from 'react'
import { useExperienceStore } from '@/features/experience/experienceStore'

type GalleryModule = typeof import('./ArtWorlds')

export function ArtGallery(props: React.ComponentProps<GalleryModule['ArtWorlds']>) {
  const artMode = props.active
  const store = useExperienceStore()
  const back = useRef<HTMLButtonElement>(null)
  // Keep the gallery mounted after its first use so its exit veil can finish.
  const [gallery, setGallery] = useState<{ Layer: GalleryModule['ArtWorlds']; trigger: HTMLElement | null } | null>(null)
  useEffect(() => {
    if (!artMode || gallery) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    let cancelled = false
    function cancel() {
      if (cancelled) return
      cancelled = true
      store.dispatch({ type: 'artModeEnded' })
      requestAnimationFrame(() => trigger?.focus({ preventScroll: true }))
    }
    const button = back.current
    if (!button) return
    button.onclick = cancel
    button.focus()
    const timeout = window.setTimeout(cancel, 8000)
    void import('./ArtWorlds').then((module) => {
      if (!cancelled) setGallery({ Layer: module.ArtWorlds, trigger })
    }, cancel)
    return () => {
      cancelled = true
      window.clearTimeout(timeout)
      button.onclick = null
    }
  }, [artMode, gallery, store])

  if (gallery) return <gallery.Layer {...props} initialFocus={gallery.trigger} />
  return artMode && (
    <button aria-busy="true" ref={back} className="stage-explore focus-ring fixed inset-0 z-50 m-auto w-fit" onKeyDown={(event) => {
      if (event.key === 'Escape') event.currentTarget.click()
    }}>
      {props.copy.artBack}
    </button>
  )
}
