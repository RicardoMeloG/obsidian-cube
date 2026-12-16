import { describe, expect, it } from 'vitest'
import fixture from '../../scripts/checks/fixtures/detail-blocks.json'
import exampleEn from '../../public/content/detail.example.en.json'
import exampleEs from '../../public/content/detail.example.es.json'
import { BLOCK_BUDGETS, BLOCK_KINDS, DetailContentSchema, faceBlocks, normalizeBlocks, parseDetailContent } from './detailBlocks'
import type { DetailBlock, DetailContent } from './detailBlocks'
import { detailRuleIssues, evidenceIssues } from './detailRules'
import { slotValues, visibleLength } from './publishRules'

// The detail dialog's blocks (spec 025): one source for the strict and the
// tolerant forms, the publish rules, the evidence box and the renderer's
// defensive limits.
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const withBlocks = (blocks: unknown[]): DetailContent => ({ locale: 'es', faces: { security: { blocks: blocks as DetailBlock[] } } })
const text = (n: number) => 'x'.repeat(n)

describe('the detail document', () => {
  it('the committed examples carry no blocks, so no face ever inherits example evidence', () => {
    for (const example of [exampleEn, exampleEs]) {
      const parsed = DetailContentSchema.parse(example)
      expect(Object.keys(parsed.faces)).toHaveLength(0)
    }
  })

  for (const locale of ['en', 'es'] as const) {
    it(`the ${locale} fixture is valid in both forms, and both read it the same`, () => {
      const strict = DetailContentSchema.parse(fixture[locale])
      expect(parseDetailContent(fixture[locale])).toEqual(strict)
      // Within every budget; its images are the committed examples, which owner content may not use.
      expect(detailRuleIssues(strict).map((issue) => issue.message)).toEqual(['Reemplaza las imágenes de ejemplo por imágenes subidas desde el admin.'])
      expect(evidenceIssues(strict)).toEqual([]) // and which need no box
    })

    it(`the ${locale} fixture reaches every budget: twelve blocks, every kind, every list at its maximum, every text at its length`, () => {
      const blocks = DetailContentSchema.parse(fixture[locale]).faces.security!.blocks
      expect(blocks).toHaveLength(BLOCK_BUDGETS.maxBlocks)
      expect(new Set(blocks.map((block) => block.kind))).toEqual(new Set(BLOCK_KINDS))
      for (const kind of BLOCK_KINDS) {
        const budget = BLOCK_BUDGETS.kinds[kind]
        const ofKind = blocks.filter((block) => block.kind === kind)
        for (const [slot, max] of Object.entries(budget.chars)) {
          const lengths = ofKind.flatMap((block) => slotValues(block, slot).map(({ value }) => visibleLength(String(value))))
          expect(Math.max(...lengths), `${kind} ${slot}`).toBe(max)
        }
        for (const [slot, limits] of Object.entries(budget.counts)) {
          const counts = ofKind.flatMap((block) => slotValues(block, slot).map(({ value }) => (value as unknown[]).length))
          expect(Math.max(...counts), `${kind} ${slot}`).toBe(limits.max)
        }
      }
      expect(Math.max(...blocks.map((block) => block.heading.length))).toBe(BLOCK_BUDGETS.heading)
    })
  }
})

describe('one bad block never costs the document (§3.1)', () => {
  const good = { kind: 'text', heading: 'Bien', body: 'Un párrafo.' }

  it('the tolerant form drops a block of an unknown kind and a malformed one, and keeps the rest', () => {
    const raw = { locale: 'es', faces: { security: { blocks: [good, { kind: 'gauge', heading: 'Nuevo' }, { kind: 'bars', heading: 'Sin barras' }, good] }, agentic: { blocks: [good] } } }
    const parsed = parseDetailContent(raw)
    expect(parsed?.faces.security?.blocks).toEqual([good, good])
    expect(parsed?.faces.agentic?.blocks).toEqual([good])
    expect(DetailContentSchema.safeParse(raw).success).toBe(false) // the admin refuses it
  })

  it('a malformed face is dropped on its own; something that is not a document gives null', () => {
    const parsed = parseDetailContent({ locale: 'en', faces: { security: { blocks: 'none' }, research: { blocks: [good] } } })
    expect(parsed?.faces.security).toBeUndefined()
    expect(parsed?.faces.research?.blocks).toHaveLength(1)
    expect(parseDetailContent({ faces: {} })).toBeNull()
    expect(parseDetailContent('<html>')).toBeNull()
  })
})

describe('the renderer never trusts the publish rules alone (§3.1)', () => {
  it('keeps at most twelve blocks', () => {
    const blocks = Array.from({ length: 15 }, (_, i) => ({ kind: 'text', heading: `B${i}`, body: 'x' })) as DetailBlock[]
    expect(normalizeBlocks(blocks)).toHaveLength(12)
  })

  it('cuts every list to its maximum and skips a block that cannot draw', () => {
    const bars = { kind: 'bars', heading: 'B', items: Array.from({ length: 11 }, (_, i) => ({ label: `L${i}`, value: i })) }
    const lonePoint = { kind: 'line', heading: 'L', points: [{ label: 'a', value: 1 }] }
    const twoPoints = { kind: 'line', heading: 'L2', points: [{ label: 'a', value: 1 }, { label: 'b', value: 2 }] }
    const empty = { kind: 'steps', heading: 'S', items: [] }
    const out = normalizeBlocks([bars, lonePoint, twoPoints, empty] as DetailBlock[])
    expect(out.map((block) => block.heading)).toEqual(['B', 'L2'])
    expect((out[0] as Extract<DetailBlock, { kind: 'bars' }>).items).toHaveLength(8)
  })

  it('draws negative and non-finite values as zero and ignores a highlight outside the items', () => {
    const bars = { kind: 'bars', heading: 'B', items: [{ label: 'a', value: -3 }, { label: 'b', value: Number.NaN }, { label: 'c', value: 2 }], highlight: 5 }
    const [out] = normalizeBlocks([bars] as DetailBlock[]) as Extract<DetailBlock, { kind: 'bars' }>[]
    expect(out.items.map((item) => item.value)).toEqual([0, 0, 2])
    expect(out.highlight).toBeUndefined()
    const kept = normalizeBlocks([{ ...bars, highlight: 1 }] as DetailBlock[])[0] as Extract<DetailBlock, { kind: 'bars' }>
    expect(kept.highlight).toBe(1)
  })

  it('one bar, or all at zero, still draws', () => {
    expect(normalizeBlocks([{ kind: 'bars', heading: 'B', items: [{ label: 'a', value: 0 }] }] as DetailBlock[])).toHaveLength(1)
  })

  it('a face without blocks, or no document, gives none', () => {
    expect(faceBlocks(null, 'security')).toEqual([])
    expect(faceBlocks(withBlocks([]), 'agentic')).toEqual([])
  })
})

describe('the publish rules of the blocks', () => {
  const messages = (content: DetailContent) => detailRuleIssues(content).map((issue) => `${issue.path.join('.')}: ${issue.message}`)

  it('bounds the heading, each kind\'s texts and lists, and the number of blocks', () => {
    const tooMany = Array.from({ length: 13 }, () => ({ kind: 'text', heading: 'T', body: 'x' }))
    expect(messages(withBlocks(tooMany))).toContain('faces.security.blocks: Máximo 12 bloques por cara.')
    const long = [{ kind: 'steps', heading: text(33), items: [{ title: text(33), text: 'a' }, { title: 'b', text: 'b' }] }]
    const found = messages(withBlocks(long))
    expect(found).toContain('faces.security.blocks.0.heading: Máximo 32 caracteres (tiene 33).')
    expect(found).toContain('faces.security.blocks.0.items.0.title: Máximo 32 caracteres (tiene 33).')
    expect(found).toContain('faces.security.blocks.0.items: Mínimo 3 elementos.')
  })

  it('counts rich text by its visible characters', () => {
    const block = { kind: 'text', heading: 'T', body: `<strong>${text(450)}</strong>${text(450)}` }
    expect(messages(withBlocks([block]))).toEqual([])
  })

  it('refuses negative values, more than two decimals, values from 10⁹ and a highlight outside the items', () => {
    const bars = { kind: 'bars', heading: 'B', items: [{ label: 'a', value: -1 }, { label: 'b', value: 1.234 }, { label: 'c', value: 1e9 }, { label: 'd', value: 999999999.99 }], highlight: 4 }
    expect(messages(withBlocks([bars]))).toEqual([
      'faces.security.blocks.0.items.0.value: El valor no puede ser negativo.',
      'faces.security.blocks.0.items.1.value: Usa como máximo dos decimales: el gráfico no muestra más.',
      'faces.security.blocks.0.items.2.value: El valor debe ser menor que mil millones.',
      'faces.security.blocks.0.highlight: La barra destacada debe ser una posición entre 0 y 3.',
    ])
  })

  it('refuses the example images in owner content', () => {
    const owner = clone(fixture.es) as unknown as DetailContent
    expect(messages(owner)).toContain(': Reemplaza las imágenes de ejemplo por imágenes subidas desde el admin.')
    const uploaded = JSON.parse(JSON.stringify(owner).replaceAll('/examples/project-1-thumb.webp', `/content/media/${'c'.repeat(64)}-thumb.webp`).replaceAll(/\/examples\/project-\d(-thumb)?\.webp/g, `/content/media/${'c'.repeat(64)}.webp`)) as DetailContent
    expect(messages(uploaded)).toEqual([])
  })
})

describe('the «datos tapados» box (§3.8, D-5)', () => {
  const src = `/content/media/${'a'.repeat(64)}.webp`
  const evidence = (redacted?: string, image = src) => ({ kind: 'evidence', heading: 'E', caption: 'Pie', image: { src: image, alt: 'Certificado', width: 800, height: 600 }, ...(redacted ? { redacted } : {}) })

  it('an owner image needs the box ticked for that very image', () => {
    expect(evidenceIssues(withBlocks([evidence()]))[0]?.message).toMatch(/Confirma/)
    expect(evidenceIssues(withBlocks([evidence(`/content/media/${'b'.repeat(64)}.webp`)]))[0]?.message).toMatch(/Cambiaste la imagen/)
    expect(evidenceIssues(withBlocks([evidence(src)]))).toEqual([])
  })

  it('a committed example image needs no box', () => {
    expect(evidenceIssues(withBlocks([evidence(undefined, '/examples/project-1.webp')]))).toEqual([])
  })
})
