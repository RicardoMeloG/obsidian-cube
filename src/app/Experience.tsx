import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FaceId } from '@/kernel/faces'
import type { FaceDetail } from '@/kernel/siteContent'
import { resolveSections } from '@/kernel/visualContent'
import { interfaceCopy } from '@/features/content/copy'
import { useSiteContent } from '@/features/content/useSiteContent'
import { useVisualContent } from '@/features/content/useVisualContent'
import { createExperienceStore, ExperienceProvider, initialExperience, useExperience, useExperienceStore } from '@/features/experience/experienceStore'
import { readInitialFace, urlNamesFace, useFaceUrl } from '@/features/experience/faceUrl'
import { readIntroPlan } from '@/features/experience/introPlan'
import type { IntroPlan } from '@/features/experience/introPlan'
import { useFaceTransition } from '@/features/experience/useFaceTransition'
import { useCubeNudge } from '@/features/experience/useCubeNudge'
import { useIntroLifecycle } from '@/features/experience/useIntroLifecycle'
import { DetailDialog } from '@/features/faces/DetailDialog'
import { DetailIntent, requestDetail } from '@/features/faces/detailIntent'
import { CubeNudge } from '@/features/navigation/CubeNudge'
import { RotateHint } from '@/features/navigation/RotateHint'
import { SceneLayer } from '@/features/scene/SceneLayer'
import { StageView } from '@/features/stage/StageView'
import { ErrorBoundary } from '@/lib/ErrorBoundary'
import { pressFeedback } from '@/ui/pressFeedback'
import { hasWebGL } from '@/lib/hasWebGL'
import { useViewportSize } from '@/lib/useViewportSize'
import { LAYOUT_QUERIES, useLayoutMode } from '@/styles/layoutModes'
import { cx } from '@/ui/cx'
import { ArtModeLayer } from './ArtModeLayer'
import type { ArtWorld } from './ArtModeLayer'
import './intro.css'
import './shell.css'

// A separate entry keeps the renderer, schema and styles out of the first view.
const importBlocks = () => import('@/features/faces/DetailBlocks')
const ContactForm = lazy(() => import('@/features/stage/templates/ContactForm'))
// A browser can cache a rejected module URL. Vite can also skip a failed
// stylesheet on a second import. Never show an unstyled partial result.
let bundle: ReturnType<typeof importBlocks> | undefined
const detailButtons = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.stage button.st-button'))

// The cursor follows what the pointer can do with the cube.
const CURSOR = { default: 'cursor-default', grab: 'cursor-grab', grabbing: 'cursor-grabbing' } as const

// Desktop shows the stage, stacked screens the hero (spec 011, E-1).
const startsStacked = () => typeof window !== 'undefined' && window.matchMedia(LAYOUT_QUERIES.stacked).matches

// A double-click on the background, not on the interface, opens the art mode
// (spec 017, D-2).
const INTERFACE = '.stage-top, .stage-content > *, .stage-dock, dialog, button, a'
const isInterfaceTarget = (target: EventTarget) => target instanceof Element && target.closest(INTERFACE) !== null

const LOCALE_OPTIONS = [
  { value: 'en', label: 'EN' },
  { value: 'es', label: 'ES' },
] as const

// The home page: the cube with the face's composition around it. Creates the experience
// store once; the scene and the interface meet only through it (ADR 006).
export function Experience() {
  const [plan] = useState(readIntroPlan)
  const [webglAvailable] = useState(hasWebGL)
  const [store] = useState(() => {
    const hero = startsStacked()
    return createExperienceStore(
      // Without WebGL there is no scene to land, so the interface shows at once.
      // The rotate hint belongs to the hero, where the cube is dragged directly.
      initialExperience({
        face: readInitialFace(),
        introPlays: plan.play && webglAvailable,
        hintVisible: plan.showHint && hero,
        layout: hero ? 'hero' : 'stage',
        nudge: plan.showNudge,
        // The desktop opens in cube mode until the visitor picks a face
        // (owner, 2026-10-20); a link to a face opens on its content, and
        // without WebGL there is no cube to pick from.
        explore: webglAvailable && !urlNamesFace(),
      }),
    )
  })

  return (
    <ExperienceProvider value={store}>
      <ExperienceView plan={plan} webglAvailable={webglAvailable} />
    </ExperienceProvider>
  )
}

function ExperienceView({ plan, webglAvailable }: { plan: IntroPlan; webglAvailable: boolean }) {
  const store = useExperienceStore()
  const activeFace = useExperience((state) => state.activeFace)
  const displayedFace = useExperience((state) => state.displayedFace)
  const transition = useExperience((state) => state.transition)
  const intro = useExperience((state) => state.intro)
  const hintVisible = useExperience((state) => state.hintVisible)
  const detail = useExperience((state) => state.detail)
  const cursor = useExperience((state) => state.cursor)
  const explore = useExperience((state) => state.explore)
  const nudge = useExperience((state) => state.nudge)
  const artMode = useExperience((state) => state.artMode)
  const { content, ready, locale, pendingLocale, sections, setLocale } = useSiteContent()
  const visual = useVisualContent()
  const copy = interfaceCopy(locale)
  const viewport = useViewportSize()
  const { stacked } = useLayoutMode()
  // The control that opened the detail dialog; focus returns to it on close.
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const [isTouch] = useState(() => typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false))

  useEffect(() => {
    store.dispatch({ type: 'layoutChanged', layout: stacked ? 'hero' : 'stage' })
  }, [stacked, store])

  useFaceTransition(plan.reducedMotion)
  useIntroLifecycle(plan)
  useCubeNudge()
  useFaceUrl(activeFace, explore, content, ready)

  const resolvedSections = useMemo(() => resolveSections(sections, visual), [sections, visual])
  const artWorlds = useMemo(
    () => resolvedSections.flatMap((section): ArtWorld[] => (section.worldId ? [{ face: section.id, worldId: section.worldId, accent: section.accent }] : [])),
    [resolvedSections],
  )
  const activeSection = resolvedSections.find((section) => section.id === activeFace) ?? null
  const displayedSection = resolvedSections.find((section) => section.id === displayedFace) ?? activeSection

  // The dialog shows the face's `detail`, otherwise its title and summary.
  const dialogDetail = useMemo<FaceDetail | null>(() => {
    if (!activeSection) return null
    return activeSection.detail ?? { title: activeSection.title, summary: activeSection.summary }
  }, [activeSection])

  const openDetail = useCallback(
    (trigger?: HTMLElement) => {
      restoreFocusRef.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
      store.dispatch({ type: 'detailOpened' })
    },
    [store],
  )
  const [staleAssets, setStaleAssets] = useState(false)
  function loadBlocks() {
    bundle ??= importBlocks()
    return bundle.catch((error) => {
      setStaleAssets(true)
      throw error
    })
  }
  function reloadDetail() {
    const index = detailButtons().findIndex((button) => button === restoreFocusRef.current)
    history.replaceState({ ...history.state, retryDetail: [location.pathname, index] }, '')
    location.reload()
  }
  // Only a visitor's explicit retry of failed assets can request this.
  // Consume it once, even if the new deployment removed the opener.
  useEffect(() => {
    const retry = history.state?.retryDetail
    if (!ready || !retry) return
    history.replaceState({ ...history.state, retryDetail: null }, '')
    if (retry[0] === location.pathname) detailButtons()[retry[1]]?.click()
  }, [ready])

  const closeDetail = useCallback(() => store.dispatch({ type: 'detailClosed' }), [store])
  const requestFace = useCallback((face: FaceId) => store.dispatch({ type: 'faceRequested', face }), [store])
  const startArtMode = activeSection?.worldId ? () => store.dispatch({ type: 'artModeStarted' }) : undefined
  // Leaving the art mode on another world's face turns the cube to it, so the
  // content always matches the background the visitor was looking at.
  const endArtMode = useCallback(
    (face: FaceId) => {
      store.dispatch({ type: 'artModeEnded' })
      store.dispatch({ type: 'faceRequested', face })
    },
    [store],
  )

  // In stacked mode CSS sizes both elements to the available width. Pinning
  // the viewport width would include the scrollbar and push the actions out.
  const pinned = stacked ? undefined : { width: viewport.width || '100vw', height: viewport.height || '100vh' }

  return (
    <main
      className={cx(
        'experience-shell relative block h-svh min-h-svh w-screen max-w-none overflow-hidden text-page-ink stacked:grid stacked:h-auto stacked:w-full stacked:grid-cols-1 stacked:grid-rows-[auto_auto_1fr] stacked:overflow-visible',
        CURSOR[cursor],
      )}
      aria-label={copy.experienceLabel}
      aria-busy={!ready}
      data-intro={intro !== 'done' ? intro : undefined}
      onClickCapture={pressFeedback}
      onDoubleClick={(event) => {
        if (ready && !isInterfaceTarget(event.target)) startArtMode?.()
      }}
      style={pinned}
    >
      <div
        className="cube-canvas absolute inset-0 z-0 h-svh w-screen max-w-none transition-opacity delay-120 duration-520 motion-reduce:duration-1 stacked:relative stacked:inset-auto stacked:col-start-1 stacked:row-start-2 stacked:h-[52svh] stacked:min-h-72 stacked:w-full"
        aria-hidden="true"
        style={pinned}
      >
        <SceneLayer sections={resolvedSections} plan={plan} webglAvailable={webglAvailable} />
        {plan.showHint && webglAvailable && <RotateHint visible={hintVisible} label={isTouch ? copy.hintTouch : copy.hintPointer} />}
        {plan.showNudge && webglAvailable && !stacked && <CubeNudge visible={nudge === 'shown'} explore={explore} label={copy.nudge} />}
      </div>

      {displayedSection && (
        <DetailIntent value={() => requestDetail(content.locale)}>
          <StageView
            pending={!ready || intro === 'pending' || artMode}
            identity={content.identity}
            copy={copy}
            locale={locale}
            pendingLocale={pendingLocale}
            localeOptions={LOCALE_OPTIONS}
            onLocaleChange={setLocale}
            sections={resolvedSections}
            activeFace={activeFace}
            displayedSection={displayedSection}
            transition={transition}
            explore={explore}
            onRequestFace={requestFace}
            onExplore={(next) => store.dispatch({ type: next ? 'exploreStarted' : 'exploreEnded' })}
            onOpenDetail={openDetail}
            onContemplate={startArtMode}
          >
            {displayedSection.id === 'contact' && displayedSection.composition.template === 'channels' && (
              <ErrorBoundary label="Contact" fallback={null}>
                <Suspense fallback={null}>
                  <ContactForm locale={locale} />
                </Suspense>
              </ErrorBoundary>
            )}
          </StageView>
        </DetailIntent>
      )}

      <ArtModeLayer active={artMode} worlds={artWorlds} face={activeFace} fullName={content.identity.fullName} copy={copy} onExit={endArtMode} />

      {detail.open && dialogDetail && activeSection && (
        <DetailDialog
          detail={dialogDetail}
          source={{ face: activeFace, locale: content.locale, accent: activeSection.accent, load: loadBlocks, reload: staleAssets ? reloadDetail : undefined }}
          faceLabel={activeSection.label}
          closeLabel={copy.close}
          onClose={closeDetail}
          restoreFocusRef={restoreFocusRef}
        />
      )}
    </main>
  )
}
