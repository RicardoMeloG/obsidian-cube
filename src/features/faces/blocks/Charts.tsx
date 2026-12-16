import { Table2 } from 'lucide-react'
import { useId, useState } from 'react'
import { interfaceCopy, type InterfaceCopy } from '@/features/content/copy'
import type { DetailBlock } from '@/kernel/detailBlocks'
import type { SiteLocale } from '@/kernel/siteContent'
import { LineChart } from './LineChart'
import './charts.css'

type ChartBlock = Extract<DetailBlock, { kind: 'bars' | 'line' }>
export type ChartRow = { label: string; value: number; printed: string; highlighted: boolean }

// One set of rows for the drawing, its accessible name and the table. The
// highlight refers to the author's position, even if the chart is ranked.
function chartRows(block: ChartBlock, format: Intl.NumberFormat): ChartRow[] {
  const items = block.kind === 'bars' ? block.items : block.points
  const rows = items.map(({ label, value }, i) => ({
    label,
    value,
    printed: format.format(value),
    highlighted: block.kind === 'bars' && i === block.highlight,
  }))
  return block.kind === 'bars' && block.order !== 'given' ? rows.sort((a, b) => b.value - a.value) : rows
}

function chartName(block: ChartBlock, rows: ChartRow[], copy: InterfaceCopy) {
  const low = rows.reduce((a, b) => (b.value < a.value ? b : a))
  const high = rows.reduce((a, b) => (b.value > a.value ? b : a))
  const marked = rows.find((row) => row.highlighted)
  const describe = (row: ChartRow) => [row.label, row.printed, block.unit].filter(Boolean).join(' ')
  return [
    block.heading,
    `${copy.chartMinimum}: ${describe(low)}`,
    `${copy.chartMaximum}: ${describe(high)}`,
    marked && `${copy.chartHighlight}: ${describe(marked)}`,
  ].filter(Boolean).join('. ')
}

function BarChart({ rows, name }: { rows: ChartRow[]; name: string }) {
  const max = Math.max(...rows.map(({ value }) => value)) || 1
  // Reserve the same space at the right of every track, including zeros,
  // so two equal values always occupy the same number of pixels.
  const space = Math.max(...rows.map(({ printed }) => printed.length)) + 2
  const hasHighlight = rows.some((row) => row.highlighted)
  return (
    <div role="img" aria-label={name} className="chart-bars">
      {rows.map((row, i) => (
        <div key={i} className="chart-row" data-highlighted={row.highlighted || undefined}>
          <span data-chart-label="category">{row.label}</span>
          <div className="chart-track" style={{ marginRight: `${space}ch` }}>
            <span
              className="chart-bar"
              data-context={(hasHighlight && !row.highlighted) || undefined}
              style={{ width: `${(row.value / max) * 100}%` }}
            />
            <span data-chart-label="value">{row.printed}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

export function Chart({ block, locale }: { block: ChartBlock; locale: SiteLocale }) {
  const [open, setOpen] = useState(false)
  const tableId = useId()
  const copy = interfaceCopy(locale)
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  const rows = chartRows(block, format)
  const name = chartName(block, rows, copy)
  return (
    <figure className="detail-chart" data-chart={block.kind}>
      {block.unit && <p className="chart-unit">{block.unit}</p>}
      {block.kind === 'bars'
        ? <BarChart rows={rows} name={name} />
        : <LineChart rows={rows} name={name} format={format} unit={block.unit} />}
      <button type="button" aria-expanded={open} aria-controls={tableId} onClick={() => setOpen(!open)}>
        <Table2 size={16} strokeWidth={1.5} aria-hidden="true" />
        {open ? copy.chartHideTable : copy.chartShowTable}
      </button>
      <table id={tableId} hidden={!open} aria-label={block.heading}>
        <thead>
          <tr>
            <th scope="col">{copy.chartLabel}</th>
            <th scope="col">{copy.chartValue}{block.unit && ` (${block.unit})`}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} data-highlighted={row.highlighted || undefined}>
              <th scope="row">{row.label}{row.highlighted && ` (${copy.chartHighlight})`}</th>
              <td>{row.printed}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {block.caption && <figcaption>{block.caption}</figcaption>}
    </figure>
  )
}
