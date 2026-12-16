import { useEffect, useEffectEvent, useRef } from 'react'
import type { RefObject } from 'react'

function tabStops(dialog: HTMLDialogElement) {
  return Array.from(dialog.querySelectorAll<HTMLElement>('button, a[href], [tabindex]')).filter(
    (node) =>
      node.tabIndex >= 0 &&
      !node.matches(':disabled') &&
      !node.closest('[hidden], [inert]') &&
      node.getClientRects().length > 0 &&
      getComputedStyle(node).visibility === 'visible',
  )
}

// The title is the initial boundary in either direction. A section heading,
// on the other hand, is a starting point *between* controls, not a tab stop.
// Let the browser move from it until the next Tab would leave the dialog.
function wrapTab(event: KeyboardEvent, dialog: HTMLDialogElement, title: HTMLElement | null) {
  const stops = tabStops(dialog)
  const active = document.activeElement
  if (active && active !== title && dialog.contains(active)) {
    const direction = event.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING
    if (stops.some((stop) => active.compareDocumentPosition(stop) & direction)) return
  }
  event.preventDefault()
  const target = event.shiftKey ? stops.at(-1) : stops[0]
  ;(target ?? title)?.focus()
}

export function useFocusTrap(onClose: () => void, restoreFocusRef: RefObject<HTMLElement | null>) {
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const titleRef = useRef<HTMLHeadingElement | null>(null)
  const close = useEffectEvent(onClose)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    // The caller owns the return target. Capture it for this mount without
    // consuming the ref during StrictMode's setup/cleanup/setup cycle.
    const trigger = restoreFocusRef.current
    const root = document.documentElement
    const previousOverflow = root.style.overflow
    dialog.showModal()
    root.style.overflow = 'hidden'
    titleRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
      } else if (event.key === 'Tab') {
        wrapTab(event, dialog!, titleRef.current)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      if (dialog.open) dialog.close()
      root.style.overflow = previousOverflow
      if (trigger?.isConnected) trigger.focus()
    }
  }, [restoreFocusRef])

  return { dialogRef, titleRef }
}
