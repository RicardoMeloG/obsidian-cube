import { useLayoutEffect, useRef, useState } from 'react'

type Props = {
  entries: { id: string; heading: string }[]
  label: string
}

export function DialogIndex({ entries, label }: Props) {
  const index = useRef<HTMLElement>(null)
  const [current, setCurrent] = useState(0)

  useLayoutEffect(() => {
    const nav = index.current
    const panel = nav?.closest<HTMLElement>('.detail-dialog > div')
    if (!nav || !panel) return

    const headings = entries.map(({ id }) => document.getElementById(id))
    function trackSection() {
      if (!nav || !panel) return
      // Scroll positions can be fractional. A short last section may never
      // reach the index, so reaching the bottom makes it current too.
      const end = panel.scrollHeight - panel.clientHeight
      if (end > 0 && panel.scrollTop >= end - 1) {
        setCurrent(headings.length - 1)
        return
      }
      const bounds = nav.getBoundingClientRect()
      if (!bounds.height) return
      const edge = bounds.bottom + 1
      let position = 0
      for (let i = 1; i < headings.length; i++) {
        const heading = headings[i]
        if (heading && heading.getBoundingClientRect().top <= edge) position = i
      }
      setCurrent(position)
    }

    function measure() {
      if (!nav || !panel) return
      panel.style.setProperty('--detail-index-height', nav.getBoundingClientRect().height + 'px')
      trackSection()
    }

    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(nav)
    observer?.observe(panel)
    // A table opening or closing changes the sections below it too.
    if (nav.parentElement) observer?.observe(nav.parentElement)
    measure()
    panel.addEventListener('scroll', trackSection, { passive: true })
    return () => {
      observer?.disconnect()
      panel.removeEventListener('scroll', trackSection)
      panel.style.removeProperty('--detail-index-height')
    }
  }, [entries])

  // Only move the strip sideways. scrollIntoView here would pull the panel
  // back to the index while the reader is scrolling through the sections.
  useLayoutEffect(() => {
    const strip = index.current?.firstElementChild
    const active = strip?.children[current]
    if (!strip || !active || strip.scrollWidth <= strip.clientWidth) return
    const bounds = strip.getBoundingClientRect()
    const item = active.getBoundingClientRect()
    if (item.left < bounds.left || item.width > bounds.width) strip.scrollBy({ left: item.left - bounds.left })
    else if (item.right > bounds.right) strip.scrollBy({ left: item.right - bounds.right })
  }, [current])

  function goTo(id: string, position: number) {
    const heading = document.getElementById(id)
    if (!heading) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    setCurrent(position)
    heading.focus({ preventScroll: true })
    heading.scrollIntoView({ block: 'start', behavior: reduced ? 'instant' : 'smooth' })
  }

  return (
    <nav className="detail-index" ref={index} aria-label={label}>
      <div>
        {entries.map(({ id, heading }, position) => (
          <a
            key={id}
            href={'#' + id}
            aria-current={position === current ? 'true' : undefined}
            onClick={(event) => {
              event.preventDefault()
              goTo(id, position)
            }}
          >
            {heading}
          </a>
        ))}
      </div>
    </nav>
  )
}
