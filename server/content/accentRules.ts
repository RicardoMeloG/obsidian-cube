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

let cached: string | null | undefined
const surface = () => (cached === undefined ? (cached = dialogSurface(readFileSync(TOKENS, 'utf8'))) : cached)

// A warning, not a refusal: the charts already fall back to the site's violet
// when a face's accent is under 3:1 against the surface; the owner learns why.
export function accentIssues(visual: VisualContent, against: string | null = surface()): Issue[] {
  if (!against) return []
  const issues: Issue[] = []
  for (const id of FACE_ORDER) {
    const accent = visual.faces[id]?.accent
    const ratio = accent ? contrastRatio(accent, against) : null
    if (ratio !== null && ratio < MARK_CONTRAST) {
      issues.push({ path: ['faces', id, 'accent'], message: `Este acento tiene ${ratio.toFixed(1)}:1 de contraste con el diálogo (mínimo ${MARK_CONTRAST}:1): sus gráficos se dibujarán en el violeta del sitio.` })
    }
  }
  return issues
}
