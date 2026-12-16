import { useLayoutEffect, useRef, useState } from 'react'
import { lineTicks, visibleTicks } from './chartScale'
import type { ChartRow } from './Charts'

type LineProps = { rows: ChartRow[]; name: string; format: Intl.NumberFormat; unit?: string }

const TOP = 30
const HEIGHT = 144
const BASELINE = TOP + HEIGHT

export function LineChart({ rows, name, format, unit }: LineProps) {
  const svg = useRef<SVGSVGElement>(null)
  const [metrics, setMetrics] = useState({ width: 0, y: 0, x: [] as number[], value: 0 })

  // Keep even the suppressed labels in the SVG for their actual glyph
  // widths. Observing the text covers a font swap as well as a resize.
  useLayoutEffect(() => {
    const node = svg.current!
    const axis = Array.from(node.querySelectorAll<SVGTextElement>('.chart-y'))
    const labels = Array.from(node.querySelectorAll<SVGTextElement>('.chart-x'))
    const value = node.querySelector<SVGTextElement>('.chart-last')!
    const length = (text: SVGTextElement) => Math.ceil(text.getComputedTextLength?.() ?? 0)
    function measure() {
      setMetrics({
        width: node.clientWidth,
        y: Math.max(...axis.map(length)),
        x: labels.map(length),
        value: length(value),
      })
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    for (const target of [node, ...axis, ...labels, value]) observer.observe(target)
    return () => observer.disconnect()
  }, [rows, format])

  const ticks = lineTicks(Math.max(...rows.map((row) => row.value)))
  const side = Math.max(10, Math.max(...metrics.x) / 2 + 2)
  const left = Math.max(side, metrics.y + 10)
  const width = Math.max(0, metrics.width - left - side)
  const visible = visibleTicks(width, rows.map((_, i) => metrics.x[i] ?? 0))
  const y = (value: number) => BASELINE - (value / ticks[2]) * HEIGHT
  const points = rows.map(({ value }, i) => ({ x: left + (width * i) / (rows.length - 1), y: y(value) }))
  const end = points[points.length - 1]
  // A long final number must never run into a y-axis label. Use the top
  // margin if both numbers cannot fit on one line at the available width.
  const valueX = Math.min(metrics.width - 2, Math.max(end.x, left + metrics.value))
  const valueY = valueX - metrics.value < left ? 14 : end.y - 12

  return (
    <svg ref={svg} className="chart-line" width="100%" height={BASELINE + 32} role="img" aria-label={name}>
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={left} x2={end.x} y1={y(tick)} y2={y(tick)} />
          <text className="chart-y" data-chart-label="y" x={left - 10} y={y(tick)} dy="0.35em" textAnchor="end">
            {format.format(tick)}
          </text>
        </g>
      ))}
      <polyline points={points.map(({ x, y }) => `${x},${y}`).join(' ')} />
      <circle className="chart-end" cx={end.x} cy={end.y} r={5} />
      <text className="chart-last" data-chart-label="value" x={valueX} y={valueY} textAnchor="end">
        {rows[rows.length - 1].printed}
      </text>
      {points.map(({ x, y }, i) => (
        <g key={i}>
          <text
            className="chart-x"
            data-chart-label={visible.includes(i) ? 'x' : undefined}
            visibility={visible.includes(i) ? 'visible' : 'hidden'}
            x={x}
            y={BASELINE + 24}
            textAnchor="middle"
          >
            {rows[i].label}
          </text>
          <circle className="chart-point" cx={x} cy={y} r={10}>
            <title>{`${rows[i].label}: ${rows[i].printed}${unit ? ' ' + unit : ''}`}</title>
          </circle>
        </g>
      ))}
    </svg>
  )
}
