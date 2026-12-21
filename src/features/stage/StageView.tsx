import { useEffect, useLayoutEffect, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { FaceId } from '@/kernel/faces'
import { FACE_ORDER } from '@/kernel/faces'
import type { SiteContent, SiteLocale } from '@/kernel/siteContent'
import type { ResolvedFace } from '@/kernel/visualContent'
import type { InterfaceCopy } from '@/features/content/copy'
import type { PanelTransition } from '@/features/experience/experienceStore'
import { useLayoutMode } from '@/styles/layoutModes'
// The shared stage styles load before the templates', which refine them.
import './stage.css'
import { emailChannelHref } from './contactEmail'
import { ordinal } from './motion'
import { StageComposition } from './StageComposition'
import { StageDock } from './StageDock'
import { StageTop } from './StageTop'

type StageViewProps = {
  children?: ReactNode
  pending?: boolean
  identity: SiteContent['identity']
  copy: InterfaceCopy
  locale: SiteLocale
  pendingLocale?: SiteLocale
  localeOptions: readonly { value: SiteLocale; label: string }[]
  onLocaleChange: (locale: SiteLocale) => void
  sections: ResolvedFace[]
  activeFace: FaceId
  displayedSection: ResolvedFace
  transition: PanelTransition
  explore: boolean
  onRequestFace: (face: FaceId) => void
  onExplore: (explore: boolean) => void
  onContemplate?: () => void
  onOpenDetail: (trigger?: HTMLElement) => void
}

// The stage (spec 011): identity and contact on top, the face's composition
// in the middle, the dock of faces at the bottom. The cube waits behind it all
// (the scene reads the same store) and comes forward to change face or when
// the visitor takes it. Everything shown is content; nothing is written here.
export function StageView({
  children,
  identity,
  copy,
  locale,
  pendingLocale,
  localeOptions,
  onLocaleChange,
  pending = false,
  sections,
  activeFace,
  displayedSection,
  transition,
  explore,
  onRequestFace,
  onExplore,
  onContemplate,
  onOpenDetail,
}: StageViewProps) {
  const accentStyle = { '--section-accent': displayedSection.accent } as CSSProperties
  const counter = `${ordinal(FACE_ORDER.indexOf(displayedSection.id))} / ${ordinal(FACE_ORDER.length - 1)}`
  const { stacked } = useLayoutMode()
  const contentRef = useRef<HTMLElement | null>(null)
  // Fade the translated content in place without remounting a draft form.
  const shown = useRef(locale)
  useLayoutEffect(() => {
    if (shown.current === locale) return
    shown.current = locale
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches && transition === 'idle') {
      contentRef.current?.animate?.({ opacity: [0.65, 1] }, { duration: 260, easing: 'ease-out' })
    }
  }, [locale, transition])
  // «Correo» writes straight away when CONTACT has an e-mail channel (2026-12-04).
  const contactHref = emailChannelHref(sections)

  // Hero (stacked): a face chosen from the dock while reading further down
  // opens at its beginning, not halfway through it.
  useEffect(() => {
    const content = contentRef.current
    if (!stacked || !content || content.getBoundingClientRect().top >= 0) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    content.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
  }, [displayedSection.id, stacked])

  useEffect(() => {
    if (!explore) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onExplore(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [explore, onExplore])

  return (
    <div
      className="stage accent-scope"
      inert={pending}
      style={accentStyle}
      data-face={displayedSection.id}
      data-template={displayedSection.composition.template}
      data-transition={transition}
      data-explore={explore || undefined}
    >
      <StageTop
        identity={identity}
        copy={copy}
        locale={locale}
        pendingLocale={pendingLocale}
        localeOptions={localeOptions}
        onLocaleChange={onLocaleChange}
        explore={explore}
        onExplore={onExplore}
        onContemplate={onContemplate}
        onContact={() => onRequestFace('contact')}
        contactHref={contactHref}
      />

      <section className="stage-content" key={displayedSection.id} ref={contentRef} inert={transition === 'exiting'} aria-label={displayedSection.label}>
        <StageComposition face={displayedSection} counter={counter} onOpenDetail={onOpenDetail} copy={copy} />
        {children}
      </section>

      <p className="stage-hint" aria-live="polite">
        {explore ? copy.exploreHint : ''}
      </p>

      <StageDock sections={sections} activeFace={activeFace} locale={locale} label={copy.faceStripLabel} onRequestFace={onRequestFace} />
    </div>
  )
}
