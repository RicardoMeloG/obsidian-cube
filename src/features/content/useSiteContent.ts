import { useEffect, useMemo, useState } from 'react'
import { getDefaultSiteContent, normalizeSections } from '@/kernel/siteContent'
import type { SiteContent, SiteLocale } from '@/kernel/siteContent'
import { loadSiteContent, rememberLocale, resolveSiteLocale } from './loadContent'

export function useSiteContent() {
  const [locale, setLocale] = useState<SiteLocale>(() => resolveSiteLocale())
  const [content, setContent] = useState<SiteContent>(() => getDefaultSiteContent(resolveSiteLocale()))
  // The first request gates the stage. Keep showing the previous language on later switches.
  const [ready, setReady] = useState(false)
  const sections = useMemo(() => normalizeSections(content.sections, content.locale), [content.sections, content.locale])

  useEffect(() => {
    let isCurrent = true

    // Keep the existing offline fallback even if a request stalls. A late
    // response still replaces the example, as long as the locale is current.
    const fallback = window.setTimeout(() => setReady(true), 3000)
    void loadSiteContent(locale).then((loadedContent) => {
      if (!isCurrent) return
      window.clearTimeout(fallback)
      setContent(loadedContent)
      setReady(true)
    })

    return () => {
      window.clearTimeout(fallback)
      isCurrent = false
    }
  }, [locale])

  // Screen readers and translators read the page in its language.
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  // The address follows the content (faceUrl.ts); the choice is remembered
  // for the bare address.
  function changeLocale(nextLocale: SiteLocale) {
    setLocale(nextLocale)
    rememberLocale(nextLocale)
  }

  return {
    content,
    ready,
    locale,
    sections,
    setLocale: changeLocale,
  }
}
