import { readFileSync } from 'node:fs'
import * as path from 'node:path'
import { contrastRatio, MARK_CONTRAST } from '../../src/kernel/contrast'
import { FACE_ORDER } from '../../src/kernel/faces'
import type { Issue } from '../../src/kernel/publishRules'
import type { VisualContent } from '../../src/kernel/visualContent'

// The detail dialog's surface, from the tokens (spec 025, §3.6): the light end
// of its gradient, where a chart's marks have the least contrast. Read from
// tokens.css, the single source, so no colour is written here (check:tokens).
const TOKENS = path.resolve(process.cwd(), 'src', 'styles', 'tokens.css')
const SURFACE_TOKEN = '--color-night-800'

export function dialogSurface(css: string): string | null {
  return new RegExp(`${SURFACE_TOKEN}:\\s*([^;]+);`).exec(css)?.[1].trim() ?? null
}

let cached: string | undefined
const tokens = () => (cached ??= readFileSync(TOKENS, 'utf8'))
const contextGray = () => /--color-chart-context:\s*(#[0-9a-f]{6});/i.exec(tokens())?.[1]

// Perceptual distance on the 0–100 OKLab scale used for the palette audit.
// Keep the admin independent of the scene and its browser-only imports.
function toOklab(hex: string) {
  const [r, g, b] = [1, 3, 5].map((offset) => {
    const c = parseInt(hex.slice(offset, offset + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

export function accentDistance(accent: string, context: string): number {
  const gray = toOklab(context)
  return 100 * Math.hypot(...toOklab(accent).map((value, i) => value - gray[i]))
}

// A warning, not a refusal: the charts already fall back to the site's violet
// when a face's accent is under 3:1 against the surface; the owner learns why.
export function accentIssues(visual: VisualContent, against: string | null = dialogSurface(tokens())): Issue[] {
  if (!against) return []
  const issues: Issue[] = []
  const gray = contextGray()
  for (const id of FACE_ORDER) {
    const accent = visual.faces[id]?.accent
    const ratio = accent ? contrastRatio(accent, against) : null
    if (ratio !== null && ratio < MARK_CONTRAST) {
      issues.push({ path: ['faces', id, 'accent'], message: `Este acento tiene ${ratio.toFixed(1)}:1 de contraste con el diálogo (mínimo ${MARK_CONTRAST}:1): sus gráficos se dibujarán en el violeta del sitio.` })
    } else if (gray && accent && accentDistance(accent, gray) < 15) {
      issues.push({ path: ['faces', id, 'accent'], message: 'El acento se parece al gris de las barras de contexto (ΔE inferior a 15). Elige otro color para distinguir mejor la barra destacada.' })
    }
  }
  return issues
}
