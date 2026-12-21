import { useEffect, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { Send } from 'lucide-react'
import { contactCopy } from '@/features/content/contactCopy'
import type { SiteLocale } from '@/kernel/siteContent'
import { rise } from '../motion'
import { contactProof, hex } from './contactProof'
import './contact-form.css'

const endpoint = '/api/contact'
type Status = 'cancelled' | 'verifying' | 'rejected' | 'sending' | 'testing' | 'sent' | 'tested' | 'invalid' | 'large' | 'limited' | 'failed'

type Receiver = { preview: boolean, sitekey: string }

async function post(form: HTMLFormElement, host: HTMLDialogElement, { preview, sitekey }: Receiver, locale: SiteLocale, signal: AbortSignal, verified: () => void): Promise<Status> {
  const fields = new FormData(form)
  for (const key of ['name', 'email', 'subject', 'message']) {
    const value = fields.get(key)
    if (typeof value !== 'string' || !value.trim()) return 'invalid'
  }
  const body = JSON.stringify(Object.fromEntries(fields))
  const bytes = new TextEncoder().encode(body)
  if (bytes.length > 8192) return 'large'
  const digest = hex(await crypto.subtle.digest('SHA-256', bytes))
  const proof = await contactProof(host, sitekey, locale, digest, signal).catch(() => null)
  if (signal.aborted && signal.reason === 'cancel') return 'cancelled'
  if (!proof || signal.aborted) return 'rejected'
  verified()
  const response = await fetch(endpoint, {
    method: 'POST',
    body,
    redirect: 'error',
    credentials: 'omit',
    headers: {
      'content-type': 'application/json',
      'x-amz-content-sha256': digest,
      'x-contact-proof': proof,
    },
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  })
  if (response.status === 400) return 'invalid'
  if (response.status === 413) return 'large'
  if (response.status === 422) return 'rejected'
  if (response.status === 429) return 'limited'
  if (response.status !== 202) return 'failed'
  const receipt = await response.json()
  if (receipt.accepted !== true || receipt.preview !== preview) return 'failed'
  return preview ? 'tested' : 'sent'
}

// Static installs and failed receivers keep the direct channels alone. A
// local preview explicitly says that its receiver discards the message.
export default function ContactForm({ locale }: { locale: SiteLocale }) {
  const copy = contactCopy[locale]
  const [receiver, setReceiver] = useState<Receiver>()
  const widget = useRef<HTMLDialogElement>(null)
  const [status, setStatus] = useState<Status>()
  const pending = useRef<AbortController | null>(null)
  const busy = status === 'verifying' || status === 'sending' || status === 'testing'
  useEffect(() => {
    const controller = new AbortController()
    fetch(endpoint, { signal: controller.signal, cache: 'no-store', credentials: 'omit', redirect: 'error' })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!controller.signal.aborted && data?.contact === true && typeof data.preview === 'boolean' &&
            typeof data.sitekey === 'string' && /^[a-zA-Z0-9_-]{18,130}$/.test(data.sitekey)) setReceiver(data)
      })
      .catch(() => {}) // The email and profile links work independently.
    return () => {
      controller.abort()
      pending.current?.abort()
    }
  }, [])

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current || !receiver || !widget.current) return
    const form = event.currentTarget
    const controller = new AbortController()
    pending.current = controller
    setStatus('verifying')
    const request = post(form, widget.current, receiver, locale, controller.signal, () => {
      setStatus(receiver.preview ? 'testing' : 'sending')
    })
    const outcome = await request.catch(() => 'failed' as const)
    pending.current = null
    if (outcome === 'sent' || outcome === 'tested') form.reset()
    setStatus(outcome)
  }

  if (!receiver) return null
  const { preview } = receiver
  return (
    <form
      className="contact-form"
      method="post"
      style={rise(1)}
      aria-labelledby="contact-form-title"
      onSubmit={submit}
      onFocus={({ currentTarget, target }) => {
        // Keyboard navigation may leave a focused field behind the fixed dock.
        if (target.closest('dialog')) return
        const dock = currentTarget.closest('.stage')?.querySelector('.stage-dock')
        if (dock && target.getBoundingClientRect().bottom > dock.getBoundingClientRect().top - 8) {
          target.scrollIntoView({ block: 'center' })
        }
      }}
      onInput={() => { if (!busy && status) setStatus(undefined) }}
    >
      <h3 id="contact-form-title">{copy.title}</h3>
      <div className="contact-pair">
        <label>{copy.name}<input className="focus-ring" name="name" required maxLength={80} autoComplete="name" readOnly={busy} /></label>
        <label>{copy.email}<input className="focus-ring" name="email" type="email" required maxLength={254} autoComplete="email" readOnly={busy} /></label>
      </div>
      <label>{copy.subject}<input className="focus-ring" name="subject" required maxLength={120} readOnly={busy} /></label>
      <input name="website" hidden tabIndex={-1} autoComplete="off" />
      <label>{copy.message}<textarea className="focus-ring" name="message" required maxLength={4000} rows={4} readOnly={busy} /></label>
      <p>{preview ? copy.preview : copy.notice}</p>
      <dialog
        className="contact-check"
        ref={widget}
        aria-labelledby="contact-check-title"
        onCancel={event => {
          event.preventDefault()
          pending.current?.abort('cancel')
        }}
      >
        <h4 id="contact-check-title" tabIndex={-1}>{copy.checkTitle}</h4>
        <button className="focus-ring" type="button" onClick={() => pending.current?.abort('cancel')}>{copy.cancel}</button>
      </dialog>
      <button className="focus-ring" type="submit" aria-busy={busy} aria-disabled={busy}>
        <span>{preview ? copy.test : copy.send}</span>
        <Send size={16} aria-hidden />
      </button>
      <p role="status">{status && <span key={status}>{copy[status]}</span>}</p>
    </form>
  )
}
