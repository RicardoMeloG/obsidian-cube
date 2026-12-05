import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { mailtoAddress } from '../contactEmail'

export type CopyAddressLabels = { copy: string; copyLabel: string; copied: string; failed: string }

type CopyAddressProps = { href: string; labels: CopyAddressLabels }

// Copies the e-mail channel's address, for a visitor whose mail app is not the
// one `mailto:` opens (2026-12-04). It sits beside the row's link, never
// inside it, and says what happened in words a screen reader announces.
export function CopyAddress({ href, labels }: CopyAddressProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (status === 'idle') return
    const timer = window.setTimeout(() => setStatus('idle'), 2000)
    return () => window.clearTimeout(timer)
  }, [status])

  const copy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('no clipboard')
      await navigator.clipboard.writeText(mailtoAddress(href))
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }

  const text = status === 'copied' ? labels.copied : status === 'failed' ? labels.failed : labels.copy
  return (
    <button className="ch-copy focus-ring" type="button" onClick={copy} aria-label={status === 'idle' ? labels.copyLabel : undefined}>
      {status === 'copied' ? <Check aria-hidden size={16} strokeWidth={1.5} /> : <Copy aria-hidden size={16} strokeWidth={1.5} />}
      <span aria-live="polite">{text}</span>
    </button>
  )
}
