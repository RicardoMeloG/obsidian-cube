// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { missingFonts, REQUIRED_FONTS } from './fonts.mjs'

// font-not-loaded in the layout check (spec 023, §6.2).
type Face = { family: string; style: string; status: string }
const face = (family: string, style: string, status = 'loaded'): Face => ({ family, style, status })
const page = (hasAccent: boolean) => ({ querySelector: (selector: string) => (hasAccent && selector === '.st-title__accent' ? {} : null) })
const all = [face('"Instrument Sans Variable"', 'normal'), face('"Newsreader Variable"', 'normal'), face('"Newsreader Variable"', 'italic')]

describe('missingFonts', () => {
  it('passes when every required family and style has a loaded face', () => {
    expect(missingFonts(REQUIRED_FONTS, all, page(true))).toEqual([])
  })

  it('fails for a family no face declares, which fonts.check() would let pass', () => {
    expect(missingFonts(REQUIRED_FONTS, all.slice(1), page(true))).toEqual(['Instrument-Sans-normal'])
  })

  it('fails for a face that is declared but did not load (a missing file)', () => {
    const failed = [all[0], face('"Newsreader Variable"', 'normal', 'error'), all[2]]
    expect(missingFonts(REQUIRED_FONTS, failed, page(true))).toEqual(['Newsreader-normal'])
  })

  it('requires the italic only where a title has its second line', () => {
    expect(missingFonts(REQUIRED_FONTS, all.slice(0, 2), page(false))).toEqual([])
    expect(missingFonts(REQUIRED_FONTS, all.slice(0, 2), page(true))).toEqual(['Newsreader-italic'])
  })

  it('counts a family as loaded when one of its subsets did', () => {
    const subsets = [...all, face('"Newsreader Variable"', 'normal', 'unloaded')]
    expect(missingFonts(REQUIRED_FONTS, subsets, page(true))).toEqual([])
  })
})
