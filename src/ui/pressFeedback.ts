// Capture before navigation or a busy state. Even a tap shorter than
// one frame and keyboard activation get feedback, without delaying links.
export function pressFeedback({ target }: { target: EventTarget }) {
  if (!(target instanceof Element)) return
  const control = target.closest('a[href],button:enabled')
  if (!control || control.matches('[aria-disabled="true"]')) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!reduced) {
    control.querySelector('.stage-dock__icon')?.animate?.(
      { transform: ['none', 'translateY(-2px) scale(1.2)', 'none'] },
      { duration: 360, easing: 'ease-in-out' },
    )
  }
  // Let the browser open mail and new tabs immediately. Only the icon
  // moves, once, even when the visitor clicked a nested label.
  if (!reduced && control.matches('a[href^="mailto:" i],a[target="_blank"]')) {
    control.querySelector('svg:last-child,svg:only-of-type')?.animate?.(
      { translate: ['none', '2px -2px', 'none'] },
      { duration: 260, easing: 'ease-out' },
    )
  }
  control.animate?.({
    filter: ['brightness(1.3)', 'none'],
    scale: reduced ? [] : [1, 0.97, 1],
  }, { duration: 220, easing: 'ease-out' })
}
