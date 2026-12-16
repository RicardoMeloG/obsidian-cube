import type { CSSProperties } from 'react'
import { interfaceCopy } from '@/features/content/copy'
import { RichText } from '@/features/content/RichText'
import type { DetailBlock } from '@/kernel/detailBlocks'
import type { SiteLocale } from '@/kernel/siteContent'
import { chartAccent } from './chartAccent'
import { Chart } from './Charts'
import { DialogIndex } from './DialogIndex'
import './blocks.css'

type Props = {
  blocks: DetailBlock[]
  locale: SiteLocale
  hasLinks: boolean
  accent: string
}

const sectionId = (position: number) => `detail-block-${position + 1}`

// The dialog owns its links, even while the chunk loads. Only their heading
// belongs here, so the index can reach them without rendering the tiles twice.
export default function DetailBlocks({ blocks, locale, hasLinks, accent }: Props) {
  const copy = interfaceCopy(locale)
  const entries = blocks.map((block, position) => ({ id: sectionId(position), heading: block.heading }))
  if (hasLinks) entries.push({ id: sectionId(blocks.length), heading: copy.detailLinks })

  return (
    <div className="detail-blocks" style={{ '--section-accent': chartAccent(accent) } as CSSProperties}>
      {blocks.length >= 3 && <DialogIndex entries={entries} label={copy.detailIndex} />}
      {blocks.map((block, position) => (
        <section key={position} data-detail-block={block.kind}>
          <h3 id={sectionId(position)} tabIndex={-1}>{block.heading}</h3>
          <BlockBody block={block} locale={locale} />
        </section>
      ))}
      {hasLinks && <h3 id={sectionId(blocks.length)} tabIndex={-1}>{copy.detailLinks}</h3>}
    </div>
  )
}

function BlockBody({ block, locale }: { block: DetailBlock; locale: SiteLocale }) {
  switch (block.kind) {
    case 'bars':
    case 'line':
      return <Chart block={block} locale={locale} />
    case 'figures':
      return (
        <dl className="detail-figures">
          {block.items.map((item, index) => (
            <div key={index}>
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
      )
    case 'timeline':
      return (
        <ol className="detail-timeline">
          {block.items.map((item, index) => (
            <li key={index}>
              <span>{item.when}</span>
              <h4>{item.title}</h4>
              <RichText html={item.text} />
            </li>
          ))}
        </ol>
      )
    case 'steps':
      return (
        <ol className="detail-steps">
          {block.items.map((item, index) => (
            <li key={index}>
              <span aria-hidden="true">{index + 1}</span>
              <h4>{item.title}</h4>
              <p>{item.text}</p>
            </li>
          ))}
        </ol>
      )
    case 'cases': {
      const copy = interfaceCopy(locale)
      return block.items.map((item, index) => (
        <div className="detail-case" key={index}>
          <h4>{item.title}</h4>
          <p>{item.context}</p>
          <dl>
            <div>
              <dt>{copy.caseProblem}</dt>
              <RichText as="dd" html={item.problem} />
            </div>
            <div>
              <dt>{copy.caseAction}</dt>
              <RichText as="dd" html={item.action} />
            </div>
            <div>
              <dt>{copy.caseResult}</dt>
              <RichText as="dd" html={item.result} />
            </div>
          </dl>
        </div>
      ))
    }
    case 'evidence': {
      const { src, alt, width, height } = block.image
      return (
        <div className="detail-evidence">
          <figure>
            <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" />
            <figcaption>{block.caption}</figcaption>
          </figure>
          {block.text && <RichText html={block.text} />}
        </div>
      )
    }
    case 'text':
      return <RichText className="detail-prose" html={block.body} />
  }
}
