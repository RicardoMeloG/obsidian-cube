import type { SiteLocale } from '@/kernel/siteContent'

export function hex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2, '0')).join('')
}

// Create a new browsing context for each attempt. A late message from a
// previous challenge must never submit the next draft.
export function contactProof(host: HTMLDialogElement, sitekey: string, locale: SiteLocale, digest: string, signal: AbortSignal) {
  return new Promise<string | null>((resolve) => {
    if (signal.aborted) return resolve(null)
    const frame = document.createElement('iframe')
    frame.title = 'Cloudflare Turnstile'
    frame.src = '/contact-check.html#' + [sitekey, locale, digest].join('.')
    let timeout = window.setTimeout(cancel, 15000)
    async function finish(token: string | null) {
      window.removeEventListener('message', receive)
      signal.removeEventListener('abort', cancel)
      window.clearTimeout(timeout)
      if (host.open) {
        // Keep the challenge and the native focus trap intact through the fade.
        host.dataset.closing = 'true'
        const animations = host.getAnimations?.()
        if (animations?.length) await Promise.allSettled(animations.map(animation => animation.finished))
        host.close()
        delete host.dataset.closing
      }
      frame.remove()
      resolve(token)
    }
    function cancel() { finish(null) }
    function receive(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== frame.contentWindow) return
      if (event.data?.type === 'contact-interaction' && !host.open) {
        window.clearTimeout(timeout)
        timeout = window.setTimeout(cancel, 120000)
        frame.height = event.data.compact ? '140' : '65'
        host.showModal()
        // Start in the dialog so Escape works before tabbing into the external challenge.
        host.querySelector('h4')?.focus({ preventScroll: true })
        return
      }
      if (event.data?.type !== 'contact-check') return
      const token = event.data.token
      finish(typeof token === 'string' && token.length <= 2048 ? token : null)
    }
    signal.addEventListener('abort', cancel, { once: true })
    window.addEventListener('message', receive)
    host.insertBefore(frame, host.querySelector('button'))
  })
}
