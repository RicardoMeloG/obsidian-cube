// Single source of truth for every vector world: colour, density, point size,
// opacity, atmospheric depth fade. Worlds may override locally for design
// reasons but start from these tokens.
//
// Colour (spec 023): every colour role is written once, in the approved violet
// ("violeta propio"). A world takes its face's colour by turning each role's
// hue in OKLCH from that violet to the face accent's hue, at the same
// lightness, so a copper or a sea green world sits at the same light level as
// the violet one; the tint (below) says how much of the face's colour it takes.
// The background, the cube, its lights and the interface keep their own tokens.

import type { FaceId } from '@/kernel/faces'

type Rgb = readonly [number, number, number]

// The hue the roles below are written in: AGENTIC's approved accent. AGENTIC's
// world is this violet in every tint: it is the reference and the site's
// premium anchor (dt-51), and it does not depend on the accent typed in the admin.
const REFERENCE_ACCENT = '#b89ad9'
const REFERENCE_FACE: FaceId = 'agentic'

// Each role in the violet. `linear`: the code uses the triple as linear RGB
// (vertex colours, uniforms, `new Color(r, g, b)`); `srgb`: an sRGB colour
// (a hex for a material or a canvas gradient stop).
const ROLES = {
  // The plexus and every world's line work.
  line: { linear: [0x7a / 255, 0x52 / 255, 0xb8 / 255] },
  particle: { srgb: [0xa6 / 255, 0x85 / 255, 0xd6 / 255] },
  horizon: { srgb: [0x7a / 255, 0x52 / 255, 0xb8 / 255] },
  lamp: { srgb: [0xf3 / 255, 0xf2 / 255, 0xf8 / 255] },
  // Point and glow sprites.
  dotRim: { srgb: [220 / 255, 210 / 255, 255 / 255] },
  glowInner: { srgb: [230 / 255, 218 / 255, 255 / 255] },
  glowOuter: { srgb: [160 / 255, 130 / 255, 255 / 255] },
  // PRODUCTS: the boxes, their edges, corners, the beam, the dust, the floor's reflection.
  body: { linear: [0.3, 0.2, 0.78] },
  beam: { linear: [0.7, 0.62, 0.88] },
  edgeIdle: { linear: [0.34, 0.22, 0.86] },
  edgeActive: { linear: [0.62, 0.5, 1.0] },
  cornerIdle: { linear: [0.52, 0.38, 0.95] },
  cornerActive: { linear: [0.66, 0.54, 1.0] },
  // The line colour lifted; its blue passes 1 on purpose: each grain scales it
  // by a brightness of 0.65 or less.
  dust: { linear: [0x7a / 255 + 0.25, 0x52 / 255 + 0.2, 0xb8 / 255 + 0.3] },
  reflectionEdge: { linear: [0.32, 0.32, 0.4] },
  reflectionBeam: { linear: [0.42, 0.42, 0.48] },
  // SECURITY: an arrow's impact flash and its sparks.
  impact: { linear: [0x7a / 255 + 0.45, 0x52 / 255 + 0.35, 0xb8 / 255] },
  spark: { linear: [0x7a / 255 + 0.4, 0x52 / 255 + 0.3, 0xb8 / 255] },
  // CONTACT: the signals that travel the network. Sand, CONTACT's own colour,
  // in every tint: it is not turned with the rest (turned, it would go cyan).
  signal: { linear: [0xf0 / 255, 0xd2 / 255, 0xb4 / 255], fixed: true },
} as const satisfies Record<string, { linear: Rgb; fixed?: boolean } | { srgb: Rgb }>

type RoleName = keyof typeof ROLES

// How a world takes its face's colour. `violeta`: every world in the violet,
// as before. `cara`: the face's hue at the violet's lightness and chroma.
// `tenue`: the face's hue at half the chroma.
export type WorldTint = 'violeta' | 'cara' | 'tenue'
const TINTS: readonly WorldTint[] = ['violeta', 'cara', 'tenue']
const CHROMA: Record<WorldTint, number> = { violeta: 1, cara: 1, tenue: 0.5 }

// The owner's choice (spec 023, D-4, 2026-12-02): every face's world at half
// the chroma of its accent's hue; AGENTIC's stays the approved violet.
const CHOSEN_TINT: WorldTint = 'tenue'

// `?mundos=violeta|cara|tenue` overrides the choice for the page's whole visit,
// in development builds only, to compare the three. Anything else is ignored.
// It is read once, when this module loads; the site then drops it from the
// address (faceUrl.ts keeps only DEV_TOOL_PARAMS), so a reload goes back to
// the chosen tint unless `mundos` is typed again.
export function tintFromQuery(search: string): WorldTint | null {
  const requested = new URLSearchParams(search).get('mundos')
  return TINTS.find((tint) => tint === requested) ?? null
}

export const WORLD_TINT: WorldTint =
  (import.meta.env.DEV && typeof location !== 'undefined' ? tintFromQuery(location.search) : null) ?? CHOSEN_TINT

const decode = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
const encode = (x: number) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)

function toOklab([r, g, b]: Rgb): Rgb {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function fromOklab([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

const hexToLinear = (hex: string): Rgb => [1, 3, 5].map((i) => decode(parseInt(hex.slice(i, i + 2), 16) / 255)) as unknown as Rgb

// The hue of an accent in OKLCH, or null for a grey (no hue to take).
function hueOf(hex: string) {
  const [, a, b] = toOklab(hexToLinear(hex))
  return Math.hypot(a, b) < 1e-4 ? null : Math.atan2(b, a)
}

const REFERENCE_HUE = hueOf(REFERENCE_ACCENT) as number

// Turns a linear colour's hue by `turn` and scales its chroma, at the same
// lightness. Out of gamut, the chroma comes down at the same hue (clipping a
// channel would shift the hue).
function retint(rgb: Rgb, turn: number | null, chroma: number): Rgb {
  if (turn === 0 && chroma === 1) return rgb
  const [L, a, b] = toOklab(rgb.map((x) => Math.min(1, Math.max(0, x))) as unknown as Rgb)
  const hue = Math.atan2(b, a) + (turn ?? 0)
  const target = turn === null ? 0 : Math.hypot(a, b) * chroma
  const at = (c: number) => fromOklab([L, c * Math.cos(hue), c * Math.sin(hue)])
  const inGamut = (c: number) => at(c).every((x) => x >= -1e-6 && x <= 1 + 1e-6)
  let fit = target
  if (!inGamut(fit)) {
    let lo = 0
    let hi = target
    for (let i = 0; i < 24; i += 1) {
      const mid = (lo + hi) / 2
      if (inGamut(mid)) lo = mid
      else hi = mid
    }
    fit = lo
  }
  return at(fit).map((x) => Math.min(1, Math.max(0, x))) as unknown as Rgb
}

const toHex = (linear: Rgb) => '#' + linear.map((x) => Math.round(encode(x) * 255).toString(16).padStart(2, '0')).join('')

function roleColor(role: { linear: Rgb; fixed?: boolean } | { srgb: Rgb }, turn: number | null, chroma: number): Rgb {
  if ('fixed' in role && role.fixed) return role.linear
  if ('linear' in role) return retint(role.linear, turn, chroma)
  return retint(role.srgb.map(decode) as unknown as Rgb, turn, chroma)
}

// `accent` must be a #rrggbb colour: the visual content schema accepts only
// that (HexColorSchema), and worldThemeFor, the scene's way in, gives the
// violet for anything else. Called directly with another string, the hue is NaN.
export function buildWorldTheme(accent: string, tint: WorldTint) {
  const hue = tint === 'violeta' ? REFERENCE_HUE : hueOf(accent)
  const turn = hue === null ? null : hue - REFERENCE_HUE
  const chroma = CHROMA[tint]
  const palette = Object.fromEntries(
    Object.entries(ROLES).map(([name, role]) => [name, roleColor(role, turn, chroma)]),
  ) as Record<RoleName, Rgb>
  // The sRGB roles as hex, for materials and canvas stops.
  const hex = (name: RoleName) => toHex(palette[name])
  return {
    background: '#08060c',
    palette,
    lineColorRgb: palette.line,
    particleColor: hex('particle'),
    horizonGlowColor: hex('horizon'),
    lampGlowColor: hex('lamp'),
    dotRimColor: hex('dotRim'),
    glowInnerColor: hex('glowInner'),
    glowOuterColor: hex('glowOuter'),

    // Density / scale
    pointSizeFactor: 30.0,
    pointAlphaBase: 0.32,
    pointAlphaCrest: 0.42,
    lineGlobalIntensity: 0.6,

    // Atmospheric depth fade, the same in every world.
    depthFadeNear: 4.0,
    depthFadeFar: 20.0,

    // Crest boost, for height-driven highlights.
    crestBoostLow: -0.2,
    crestBoostHigh: 0.85,
  }
}

// The violet theme: dev previews, and any world drawn outside a face.
export const VECTOR_WORLD_THEME = buildWorldTheme(REFERENCE_ACCENT, 'violeta')
export type VectorWorldTheme = ReturnType<typeof buildWorldTheme>

// The theme a face's world is drawn with. One object per accent and tint, so
// the embedded world and the art mode share it, a remount reuses it, and a
// world rebuilds its materials only when its colour really changes (in the
// violet tint never: every face gives the same theme).
const themes = new Map<string, VectorWorldTheme>()
export function worldThemeFor(face: FaceId | null | undefined, accent: string | null | undefined, tint: WorldTint = WORLD_TINT): VectorWorldTheme {
  if (tint === 'violeta' || face === REFERENCE_FACE || !accent || !/^#[0-9a-f]{6}$/i.test(accent)) return VECTOR_WORLD_THEME
  const key = `${tint}:${accent.toLowerCase()}`
  let theme = themes.get(key)
  if (!theme) {
    theme = buildWorldTheme(accent, tint)
    themes.set(key, theme)
  }
  return theme
}
