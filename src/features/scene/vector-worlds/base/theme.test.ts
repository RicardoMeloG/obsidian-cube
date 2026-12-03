import { describe, expect, it } from 'vitest'
import { buildWorldTheme, tintFromQuery, VECTOR_WORLD_THEME, WORLD_TINT, worldThemeFor } from './theme'
import type { WorldTint } from './theme'

// The world colour by face (spec 023): the violet stays exactly what was
// approved, and a face's colour only turns the hue, at the same lightness.

type Rgb = readonly [number, number, number]

// OKLab from linear sRGB, written out here so the test does not reuse the
// module's own conversion.
function oklab([r, g, b]: Rgb): Rgb {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
function linearFromOklab([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}
const decode = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
const linearOfHex = (hex: string): Rgb => [1, 3, 5].map((i) => decode(parseInt(hex.slice(i, i + 2), 16) / 255)) as unknown as Rgb
const clamp = (rgb: Rgb): Rgb => rgb.map((x) => Math.min(1, Math.max(0, x))) as unknown as Rgb
const chroma = (rgb: Rgb) => Math.hypot(oklab(rgb)[1], oklab(rgb)[2])
const hue = (rgb: Rgb) => Math.atan2(oklab(rgb)[2], oklab(rgb)[1])
const angle = (x: number) => Math.atan2(Math.sin(x), Math.cos(x))

const V = [0x7a / 255, 0x52 / 255, 0xb8 / 255] as const
const SAND = [0xf0 / 255, 0xd2 / 255, 0xb4 / 255] as const
const REFERENCE = '#b89ad9'
// The six accents of the example content and the owner's current ones.
const ACCENTS = ['#b89ad9', '#b8aeff', '#c08b5a', '#8bb4dd', '#89d6c7', '#9fa9ef', '#f0d2b4']
const TURNED: WorldTint[] = ['cara', 'tenue']

describe('the violet world theme', () => {
  it('reproduces the literals approved in spec 023 exactly', () => {
    const t = VECTOR_WORLD_THEME
    expect(t.background).toBe('#08060c')
    expect(t.lineColorRgb).toEqual(V)
    expect(t.particleColor).toBe('#a685d6')
    expect(t.horizonGlowColor).toBe('#7a52b8')
    expect(t.lampGlowColor).toBe('#f3f2f8')
    expect(t.dotRimColor).toBe('#dcd2ff')
    expect(t.glowInnerColor).toBe('#e6daff')
    expect(t.glowOuterColor).toBe('#a082ff')
    expect(t.palette.body).toEqual([0.3, 0.2, 0.78])
    expect(t.palette.beam).toEqual([0.7, 0.62, 0.88])
    expect(t.palette.edgeIdle).toEqual([0.34, 0.22, 0.86])
    expect(t.palette.edgeActive).toEqual([0.62, 0.5, 1.0])
    expect(t.palette.cornerIdle).toEqual([0.52, 0.38, 0.95])
    expect(t.palette.cornerActive).toEqual([0.66, 0.54, 1.0])
    expect(t.palette.reflectionEdge).toEqual([0.32, 0.32, 0.4])
    expect(t.palette.reflectionBeam).toEqual([0.42, 0.42, 0.48])
    expect(t.palette.dust).toEqual([V[0] + 0.25, V[1] + 0.2, V[2] + 0.3])
    expect(t.palette.impact).toEqual([V[0] + 0.45, V[1] + 0.35, V[2]])
    expect(t.palette.spark).toEqual([V[0] + 0.4, V[1] + 0.3, V[2]])
    expect(t.palette.signal).toEqual(SAND)
  })

  it('is the same for every accent in the violet tint, and for the reference accent in any tint at full chroma', () => {
    for (const accent of ACCENTS) expect(buildWorldTheme(accent, 'violeta')).toEqual(VECTOR_WORLD_THEME)
    expect(buildWorldTheme(REFERENCE, 'cara')).toEqual(VECTOR_WORLD_THEME)
  })
})

describe('a world in its face colour', () => {
  const violet = VECTOR_WORLD_THEME.palette
  const roles = Object.keys(violet) as (keyof typeof violet)[]

  it('keeps every role at its lightness and turns it by the accent hue', () => {
    const turn = (accent: string) => angle(hue(linearOfHex(accent)) - hue(linearOfHex(REFERENCE)))
    for (const tint of TURNED) {
      for (const accent of ACCENTS) {
        const palette = buildWorldTheme(accent, tint).palette
        for (const role of roles) {
          // The signal is fixed; an unturned role is the approved literal itself.
          if (role === 'signal' || palette[role] === violet[role]) continue
          const before = clamp(violet[role])
          const after = palette[role]
          expect(Math.abs(oklab(after)[0] - oklab(before)[0]), `${tint} ${accent} ${role} lightness`).toBeLessThan(0.002)
          // Roles with almost no colour (the lamp, the reflections) have no hue to keep.
          if (chroma(before) > 0.02 && chroma(after) > 0.005) {
            expect(Math.abs(angle(hue(after) - hue(before) - turn(accent))), `${tint} ${accent} ${role} hue`).toBeLessThan(0.01)
          }
        }
      }
    }
  })

  it('stays inside the sRGB gamut', () => {
    for (const tint of TURNED) {
      for (const accent of ACCENTS) {
        const palette = buildWorldTheme(accent, tint).palette
        for (const role of roles) {
          // The approved literal itself (the reference accent at full chroma)
          // may pass 1 on purpose: the dust's blue, scaled down where it is used.
          if (palette[role] === violet[role]) continue
          for (const channel of palette[role]) {
            expect(channel, `${tint} ${accent} ${role}`).toBeGreaterThanOrEqual(0)
            expect(channel, `${tint} ${accent} ${role}`).toBeLessThanOrEqual(1)
          }
        }
      }
    }
  })

  it('halves the chroma in the tenue tint unless the gamut does not reach it', () => {
    for (const accent of ACCENTS) {
      const palette = buildWorldTheme(accent, 'tenue').palette
      for (const role of roles) {
        if (role === 'signal') continue
        const half = chroma(clamp(violet[role])) / 2
        const got = chroma(palette[role])
        expect(got, `${accent} ${role}`).toBeLessThanOrEqual(half + 1e-4)
        if (got < half - 1e-3) {
          // Reduced only because half the chroma is out of gamut at that hue.
          const [L] = oklab(palette[role])
          const h = hue(palette[role])
          const wanted = linearFromOklab([L, half * Math.cos(h), half * Math.sin(h)])
          expect(wanted.some((x) => x < -1e-6 || x > 1 + 1e-6), `${accent} ${role} gamut`).toBe(true)
        }
      }
    }
  })

  it('draws every role neutral for a grey accent', () => {
    const palette = buildWorldTheme('#808080', 'cara').palette
    for (const role of roles) if (role !== 'signal') expect(chroma(palette[role]), role).toBeLessThan(1e-3)
  })

  it('keeps the CONTACT signals sand in every tint', () => {
    for (const tint of ['violeta', ...TURNED] as WorldTint[]) {
      for (const accent of ACCENTS) expect(buildWorldTheme(accent, tint).palette.signal).toEqual(SAND)
    }
  })

  it('writes every colour a material or a canvas stop takes as a six-digit hex', () => {
    for (const tint of ['violeta', ...TURNED] as WorldTint[]) {
      for (const accent of ACCENTS) {
        const theme = buildWorldTheme(accent, tint)
        for (const value of [theme.particleColor, theme.horizonGlowColor, theme.lampGlowColor, theme.dotRimColor, theme.glowInnerColor, theme.glowOuterColor]) {
          expect(value).toMatch(/^#[0-9a-f]{6}$/)
        }
      }
    }
  })
})

describe('the tint in use', () => {
  it('is tenue, the tint the owner chose (D-4), when the address names none', () => {
    expect(WORLD_TINT).toBe('tenue')
  })

  it('reads ?mundos= and ignores anything else', () => {
    expect(tintFromQuery('?mundos=tenue')).toBe('tenue')
    expect(tintFromQuery('?mundos=cara')).toBe('cara')
    expect(tintFromQuery('?mundos=violeta')).toBe('violeta')
    expect(tintFromQuery('?intro=0&mundos=cara')).toBe('cara')
    expect(tintFromQuery('?mundos=rojo')).toBeNull()
    expect(tintFromQuery('?mundos=')).toBeNull()
    expect(tintFromQuery('')).toBeNull()
  })

  it('gives one theme object per accent and tint, and the violet one for the violet tint or a bad accent', () => {
    expect(worldThemeFor('products', '#c08b5a', 'violeta')).toBe(VECTOR_WORLD_THEME)
    expect(worldThemeFor('products', null, 'cara')).toBe(VECTOR_WORLD_THEME)
    expect(worldThemeFor('products', 'copper', 'cara')).toBe(VECTOR_WORLD_THEME)
    const copper = worldThemeFor('products', '#c08b5a', 'tenue')
    expect(worldThemeFor('products', '#C08B5A', 'tenue')).toBe(copper)
    expect(worldThemeFor('contact', '#c08b5a', 'tenue')).toBe(copper)
    expect(worldThemeFor('products', '#c08b5a', 'cara')).not.toBe(copper)
    expect(copper).toEqual(buildWorldTheme('#c08b5a', 'tenue'))
  })

  it('falls back to the violet for an accent that is not six hex digits', () => {
    // The content schema accepts only #rrggbb (HexColorSchema); anything else
    // that reached the scene would draw the approved violet, never NaN.
    for (const accent of ['#abc', '#b89ad9ff', 'b89ad9', '#gg0000', '']) {
      expect(worldThemeFor('products', accent, 'tenue')).toBe(VECTOR_WORLD_THEME)
    }
  })

  it('keeps the AGENTIC world in the approved violet in every tint, whatever its accent', () => {
    for (const tint of ['violeta', ...TURNED] as WorldTint[]) {
      for (const accent of ACCENTS) expect(worldThemeFor('agentic', accent, tint)).toBe(VECTOR_WORLD_THEME)
    }
  })
})
