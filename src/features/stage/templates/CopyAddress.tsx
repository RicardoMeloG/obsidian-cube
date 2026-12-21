import { useEffect, useState } from 'react'
import { Check, CircleAlert, Copy } from 'lucide-react'

export type CopyAddressLabels = { copy: string; copyLabel: string; copied: string; failed: string }

type CopyAddressProps = { address: string; labels: CopyAddressLabels }

type Status = 'idle' | 'pending' | 'copied' | 'failed'

// Copies the e-mail channel's address, for a visitor whose mail app is not the
// one `mailto:` opens (2026-12-04). It sits beside the row's link, never
// inside it. The button's name never changes; what happened is said once, in
// a status region outside it. The visible word is decoration: the three words
// share one cell so the row does not reflow, and on a phone only the icon
// shows (the status region still speaks).
export function CopyAddress({ address, labels }: CopyAddressProps) {
  const [status, setStatus] = useState<Status>('idle')

  const busy = status === 'pending'

  useEffect(() => {
    if (status === 'idle' || busy) return
    const timer = window.setTimeout(() => setStatus('idle'), 2000)
    return () => window.clearTimeout(timer)
  }, [status, busy])

  const copy = async () => {
    if (busy) return
    setStatus('pending')
    try {
      if (!navigator.clipboard?.writeText) throw new Error('no clipboard')
      await navigator.clipboard.writeText(address)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }

  const words: [Status, string][] = [
    ['idle', labels.copy],
    ['copied', labels.copied],
    ['failed', labels.failed],
  ]
  const Icon = status === 'copied' ? Check : status === 'failed' ? CircleAlert : Copy
  return (
    <>
      <button className="ch-copy focus-ring" type="button" onClick={copy} aria-label={labels.copyLabel} aria-busy={busy} aria-disabled={busy}>
        <Icon aria-hidden size={16} strokeWidth={1.5} />
        <span className="ch-copy__text" aria-hidden="true">
          {words.map(([key, word]) => (
            <span key={key} data-on={key === (busy ? 'idle' : status) || undefined}>
              {word}
            </span>
          ))}
        </span>
      </button>
      <span className="sr-only" role="status">
        {status === 'copied' ? labels.copied : status === 'failed' ? labels.failed : ''}
      </span>
    </>
  )
}
