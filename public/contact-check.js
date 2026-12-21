// Only a same-origin parent can receive a result. No contact fields are passed.
if (window.parent !== window) {
  const [sitekey, language, cData] = location.hash.slice(1).split('.')
  // The frame stays mounted through the dialog fade. Only its first result counts.
  let finished = false
  const reply = (token) => {
    if (finished) return
    finished = true
    parent.postMessage({ type: 'contact-check', token }, location.origin)
  }
  const fail = () => reply(null)
  if (/^[a-zA-Z0-9_-]{18,130}$/.test(sitekey) && /^(en|es)$/.test(language) && /^[a-f0-9]{64}$/.test(cData)) {
    document.documentElement.lang = language
    document.body.style.margin = '0'
    // The inline widget otherwise reserves baseline space below its 65/140 px frame.
    document.body.style.lineHeight = '0'
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.onerror = fail
    script.onload = () => {
      try {
        // Allow room for the Spanish label before switching to the compact widget.
        const compact = innerWidth < 360
        if (compact) document.body.style.textAlign = 'center'
        window.turnstile.render('#check', {
          sitekey, language, cData, action: 'contact', theme: 'dark',
          size: compact ? 'compact' : 'flexible',
          appearance: 'interaction-only',
          'before-interactive-callback': () => {
            if (!finished) parent.postMessage({ type: 'contact-interaction', compact }, location.origin)
          },
          retry: 'never', 'response-field': false,
          callback: reply, 'expired-callback': fail, 'timeout-callback': fail,
          'error-callback': () => {
            fail()
            // The form displays the failure and keeps the draft for manual retry.
            return true
          },
        })
      } catch {
        fail()
      }
    }
    document.head.append(script)
  }
}
