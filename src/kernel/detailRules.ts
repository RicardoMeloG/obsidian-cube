// Publish rules of the detail document (spec 025, §3.1 and §3.8). Two sets:
// - detailRuleIssues: the layout budgets, counts and values, warnings or
//   blocking by APP_ENV like every other publish rule;
// - evidenceIssues: the «datos tapados» box, a privacy rule that blocks in
//   both phases (D-5), which the content service runs apart.
import { EXAMPLE_MEDIA_PREFIX } from './compositions'
import { BLOCK_BUDGETS } from './detailBlocks'
import type { DetailBlock, DetailContent } from './detailBlocks'
import { FACE_ORDER } from './faces'
import { slotValues, visibleLength } from './publishRules'
import type { Issue } from './publishRules'

const MAX_VALUE = 1e9
// Compared as the owner wrote it: a decimal the JSON carries exactly round-trips through toFixed(2).
const twoDecimals = (value: number) => Number(value.toFixed(2)) === value

function blockIssues(block: DetailBlock, at: (...path: (string | number)[]) => Issue['path']): Issue[] {
  const issues: Issue[] = []
  const tooLong = (path: Issue['path'], value: string, max: number) => {
    const length = visibleLength(value)
    if (length > max) issues.push({ path, message: `Máximo ${max} caracteres (tiene ${length}).` })
  }
  tooLong(at('heading'), block.heading, BLOCK_BUDGETS.heading)
  const budget = BLOCK_BUDGETS.kinds[block.kind]
  for (const [slot, max] of Object.entries(budget.chars)) {
    for (const { path, value } of slotValues(block, slot)) if (typeof value === 'string') tooLong(at(...path), value, max)
  }
  for (const [slot, limits] of Object.entries(budget.counts)) {
    for (const { path, value } of slotValues(block, slot)) {
      if (!Array.isArray(value)) continue
      if (limits.min !== undefined && value.length < limits.min) issues.push({ path: at(...path), message: `Mínimo ${limits.min} elementos.` })
      if (value.length > limits.max) issues.push({ path: at(...path), message: `Máximo ${limits.max} elementos.` })
    }
  }
  if (block.kind === 'bars' || block.kind === 'line') {
    const key = block.kind === 'bars' ? 'items' : 'points'
    const entries = block.kind === 'bars' ? block.items : block.points
    entries.forEach((entry, index) => {
      const path = at(key, index, 'value')
      if (!Number.isFinite(entry.value) || entry.value < 0) issues.push({ path, message: 'El valor no puede ser negativo.' })
      else if (entry.value >= MAX_VALUE) issues.push({ path, message: 'El valor debe ser menor que mil millones.' })
      else if (!twoDecimals(entry.value)) issues.push({ path, message: 'Usa como máximo dos decimales: el gráfico no muestra más.' })
    })
  }
  if (block.kind === 'bars' && block.highlight !== undefined && (block.highlight < 0 || block.highlight >= block.items.length)) {
    issues.push({ path: at('highlight'), message: `La barra destacada debe ser una posición entre 0 y ${block.items.length - 1}.` })
  }
  return issues
}

/** The detail document's layout budgets, counts and values (warnings in development). */
export function detailRuleIssues(content: DetailContent): Issue[] {
  const issues: Issue[] = []
  for (const id of FACE_ORDER) {
    const blocks = content.faces[id]?.blocks ?? []
    const at = (...path: (string | number)[]) => ['faces', id, 'blocks', ...path]
    if (blocks.length > BLOCK_BUDGETS.maxBlocks) issues.push({ path: at(), message: `Máximo ${BLOCK_BUDGETS.maxBlocks} bloques por cara.` })
    blocks.forEach((block, index) => issues.push(...blockIssues(block, (...path) => at(index, ...path))))
  }
  if (JSON.stringify(content).includes(`"${EXAMPLE_MEDIA_PREFIX}`)) {
    issues.push({ path: [], message: 'Reemplaza las imágenes de ejemplo por imágenes subidas desde el admin.' })
  }
  return issues
}

/** The «datos tapados» box (§3.8, D-5): every evidence image outside the
 *  committed examples needs the box ticked for that very image. The rule looks
 *  at nothing in the image: it makes the owner look. Blocks in both phases. */
export function evidenceIssues(content: DetailContent): Issue[] {
  const issues: Issue[] = []
  for (const id of FACE_ORDER) {
    content.faces[id]?.blocks.forEach((block, index) => {
      if (block.kind !== 'evidence' || block.image.src.startsWith(EXAMPLE_MEDIA_PREFIX)) return
      if (block.redacted !== block.image.src) {
        issues.push({
          path: ['faces', id, 'blocks', index, 'redacted'],
          message: block.redacted ? 'Cambiaste la imagen: confirma de nuevo que tiene los datos tapados.' : 'Confirma que la imagen tiene los datos tapados antes de publicar.',
        })
      }
    })
  }
  return issues
}
