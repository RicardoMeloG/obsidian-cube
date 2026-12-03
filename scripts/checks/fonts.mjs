// The fonts the layout check requires to be loaded (spec 023, §6.2).
// document.fonts.check() is true for a family that no face declares, so the
// check reads the faces themselves: a family and style passes when at least one
// of its faces (one per unicode subset) has loaded. `when` names an element
// that draws that style; without it on the page, the style is not required
// (the title's italic line exists only when the title has a second line).
//
// It proves that the files loaded, not that the stage's CSS draws with them:
// which family each element uses is set in tokens.css and the stage sheets,
// and is looked at in the captures and the design audit. Instrument Sans
// italic (D-3) is not required: it draws only the emphasis in the owner's
// rich text, which a face may not have.

export const REQUIRED_FONTS = [
  { family: 'Instrument Sans Variable', style: 'normal' },
  { family: 'Newsreader Variable', style: 'normal' },
  { family: 'Newsreader Variable', style: 'italic', when: '.st-title__accent' },
]

/** Runs in the page (self-contained: page.evaluate serialises it). Returns
 *  "family-style" for each required font with no loaded face.
 *  @param {{ family: string, style: string, when?: string }[]} required
 *  @param {Iterable<{ family: string, style: string, status: string }>} [fonts]
 *  @param {{ querySelector(selector: string): unknown }} [root] */
export function missingFonts(required, fonts = document.fonts, root = document) {
  const unquote = (family) => family.replace(/^["']|["']$/g, '')
  const faces = [...fonts]
  return required
    .filter((font) => !font.when || root.querySelector(font.when))
    .filter((font) => !faces.some((face) => unquote(face.family) === font.family && face.style === font.style && face.status === 'loaded'))
    .map((font) => `${font.family.replace(/ Variable$/, '').replaceAll(' ', '-')}-${font.style}`)
}
