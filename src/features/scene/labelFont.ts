import { useEffect, useState } from 'react'

// The cube's lettering (each face's label and «OBSIDIAN CUBE») is the site's
// sans (spec 023, §3.2). A canvas does not wait for web fonts, so the face
// textures are drawn with the fallback until the font is ready, then again.
// Before, the canvas asked for "Inter", a family the page never declared under
// that name, and every system drew its own fallback (Arial, Helvetica).
export const LABEL_FALLBACK = '"Helvetica Neue", Arial, sans-serif'
export const LABEL_FAMILY = `"Instrument Sans Variable", ${LABEL_FALLBACK}`
export const LABEL_FONT = '400 58px "Instrument Sans Variable"'

// True once the lettering's font can be drawn: at once when it is already
// loaded (or there is no font loading API to wait on), otherwise when
// document.fonts.load resolves. A font that never loads keeps the fallback;
// it never blocks the cube.
export function useLabelFontReady() {
  const [ready, setReady] = useState(() => typeof document === 'undefined' || !document.fonts || document.fonts.check(LABEL_FONT))
  useEffect(() => {
    if (ready || typeof document === 'undefined' || !document.fonts) return
    let alive = true
    document.fonts.load(LABEL_FONT).then(
      () => alive && setReady(true),
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [ready])
  return ready
}
