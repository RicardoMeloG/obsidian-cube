// The detail dialog's blocks (spec 025): the evidence a face's long form
// holds, in a document of its own per language (detail.{en,es}.json, D-10),
// which the site fetches only when a detail is about to open, so the first
// view never carries it. A closed set of typed kinds, each drawn by the site:
// never free HTML or layout (spec 011 AD-01 holds for the stage).
//
// One source for both forms (§3.1): the strict union is what the admin
// renders and checks before publishing; the tolerant document drops a block
// that fails instead of the whole document, so content written by a newer
// admin, or one malformed block, never costs the other blocks and faces.
// Shape only: amounts (counts, lengths, value limits) are publish rules
// (detailRules.ts) and the renderer's defensive limits (normalizeBlocks).
import { z } from 'zod/mini'
import { MediaRefSchema } from './compositions'
import { FACE_ORDER } from './faces'
import type { FaceId } from './faces'
import { RichTextSchema } from './fields'
import budgets from './layoutBudgets.json'

const Text = z.string().check(z.minLength(1))
// The admin's label and hint for a field (spec 011, AD-04). The registry's
// metadata type depends on the schema, which a generic helper cannot name.
const label = <T extends z.ZodMiniType>(schema: T, title: string, description?: string): T =>
  (schema.clone() as z.ZodMiniType).register(z.globalRegistry, description ? { title, description } : { title }) as T

const Heading = label(Text, 'Título de la sección', 'El título de la sección en el diálogo y su entrada en el índice.')
const Caption = z.optional(label(Text, 'Pie'))
const Unit = z.optional(label(Text, 'Unidad'))
// Numbers as numbers; that they are not negative, have at most two decimals
// and stay under 10⁹ is a publish rule.
const Value = label(z.number(), 'Valor')

const FiguresSchema = z.object({
  kind: z.literal('figures'),
  heading: Heading,
  items: label(z.array(z.object({ value: label(Text, 'Cifra'), label: label(Text, 'Qué mide') })), 'Cifras', 'Solo cifras que puedas respaldar: cada una con su fuente en el guion de diseño.'),
}).clone().register(z.globalRegistry, { title: 'Cifras' })

const BarsSchema = z.object({
  kind: z.literal('bars'),
  heading: Heading,
  unit: Unit,
  items: label(z.array(z.object({ label: label(Text, 'Rótulo'), value: Value })), 'Barras'),
  highlight: z.optional(label(z.int(), 'Barra destacada (posición, desde 0)')),
  order: z.optional(label(z.enum(['value', 'given']), 'Orden', 'value: de mayor a menor; given: el orden en que las escribiste.')),
  caption: Caption,
}).clone().register(z.globalRegistry, { title: 'Barras' })

const LineSchema = z.object({
  kind: z.literal('line'),
  heading: Heading,
  unit: Unit,
  points: label(z.array(z.object({ label: label(Text, 'Rótulo'), value: Value })), 'Puntos'),
  caption: Caption,
}).clone().register(z.globalRegistry, { title: 'Línea' })

const TimelineSchema = z.object({
  kind: z.literal('timeline'),
  heading: Heading,
  items: label(z.array(z.object({ when: label(Text, 'Cuándo'), title: label(Text, 'Título'), text: label(RichTextSchema, 'Texto') })), 'Períodos'),
}).clone().register(z.globalRegistry, { title: 'Línea de tiempo' })

const StepsSchema = z.object({
  kind: z.literal('steps'),
  heading: Heading,
  items: label(z.array(z.object({ title: label(Text, 'Paso'), text: label(Text, 'Qué se hace') })), 'Pasos'),
}).clone().register(z.globalRegistry, { title: 'Pasos de un método' })

const CasesSchema = z.object({
  kind: z.literal('cases'),
  heading: Heading,
  items: label(
    z.array(z.object({
      title: label(Text, 'Caso'),
      context: label(Text, 'Contexto', 'Sector · tipo de sistema · tu rol. Nunca el cliente ni un detalle explotable.'),
      problem: label(RichTextSchema, 'Problema'),
      action: label(RichTextSchema, 'Acción'),
      result: label(RichTextSchema, 'Resultado'),
    })),
    'Casos',
  ),
}).clone().register(z.globalRegistry, { title: 'Casos' })

const EvidenceSchema = z.object({
  kind: z.literal('evidence'),
  heading: Heading,
  image: MediaRefSchema,
  caption: label(Text, 'Pie'),
  text: z.optional(label(RichTextSchema, 'Texto')),
  // The src of the image the owner confirmed as clean (§3.8): it counts only
  // while it is still the block's image.
  redacted: z.optional(Text.clone().register(z.globalRegistry, {
    title: 'Datos tapados',
    description: 'Confirmo que la imagen, su pie, su texto y su texto alternativo no muestran RUT ni otro número de identidad, firmas, nombres ni caras de terceros, ni nombres, logos o detalles confidenciales de clientes o sistemas.',
    // The admin draws a checkbox that stores the image's src (form.js, confirmImage).
    widget: 'confirm-image',
  })),
}).clone().register(z.globalRegistry, { title: 'Evidencia (imagen)' })

const TextSchema = z.object({
  kind: z.literal('text'),
  heading: Heading,
  body: label(RichTextSchema, 'Texto'),
}).clone().register(z.globalRegistry, { title: 'Texto' })

export const DetailBlockSchema = z
  .discriminatedUnion('kind', [FiguresSchema, BarsSchema, LineSchema, TimelineSchema, StepsSchema, CasesSchema, EvidenceSchema, TextSchema])
  .clone().register(z.globalRegistry, { title: 'Tipo de bloque' })

export type DetailBlock = z.infer<typeof DetailBlockSchema>
export type BlockKind = DetailBlock['kind']
export const BLOCK_KINDS: BlockKind[] = ['figures', 'bars', 'line', 'timeline', 'steps', 'cases', 'evidence', 'text']

// The face names as the admin shows them.
const FACE_TITLES: Record<FaceId, string> = { agentic: 'AGÉNTICO', products: 'PRODUCTOS', systems: 'SISTEMAS', security: 'SEGURIDAD', research: 'INVESTIGACIÓN', contact: 'CONTACTO' }

const facesOf = <T extends z.ZodMiniType>(face: (id: FaceId) => T) =>
  z.object(Object.fromEntries(FACE_ORDER.map((id) => [id, face(id)])) as Record<FaceId, T>)

const Locale = z.enum(['en', 'es']).clone().register(z.globalRegistry, { title: 'Idioma', widget: 'fixed' })

// The strict document: the admin's form and its check before publishing.
export const DetailContentSchema = z
  .object({
    locale: Locale,
    faces: facesOf((id) => z.optional(z.object({ blocks: label(z.array(DetailBlockSchema), 'Bloques') }).clone().register(z.globalRegistry, { title: FACE_TITLES[id] }))).clone().register(z.globalRegistry, { title: 'Caras' }),
  })
  .clone().register(z.globalRegistry, { title: 'Detalle de las caras (bloques)' })

export type DetailContent = z.infer<typeof DetailContentSchema>

// The tolerant document the site and the build read: a block, or a whole
// face, that fails becomes a dropped entry instead of failing the document.
const TolerantDetailSchema = z.object({
  locale: z.enum(['en', 'es']),
  faces: facesOf(() => z.catch(z.optional(z.object({ blocks: z.array(z.catch(z.nullable(DetailBlockSchema), null)) })), undefined)),
})

/** Parses a published detail document, dropping each block or face that does
 *  not match; null when the document itself is not one. */
export function parseDetailContent(raw: unknown): DetailContent | null {
  const parsed = TolerantDetailSchema.safeParse(raw)
  if (!parsed.success) return null
  const faces: DetailContent['faces'] = {}
  for (const id of FACE_ORDER) {
    const face = parsed.data.faces[id]
    if (face) faces[id] = { blocks: face.blocks.filter((block): block is DetailBlock => block !== null) }
  }
  return { locale: parsed.data.locale, faces }
}

type Limits = { min?: number; max: number }
export type KindBudget = { chars: Record<string, number>; counts: Record<string, Limits> }
export const BLOCK_BUDGETS = budgets.blocks as unknown as { maxBlocks: number; heading: number; kinds: Record<BlockKind, KindBudget> }

// The list a kind draws from, and the fewest entries it can still draw: a line
// needs two points; every other list one (§3.1, defensive rendering).
const LISTS: Partial<Record<BlockKind, { key: 'items' | 'points'; drawable: number }>> = {
  figures: { key: 'items', drawable: 1 },
  bars: { key: 'items', drawable: 1 },
  line: { key: 'points', drawable: 2 },
  timeline: { key: 'items', drawable: 1 },
  steps: { key: 'items', drawable: 1 },
  cases: { key: 'items', drawable: 1 },
}

const safeValue = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0)

/** The blocks as the renderer and the machine text use them, never trusting
 *  the publish rules alone (a stale document, an older admin): at most twelve;
 *  lists cut to their maximum; a block that cannot draw skipped; negative or
 *  non-finite values as zero; a highlight outside the items ignored. */
export function normalizeBlocks(blocks: readonly DetailBlock[] | undefined): DetailBlock[] {
  const out: DetailBlock[] = []
  for (const block of (blocks ?? []).slice(0, BLOCK_BUDGETS.maxBlocks)) {
    const list = LISTS[block.kind]
    if (!list) {
      out.push(block)
      continue
    }
    const max = BLOCK_BUDGETS.kinds[block.kind].counts[list.key]?.max ?? Infinity
    const entries = ((block as Record<string, unknown>)[list.key] as unknown[]).slice(0, max)
    if (entries.length < list.drawable) continue
    if (block.kind === 'bars' || block.kind === 'line') {
      const values = (entries as { label: string; value: number }[]).map((entry) => ({ ...entry, value: safeValue(entry.value) }))
      if (block.kind === 'line') out.push({ ...block, points: values })
      else {
        const highlight = Number.isInteger(block.highlight) && block.highlight! >= 0 && block.highlight! < values.length ? block.highlight : undefined
        out.push({ ...block, items: values, highlight })
      }
    } else out.push({ ...block, [list.key]: entries } as DetailBlock)
  }
  return out
}

/** The blocks of one face in a detail document, ready to draw. */
export function faceBlocks(content: DetailContent | null | undefined, face: FaceId): DetailBlock[] {
  return normalizeBlocks(content?.faces[face]?.blocks)
}
