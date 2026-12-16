// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import * as path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DetailContent } from '../../src/kernel/detailBlocks'
import type { ContentRepository } from './content.repository'
import { ContentService } from './content.service'
import { detailPrivacyIssues } from './detailPrivacy'

// The privacy rules of the detail document block in both phases (spec 025, D-5).
const clean = readFileSync('public/examples/project-1.webp') // Chromium's encoder: its sRGB profile passes
const hashA = 'a'.repeat(64)
const hashB = 'b'.repeat(64)
const src = (hash: string, thumb = false) => `/content/media/${hash}${thumb ? '-thumb' : ''}.webp`

function withEvidence(image: string, redacted?: string, thumb?: string): DetailContent {
  return {
    locale: 'en',
    faces: { security: { blocks: [{ kind: 'evidence', heading: 'Certificate', caption: 'Teaching certificate', image: { src: image, ...(thumb ? { thumb } : {}), alt: 'A certificate', width: 1600, height: 1000 }, ...(redacted ? { redacted } : {}) }] } },
  }
}

// A clean file with an EXIF chunk appended, its RIFF size fixed.
function withExif(bytes: Buffer): Buffer {
  const exif = Buffer.concat([Buffer.from('EXIF'), Buffer.from([4, 0, 0, 0, 1, 2, 3, 4])])
  const out = Buffer.concat([bytes, exif])
  out.writeUInt32LE(out.length - 8, 4)
  return out
}

let dir = ''
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true })
  vi.unstubAllEnvs()
})
const media = (files: Record<string, Buffer>) => {
  dir = mkdtempSync(path.join(tmpdir(), 'detail-media-'))
  for (const [name, bytes] of Object.entries(files)) writeFileSync(path.join(dir, name), bytes)
  return dir
}

describe('detailPrivacyIssues', () => {
  it('passes a clean image whose box is ticked for it', async () => {
    expect(await detailPrivacyIssues(withEvidence(src(hashA), src(hashA)), media({ [`${hashA}.webp`]: clean }))).toEqual([])
  })

  it('needs the box, and the box for this image', async () => {
    const folder = media({ [`${hashA}.webp`]: clean })
    expect((await detailPrivacyIssues(withEvidence(src(hashA)), folder)).map((issue) => issue.message)).toEqual([expect.stringMatching(/Confirma/)])
    expect((await detailPrivacyIssues(withEvidence(src(hashA), src(hashB)), folder)).map((issue) => issue.message)).toEqual([expect.stringMatching(/Cambiaste la imagen/)])
  })

  it('refuses an image, or its thumbnail, with metadata or missing from the library', async () => {
    const folder = media({ [`${hashA}.webp`]: withExif(clean), [`${hashB}.webp`]: clean, [`${hashB}-thumb.webp`]: withExif(clean) })
    expect((await detailPrivacyIssues(withEvidence(src(hashA), src(hashA)), folder))[0]).toMatchObject({ path: ['faces', 'security', 'blocks', 0, 'image', 'src'], message: expect.stringMatching(/EXIF.*súbela de nuevo/) })
    const [thumbIssue] = await detailPrivacyIssues(withEvidence(src(hashB), src(hashB), src(hashB, true)), folder)
    expect(thumbIssue?.path[thumbIssue.path.length - 1]).toBe('thumb')
    expect((await detailPrivacyIssues(withEvidence(src('c'.repeat(64)), src('c'.repeat(64))), folder))[0]?.message).toMatch(/no está en la biblioteca/)
  })

  it('a committed example image needs neither the box nor the file check', async () => {
    expect(await detailPrivacyIssues(withEvidence('/examples/project-1.webp'), media({}))).toEqual([])
  })
})

describe('ContentService.validate on the detail document', () => {
  it.each(['development', 'production'])('blocks missing or stale image consent in %s', async (env) => {
    vi.stubEnv('APP_ENV', env)
    const content = new ContentService({ isAvailable: () => false } as unknown as ContentRepository)
    const check = await content.validate('detail.en', withEvidence(src(hashA)))
    expect(check.ok).toBe(false)
    expect(check.errors?.map((error) => error.message)).toEqual(expect.arrayContaining([expect.stringMatching(/Confirma/)]))
    const changed = await content.validate('detail.en', withEvidence(src(hashA), src(hashB)))
    expect(changed.ok).toBe(false)
    expect(changed.errors?.map((error) => error.message)).toContainEqual(expect.stringMatching(/Cambiaste la imagen/))
  })
})
