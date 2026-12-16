// WCAG contrast between two colours written as `#rrggbb` or `rgb(r g b)`, the
// two forms the tokens and the accents use. Pure; the charts' accent fallback
// (spec 025, §3.6) and the admin's accent warning share it.
function channels(color: string): [number, number, number] | null {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color.trim())
  if (hex) return [parseInt(hex[1], 16), parseInt(hex[2], 16), parseInt(hex[3], 16)]
  const rgb = /^rgb\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*\)$/i.exec(color.trim())
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null
}

function luminance([r, g, b]: [number, number, number]): number {
  const linear = (value: number) => {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

/** The contrast ratio, 1 to 21; null when either colour cannot be read. */
export function contrastRatio(a: string, b: string): number | null {
  const first = channels(a)
  const second = channels(b)
  if (!first || !second) return null
  const [light, dark] = [luminance(first), luminance(second)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

// Marks of a chart need 3:1 against the surface they sit on (WCAG 1.4.11).
export const MARK_CONTRAST = 3
