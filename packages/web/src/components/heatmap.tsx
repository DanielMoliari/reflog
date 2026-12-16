'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import type { HeatmapDay } from '@/graphql/types'

/**
 * Heatmap em meio-tom (halftone): cada dia é um ponto de tinta. O raio E a cor
 * crescem com a intensidade, como numa impressão. Os dias sem registro viram um
 * pontinho de papel. Entra "carimbando" coluna a coluna, e os pontos perto do cursor
 * crescem um pouco (só ponteiro fino, sem movimento reduzido).
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', '']

// nível -> raio relativo ao passo e cor da tinta
const RADIUS = [0.1, 0.2, 0.32, 0.42, 0.52]
const INK = ['#efe8d6', '#8a3d22', '#c04a22', '#ee5524', '#ff5a26']
// no papel as tintas vêm do CSS, para a folha poder virar a versão escura
const INK_PAPER = ['var(--color-ink)', 'var(--sheet-dot-1)', 'var(--sheet-dot-2)', 'var(--sheet-dot-3)', 'var(--color-press)']
const TXT = { dark: '#8a836f', paper: 'var(--sheet-text)' }

const METRIC_LABEL: Record<string, string> = {
  COMMITS: 'commits',
  LINES: 'lines',
  CHURN: 'churn lines',
  PRS: 'PRs',
}

interface HeatmapProps {
  data: HeatmapDay[]
  loading?: boolean
  metric?: string
  /** esconde a legenda (uso decorativo) */
  hideLegend?: boolean
  /** desenha tinta sobre papel claro (perfil público, cartões) */
  paper?: boolean
  /** mínimo de semanas mostradas (preenche com dias vazios antes do primeiro registro) */
  minWeeks?: number
  className?: string
}

interface Cell {
  date: string
  count: number
  level: number
  ago: number
  today: boolean
}

const MS_DAY = 86_400_000

function fmtLong(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`)
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
}

export function Heatmap({ data, loading, metric = 'COMMITS', hideLegend, paper, minWeeks = 20, className }: HeatmapProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const dotRefs = useRef<(SVGCircleElement | null)[]>([])
  const [width, setWidth] = useState(900)
  const [inView, setInView] = useState(false)
  const [tip, setTip] = useState<{ x: number; y: number; cell: Cell } | null>(null)
  const unitLabel = METRIC_LABEL[metric] ?? 'commits'
  const ink = paper ? INK_PAPER : INK
  const txt = paper ? TXT.paper : TXT.dark

  // largura do contêiner -> quantas semanas cabem com passo agradável
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => e && setWidth(e.contentRect.width))
    ro.observe(el)
    setWidth(el.getBoundingClientRect().width || 900)
    return () => ro.disconnect()
  }, [loading])

  useEffect(() => {
    const el = wrapRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          setInView(true)
          io.disconnect()
        }
      },
      { threshold: 0.2 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [loading])

  const grid = useMemo(() => {
    const dateMap = new Map(data.map((d) => [d.date.split('T')[0]!, d]))
    const today = new Date()
    today.setUTCHours(0, 0, 0, 0)
    const todayKey = today.toISOString().split('T')[0]!

    // primeiro dia com registro (para não gastar a tela em ano vazio)
    let first: number | null = null
    for (const d of data) {
      const t = new Date(d.date.split('T')[0]! + 'T00:00:00Z').getTime()
      if (d.count > 0 && (first === null || t < first)) first = t
    }
    const weeksSinceFirst = first === null ? 0 : Math.ceil((today.getTime() - first) / MS_DAY / 7) + 1

    const maxCols = 53
    const fitCols = Math.max(12, Math.floor(width / 15))
    const cols = Math.min(maxCols, fitCols, Math.max(minWeeks, weeksSinceFirst + 4))

    const startSunday = new Date(today.getTime() - ((cols - 1) * 7 + today.getUTCDay()) * MS_DAY)
    const weeks: (Cell | null)[][] = []
    const monthLabels: { col: number; label: string }[] = []
    let prevMonth = -1
    for (let col = 0; col < cols; col++) {
      const week: (Cell | null)[] = []
      for (let row = 0; row < 7; row++) {
        const d = new Date(startSunday.getTime() + (col * 7 + row) * MS_DAY)
        if (d > today) {
          week.push(null)
          continue
        }
        const key = d.toISOString().split('T')[0]!
        const hit = dateMap.get(key)
        week.push({
          date: key,
          count: hit?.count ?? 0,
          level: hit?.level ?? 0,
          ago: Math.round((today.getTime() - d.getTime()) / MS_DAY),
          today: key === todayKey,
        })
        if (row === 0) {
          const m = d.getUTCMonth()
          if (m !== prevMonth) {
            const last = monthLabels[monthLabels.length - 1]
            // evita rótulos colados (primeira coluna pode cair no fim de um mês)
            if (last && col - last.col < 3) monthLabels.pop()
            monthLabels.push({ col, label: MONTHS[m]! })
            prevMonth = m
          }
        }
      }
      weeks.push(week)
    }
    return { weeks, monthLabels, cols }
  }, [data, width, minWeeks])

  if (loading) return <Skeleton className="h-[180px] w-full" />

  const LEFT = 30
  const TOP = 22
  const step = Math.max(11, (width - LEFT) / grid.cols)
  const W = LEFT + grid.cols * step
  const H = TOP + 7 * step

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType !== 'mouse') return
    const svg = svgRef.current
    if (!svg) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const box = svg.getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * W
    const py = ((e.clientY - box.top) / box.height) * H
    const reach = step * 3.2
    dotRefs.current.forEach((c) => {
      if (!c) return
      const cx = Number(c.dataset['cx'])
      const cy = Number(c.dataset['cy'])
      const dist = Math.hypot(cx - px, cy - py)
      const k = dist > reach ? 1 : 1 + 0.55 * Math.pow(1 - dist / reach, 2)
      c.style.transform = `scale(${k.toFixed(3)})`
    })
  }
  const onLeave = () => {
    setTip(null)
    dotRefs.current.forEach((c) => {
      if (c) c.style.transform = 'scale(1)'
    })
  }

  return (
    <div ref={wrapRef} className={`relative w-full ${className ?? ''}`}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        style={{ height: 'auto', display: 'block', overflow: 'visible' }}
        role="img"
        aria-label={`Contribution heatmap: ${unitLabel} per day`}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        {grid.monthLabels.map(({ col, label }) => (
          <text
            key={`m-${col}`}
            x={LEFT + col * step}
            y={10}
            fontSize={10}
            fill={txt}
            fontFamily="var(--font-jetbrains), monospace"
            letterSpacing="0.06em"
          >
            {label.toUpperCase()}
          </text>
        ))}
        {DAY_LABELS.map((label, row) =>
          label ? (
            <text
              key={`d-${row}`}
              x={0}
              y={TOP + row * step + step / 2 + 3}
              fontSize={9}
              fill={txt}
              fontFamily="var(--font-jetbrains), monospace"
            >
              {label.toUpperCase()}
            </text>
          ) : null,
        )}

        {grid.weeks.map((week, col) =>
          week.map((cell, row) => {
            if (!cell) return null
            const cx = LEFT + col * step + step / 2
            const cy = TOP + row * step + step / 2
            const r = Math.max(1.1, RADIUS[cell.level]! * step)
            const idx = col * 7 + row
            return (
              <g key={`${col}-${row}`}>
                {cell.today && (
                  <circle cx={cx} cy={cy} r={step * 0.5} fill="none" stroke={paper ? 'var(--color-press)' : '#ff5a26'} strokeWidth={1} opacity={0.7} />
                )}
                <circle
                  ref={(el) => {
                    dotRefs.current[idx] = el
                  }}
                  data-cx={cx}
                  data-cy={cy}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={ink[cell.level]}
                  style={{
                    transformBox: 'fill-box',
                    transformOrigin: 'center',
                    transition: 'transform 180ms cubic-bezier(0.22,1,0.36,1)',
                    opacity: !inView ? 0 : cell.level === 0 ? (paper ? 0.2 : 0.16) : 1,
                    animation: inView ? `stamp 520ms cubic-bezier(0.22,1,0.36,1) ${col * 11}ms backwards` : undefined,
                  }}
                  onPointerEnter={() => setTip({ x: cx / W, y: (cy - r) / H, cell })}
                />
              </g>
            )
          }),
        )}
      </svg>

      {tip && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-border-2 bg-bg/95 px-2.5 py-1.5 shadow-xl"
          style={{ left: `${tip.x * 100}%`, top: `calc(${tip.y * 100}% - 6px)` }}
        >
          <span className="label mr-2 text-accent">HEAD@{`{${tip.cell.ago}}`}</span>
          <span className="text-[12px] text-slate-200">{fmtLong(tip.cell.date)}</span>
          <span className="tabular ml-2 text-[12px] text-slate-100">
            {tip.cell.count.toLocaleString('en-US')} {unitLabel}
          </span>
        </div>
      )}

      {!hideLegend && (
        <div className="mt-3 flex items-center justify-end gap-2">
          <span className="label" style={paper ? { color: txt } : undefined}>Less</span>
          <svg width={74} height={14} aria-hidden="true">
            {RADIUS.map((r, i) => (
              <circle key={i} cx={7 + i * 15} cy={7} r={Math.max(1.4, r * 13)} fill={ink[i]} opacity={i === 0 ? 0.3 : 1} />
            ))}
          </svg>
          <span className="label" style={paper ? { color: txt } : undefined}>More</span>
        </div>
      )}
    </div>
  )
}
