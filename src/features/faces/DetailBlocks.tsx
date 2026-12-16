import { useMemo } from 'react'
import { faceBlocks, parseDetailContent } from '@/kernel/detailBlocks'
import type { FaceId } from '@/kernel/faces'
import type { SiteLocale } from '@/kernel/siteContent'
import DetailBlocks from './blocks/DetailBlocks'

type Props = {
  raw: unknown
  face: FaceId
  locale: SiteLocale
  hasLinks: boolean
  accent: string
}

// The tolerant schema belongs to the same lazy chunk as the renderer.
export default function PublishedDetailBlocks({ raw, face, locale, hasLinks, accent }: Props) {
  const blocks = useMemo(() => faceBlocks(parseDetailContent(raw), face), [raw, face])
  return blocks.length ? <DetailBlocks blocks={blocks} locale={locale} hasLinks={hasLinks} accent={accent} /> : null
}
