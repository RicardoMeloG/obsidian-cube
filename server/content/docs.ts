import { z } from 'zod'
import type { ZodMiniType } from 'zod/mini'
import { DetailContentSchema } from '../../src/kernel/detailBlocks'
import type { DetailContent } from '../../src/kernel/detailBlocks'
import { detailRuleIssues } from '../../src/kernel/detailRules'
import { ProfileContentSchema, profileRuleIssues } from '../../src/kernel/profileContent'
import type { ProfileContent } from '../../src/kernel/profileContent'
import { publishRuleIssues } from '../../src/kernel/publishRules'
import type { Issue } from '../../src/kernel/publishRules'
import { SiteContentSchema } from '../../src/kernel/siteContent'
import type { SiteContent } from '../../src/kernel/siteContent'
import { VisualContentSchema } from '../../src/kernel/visualContent'
import type { VisualContent } from '../../src/kernel/visualContent'
import { accentIssues } from './accentRules'
import { detailPrivacyIssues } from './detailPrivacy'

// The editable documents. Each maps to the kernel schema the frontend
// renders with (the profile: the build, for the layer for machines; ADR 009),
// its publish rules (layout budgets, links, no placeholders; blocking
// or warning by APP_ENV), its published file and a committed example used as
// the first-load fallback. This whitelist is also the path-traversal guard: only
// these ids ever reach the filesystem.
export type DocId = 'site.en' | 'site.es' | 'visual' | 'profile.en' | 'profile.es' | 'detail.en' | 'detail.es'

export type DocDescriptor = {
  id: DocId
  label: string
  file: string
  example: string
  schema: ZodMiniType
  // Called with data the schema accepted.
  rules?: (data: unknown) => Issue[]
  // Suggestions that never block publishing, even in production (spec 025).
  warnings?: (data: unknown) => Issue[]
  // Rules that block in both phases, development included: privacy, not layout
  // (spec 025, D-5). Called with data the schema accepted and the media folder.
  privacy?: (data: unknown, mediaDir: string) => Promise<Issue[]>
}

const siteRules = (data: unknown) => publishRuleIssues(data as SiteContent)
const profileRules = (data: unknown) => profileRuleIssues(data as ProfileContent)
const detailRules = (data: unknown) => detailRuleIssues(data as DetailContent)
const detailPrivacy = (data: unknown, mediaDir: string) => detailPrivacyIssues(data as DetailContent, mediaDir)

export const DOCS: Record<DocId, DocDescriptor> = {
  'site.en': {
    id: 'site.en',
    label: 'Contenido — Inglés (EN)',
    file: 'site.en.json',
    example: 'site.example.en.json',
    schema: SiteContentSchema,
    rules: siteRules,
  },
  'site.es': {
    id: 'site.es',
    label: 'Contenido — Español (ES)',
    file: 'site.es.json',
    example: 'site.example.es.json',
    schema: SiteContentSchema,
    rules: siteRules,
  },
  visual: {
    id: 'visual',
    label: 'Presentación — fondos y acentos',
    file: 'visual.json',
    example: 'visual.example.json',
    schema: VisualContentSchema,
    warnings: (data: unknown) => accentIssues(data as VisualContent),
  },
  'profile.en': {
    id: 'profile.en',
    label: 'Perfil para máquinas — Inglés (EN)',
    file: 'profile.en.json',
    example: 'profile.example.en.json',
    schema: ProfileContentSchema,
    rules: profileRules,
  },
  'profile.es': {
    id: 'profile.es',
    label: 'Perfil para máquinas — Español (ES)',
    file: 'profile.es.json',
    example: 'profile.example.es.json',
    schema: ProfileContentSchema,
    rules: profileRules,
  },
  // The detail dialog's blocks (spec 025, D-10): a document of its own, which
  // the site fetches only when a detail is about to open.
  'detail.en': {
    id: 'detail.en',
    label: 'Detalle de las caras (bloques) — Inglés (EN)',
    file: 'detail.en.json',
    example: 'detail.example.en.json',
    schema: DetailContentSchema,
    rules: detailRules,
    privacy: detailPrivacy,
  },
  'detail.es': {
    id: 'detail.es',
    label: 'Detalle de las caras (bloques) — Español (ES)',
    file: 'detail.es.json',
    example: 'detail.example.es.json',
    schema: DetailContentSchema,
    rules: detailRules,
    privacy: detailPrivacy,
  },
}

// The document's schema as JSON Schema, from which the admin page generates
// its form (spec 011, AD-04). The publish rules do not travel: the server
// applies them when validating.
export function formSchema(id: DocId) {
  return z.toJSONSchema(DOCS[id].schema)
}

// The other language of a site document, for the cross-language warning.
export function otherLanguage(id: DocId): DocId | null {
  if (id === 'site.en') return 'site.es'
  if (id === 'site.es') return 'site.en'
  return null
}

export function isDocId(value: string): value is DocId {
  return Object.prototype.hasOwnProperty.call(DOCS, value)
}
