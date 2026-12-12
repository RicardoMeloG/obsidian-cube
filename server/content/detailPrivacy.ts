import { promises as fs } from 'node:fs'
import * as path from 'node:path'
import type { DetailContent } from '../../src/kernel/detailBlocks'
import { evidenceIssues } from '../../src/kernel/detailRules'
import { FACE_ORDER } from '../../src/kernel/faces'
import type { Issue } from '../../src/kernel/publishRules'
import { inspectWebp } from '../media/webp'

const OWNER_MEDIA = '/content/media/'

// The privacy rules of the detail document (spec 025, §3.8, D-5): they block
// the publish in both phases, development included, because they guard
// personal data, not a layout budget.
// - The «datos tapados» box, ticked for the very image the block shows.
// - Every image a block references, and its thumbnail, passes the chunk check:
//   files uploaded before it was never parsed.
export async function detailPrivacyIssues(content: DetailContent, mediaDir: string): Promise<Issue[]> {
  const issues = evidenceIssues(content)
  for (const id of FACE_ORDER) {
    const blocks = content.faces[id]?.blocks ?? []
    for (const [index, block] of blocks.entries()) {
      if (block.kind !== 'evidence') continue
      for (const [field, src] of [['src', block.image.src], ['thumb', block.image.thumb]] as const) {
        if (!src?.startsWith(OWNER_MEDIA)) continue
        const at = ['faces', id, 'blocks', index, 'image', field]
        // The name comes from the schema's pattern (a hash and .webp), never a path.
        const bytes = await fs.readFile(path.join(mediaDir, path.basename(src))).catch(() => null)
        if (!bytes) {
          issues.push({ path: at, message: 'La imagen no está en la biblioteca del admin: súbela de nuevo.' })
          continue
        }
        const checked = inspectWebp(bytes)
        if (!checked.ok) issues.push({ path: at, message: `La imagen ${checked.reason}: súbela de nuevo desde el admin.` })
      }
    }
  }
  return issues
}
