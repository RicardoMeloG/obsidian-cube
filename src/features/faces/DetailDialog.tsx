import { lazy, Suspense, use, useState } from 'react'
import type { MouseEvent, RefObject } from 'react'
import type { FaceId } from '@/kernel/faces'
import { safeHref } from '@/kernel/links'
import type { FaceDetail, SiteLocale } from '@/kernel/siteContent'
import { interfaceCopy } from '@/features/content/copy'
import { RichText } from '@/features/content/RichText'
import { ErrorBoundary } from '@/lib/ErrorBoundary'
import { cx } from '@/ui/cx'
import { requestDetail } from './detailIntent'
import { useFocusTrap } from './useFocusTrap'
import './DetailDialog.css'

type BlockSource = {
  face: FaceId
  locale: SiteLocale
  accent: string
  load: () => Promise<typeof import('./DetailBlocks')>
  reload?: () => void
}

type DetailDialogProps = {
  detail: FaceDetail
  source?: BlockSource
  faceLabel: string
  closeLabel: string
  onClose: () => void
  // The control that opened the dialog; focus returns to it on close.
  restoreFocusRef: RefObject<HTMLElement | null>
}

// Keep the cue in the bottom padding, clear of the last visible line.
function trackOverflow(view: HTMLDivElement | null) {
  if (!view || typeof ResizeObserver === 'undefined') return
  const update = () => view.toggleAttribute('data-more', view.scrollHeight - view.scrollTop > view.clientHeight + 1)
  const observer = new ResizeObserver(update)
  const observeContent = () => {
    observer.disconnect()
    observer.observe(view)
    for (const child of view.children) observer.observe(child)
    update()
  }
  observeContent()
  const changes = new MutationObserver(observeContent)
  changes.observe(view, { childList: true })
  view.addEventListener('scroll', update, { passive: true })
  return () => {
    observer.disconnect()
    changes.disconnect()
    view.removeEventListener('scroll', update)
  }
}

// The long form of a face over the page, as a native
// modal <dialog>: the browser puts it in the top layer and makes the rest of
// the page inert. On top of that, focus lands on the title, Tab cycles inside
// the panel, Escape and a click on the backdrop close it, the page scroll is
// locked, and on close focus returns to the control that opened it.
export function DetailDialog({ detail, source, faceLabel, closeLabel, onClose, restoreFocusRef }: DetailDialogProps) {
  const { dialogRef, titleRef } = useFocusTrap(dismiss, restoreFocusRef)

  // Keep the native modal and its focus trap until the fade has finished.
  // A change to reduced motion can cancel it. With no motion, close at once.
  async function dismiss() {
    const dialog = dialogRef.current
    if (!dialog || dialog.dataset.closing) return
    dialog.dataset.closing = 'true'
    const animations = dialog.getAnimations?.()
    if (animations?.length) await Promise.allSettled(animations.map((animation) => animation.finished))
    if (dialog.isConnected) onClose()
  }

  // A click on the backdrop reaches the dialog itself, outside its box.
  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget) return
    const box = event.currentTarget.getBoundingClientRect()
    const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom
    if (!inside) void dismiss()
  }

  return (
    <dialog
      aria-labelledby="detail-dialog-title"
      className="detail-dialog m-auto flex max-h-[min(76vh,46rem)] w-[min(46rem,calc(100vw-2*clamp(1rem,4vw,3rem)))] max-w-none flex-col overflow-hidden rounded-[10px] border border-violet-300/34 p-[clamp(1.25rem,3vw,2.2rem)] text-ink-50/94"
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault()
        void dismiss()
      }}
      onClick={handleClick}
    >
      <button
        className="focus-ring absolute top-[0.6rem] right-[0.6rem] grid size-11 cursor-pointer place-items-center rounded-full border border-violet-300/22 bg-night-950/78 font-[inherit] text-dialog-close text-ink-50/78"
        type="button"
        aria-label={closeLabel}
        onClick={dismiss}
      >
        <span aria-hidden="true">×</span>
      </button>
      <div ref={trackOverflow} className="min-h-0 overflow-auto overscroll-contain">
        {/* The first lines share the top-right corner with the close button. */}
        <p className="m-0 mb-3 pr-[2.9rem] text-dialog-eyebrow text-violet-300/88">{faceLabel}</p>
        <h2
          className="m-0 max-w-[12ch] pr-[2.9rem] font-display font-medium text-dialog-title text-ink-50/98 focus:outline-none focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-violet-300/55"
          id="detail-dialog-title"
          ref={titleRef}
          tabIndex={-1}
        >
          {detail.title}
        </h2>
        <RichText as="p" className="mt-4 mb-0 max-w-[42rem] text-dialog-lead text-ink-200/82" html={detail.summary} />
        {detail.points && detail.points.length > 0 && (
          <ul className="mt-[1.35rem] mb-0 grid list-none gap-[0.72rem] border-t border-violet-500/24 px-0 pt-5 pb-0">
            {detail.points.map((point) => (
              <RichText
                as="li"
                className="relative pl-[1.15rem] text-dialog-point text-ink-200/76 before:absolute before:top-[0.58em] before:left-0 before:size-[0.42rem] before:rotate-45 before:bg-violet-300/90 before:shadow-[0_0_12px_color-mix(in_srgb,var(--color-violet-300)_58%,transparent)] before:content-['']"
                key={point}
                html={point}
              />
            ))}
          </ul>
        )}
        {source && (
          <BlockRegion
            key={source.locale}
            source={source}
            hasLinks={!!detail.links?.length}
            onRetry={() => titleRef.current?.focus({ preventScroll: true })}
          />
        )}
        {detail.links && detail.links.length > 0 && (
          // An odd last tile spans the row: the 1px gaps are the grid's own
          // background, so an empty cell would show as a violet block.
          <div className="mt-[1.4rem] grid grid-cols-2 gap-px border border-violet-500/18 bg-violet-500/18 narrow:grid-cols-1 [&>*:last-child:nth-child(odd)]:col-span-full">
            {detail.links.map((link) =>
              safeHref(link.href) ? (
                <a className={cx(LINK_TILE, 'focus-ring')} href={safeHref(link.href)} key={link.label} rel="noreferrer" target="_blank">
                  <strong className={LINK_LABEL}>{link.label}</strong>
                  {link.description && <RichText as="span" className={LINK_NOTE} html={link.description} />}
                </a>
              ) : (
                <span className={LINK_TILE} key={link.label}>
                  <strong className={LINK_LABEL}>{link.label}</strong>
                  {link.description && <RichText as="small" className={LINK_NOTE} html={link.description} />}
                </span>
              ),
            )}
          </div>
        )}
      </div>
    </dialog>
  )
}

// Keep both the request and the lazy type above Suspense: a suspended first
// render may be discarded, and lazy remembers a rejected import until retry.
function attempt({ locale, load }: BlockSource, id: number) {
  return { id, request: requestDetail(locale), Blocks: lazy(load) }
}

type RegionProps = { source: BlockSource; hasLinks: boolean }

function BlockRegion({ source, hasLinks, onRetry }: RegionProps & { onRetry: () => void }) {
  const [current, setCurrent] = useState(() => attempt(source, 0))
  const copy = interfaceCopy(source.locale)
  function retry() {
    // Move focus before the button that owns it leaves the DOM.
    onRetry()
    setCurrent(attempt(source, current.id + 1))
  }

  const fallback = (
    <p role="status" className="mt-4 text-dialog-point">
      {copy.detailFailed}{' '}
      <button type="button" className="focus-ring cursor-pointer underline" onClick={source.reload ?? retry}>
        {source.reload ? copy.detailReload : copy.detailRetry}
      </button>
    </p>
  )
  return (
    <ErrorBoundary key={current.id} label="Detail blocks" fallback={fallback}>
      <Suspense fallback={<div className="busy-ring" role="status" aria-label={copy.detailLoading} aria-busy="true" style={{ color: source.accent }} />}>
        <AvailableBlocks source={source} hasLinks={hasLinks} current={current} />
      </Suspense>
    </ErrorBoundary>
  )
}

function AvailableBlocks({ source, hasLinks, current }: RegionProps & { current: ReturnType<typeof attempt> }) {
  const raw = use(current.request)
  const blocks = raw?.faces?.[source.face]?.blocks
  if (!Array.isArray(blocks) || !blocks.length) return null
  return <current.Blocks raw={raw} face={source.face} locale={source.locale} accent={source.accent} hasLinks={hasLinks} />
}

const LINK_TILE = 'grid min-h-[5.8rem] gap-[0.35rem] bg-night-950/90 p-4 text-ink-50/90 no-underline'
const LINK_LABEL = 'text-link-label'
const LINK_NOTE = 'text-link-note text-ink-200/66'
