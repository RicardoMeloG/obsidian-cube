import { useEffect, useMemo, useState } from 'react'
import { getDefaultSiteContent, normalizeSections } from '@/kernel/siteContent'
import type { SiteContent, SiteLocale } from '@/kernel/siteContent'
import { loadSiteContent, rememberLocale, resolveSiteLocale } from './loadContent'

export function useSiteContent() {
  const [request, setRequest] = useState<{ locale: SiteLocale; initial?: boolean } | null>(
    () => ({ locale: resolveSiteLocale(), initial: true }),
  )
  const [content, setContent] = useState<SiteContent>(() => getDefaultSiteContent(resolveSiteLocale()))
  // The first request gates the stage. Keep showing the previous language on later switches.
  const [ready, setReady] = useState(false)
  const sections = useMemo(() => normalizeSections(content.sections, content.locale), [content.sections, content.locale])

  useEffect(() => {
    if (!request) return
    const { locale, initial } = request
    let isCurrent = true

    // First load can use the offline example. During a slow language
    // switch keep the current page and allow the same choice to retry.
    const fallback = window.setTimeout(() => {
      setReady(true)
      if (!initial) setRequest(null)
    }, 3000)
    void loadSiteContent(locale).then((loadedContent) => {
      if (!isCurrent) return
      window.clearTimeout(fallback)
      setRequest(null)
      setReady(true)
      // Example-only installations can switch examples. Never replace a
      // published document with one after a failed or mismatched request.
      if (!loadedContent && content !== getDefaultSiteContent(content.locale)) return
      if (!initial) rememberLocale(locale)
      setContent(loadedContent ?? getDefaultSiteContent(locale))
    })

    return () => {
      window.clearTimeout(fallback)
      isCurrent = false
    }
  }, [request, content])

  // Screen readers and translators read the page in its language.
  useEffect(() => {
    document.documentElement.lang = content.locale
  }, [content.locale])

  // The address follows the content (faceUrl.ts); the choice is remembered
  // for the bare address.
  function changeLocale(nextLocale: SiteLocale) {
    setRequest((current) => nextLocale === content.locale ? (current?.initial ? current : null) : { locale: nextLocale })
  }

  return {
    content,
    ready,
    locale: content.locale,
    pendingLocale: request?.initial ? undefined : request?.locale,
    sections,
    setLocale: changeLocale,
  }
}
