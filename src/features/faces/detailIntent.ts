import { createContext } from 'react'
import type { FaceId } from '@/kernel/faces'
import type { SiteLocale } from '@/kernel/siteContent'

// Only buttons that open a detail subscribe to this intent. Being on the
// stage (or hovering a link) must not start a request.
export const DetailIntent = createContext<(() => void) | undefined>(undefined)

// The entry only checks whether there is anything to load for this face.
// The lazy chunk validates and normalizes the untrusted document.
type RawDetail = { locale?: unknown; faces?: Partial<Record<FaceId, { blocks?: unknown }>> }
const requests = new Map<SiteLocale, Promise<RawDetail | null>>()

async function fetchDetail(locale: SiteLocale): Promise<RawDetail | null> {
  const response = await fetch(`/content/detail.${locale}.json`, { cache: 'no-store', signal: AbortSignal.timeout(15000) })
  // Until a document is published the host returns either 404 or index.html.
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`Detail request failed (${response.status})`)
  if (!response.headers.get('content-type')?.includes('application/json')) return null
  const raw = await response.json()
  return raw?.locale === locale ? raw : null
}

export function requestDetail(locale: SiteLocale) {
  const cached = requests.get(locale)
  if (cached) return cached
  const request = fetchDetail(locale)
  requests.set(locale, request)
  // A failed prefetch must be handled even if the dialog never opens. Keep
  // the original rejection visible to an open dialog, and allow a retry.
  void request.catch(() => requests.delete(locale))
  return request
}
