'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

interface Day {
  date: string
  commits: number
}

interface StreakTapeProps {
  days: Day[]
  streak: number
  /** quantos dias mostrar, terminando hoje */
  span?: number
  height?: number
  className?: string
}

const MS_DAY = 86_400_000

/**
 * A fita do registro: uma barra por dia, como o papel de um registrador.
 * Os dias da sequência atual saem em tinta vermelhão, ligados pelo filete; o resto fica em osso apagado.
 * Dia sem commit é só um ponto na linha de base, para a quebra ficar visível.
 */
export function StreakTape({ days, streak, span = 30, height = 120, className }: StreakTapeProps) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [inView, setInView] = useState(false)
  const [tip, setTip] = useState<{ i: number } | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return setInView(true)
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && (setInView(true), io.disconnect()), { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const series = useMemo(() => {
    const byDay = new Map(days.map((d) => [d.date.slice(0, 10), d.commits]))
    const today = new Date()
    today.setUTCHours(0, 0, 0, 0)
    return Array.from({ length: span }, (_, k) => {
      const ago = span - 1 - k
      const d = new Date(today.getTime() - ago * MS_DAY)
      const key = d.toISOString().slice(0, 10)
      return { key, ago, commits: byDay.get(key) ?? 0, inStreak: ago < streak }
    })
  }, [days, span, streak])

  const max = Math.max(...series.map((s) => s.commits), 1)
  const W = 1000
  const PAD = 6
  const step = (W - PAD * 2) / span
  const barW = Math.max(6, step * 0.5)
  const base = height - 22

  return (
    <div ref={ref} className={`relative w-full ${className ?? ''}`}>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ height: 'auto', display: 'block', overflow: 'visible' }} role="img" aria-label={`Commits per day over the last ${span} days`} onPointerLeave={() => setTip(null)}>
        <line x1={0} x2={W} y1={base + 0.5} y2={base + 0.5} stroke="rgba(238,229,205,0.18)" />
        {/* filete que liga a sequência */}
        {streak > 1 && (
          <line
            x1={PAD + (span - Math.min(streak, span)) * step + step / 2}
            x2={PAD + (span - 1) * step + step / 2}
            y1={base + 9}
            y2={base + 9}
            stroke="#ff5a26"
            strokeWidth={2}
            strokeLinecap="round"
            pathLength={1}
            style={{ strokeDasharray: 1, strokeDashoffset: inView ? 0 : 1, transition: 'stroke-dashoffset 1200ms cubic-bezier(0.22,1,0.36,1) 500ms' }}
          />
        )}
        {series.map((s, k) => {
          const x = PAD + k * step + step / 2
          const h = s.commits === 0 ? 0 : Math.max(5, (s.commits / max) * (base - 14))
          return (
            <g key={s.key} onPointerEnter={() => setTip({ i: k })}>
              <rect x={x - step / 2} y={0} width={step} height={height} fill="transparent" />
              {s.commits === 0 ? (
                <circle cx={x} cy={base - 3} r={2} fill="#8a836f" opacity={0.5} />
              ) : (
                <rect
                  x={x - barW / 2}
                  y={base - h}
                  width={barW}
                  height={h}
                  rx={barW / 2}
                  fill={s.inStreak ? '#ff5a26' : '#5c5646'}
                  style={{
                    transformBox: 'fill-box',
                    transformOrigin: 'bottom',
                    transform: inView ? 'scaleY(1)' : 'scaleY(0)',
                    transition: `transform 700ms cubic-bezier(0.22,1,0.36,1) ${k * 16}ms`,
                  }}
                />
              )}
              {s.ago === 0 && <circle cx={x} cy={base + 9} r={3.4} fill="#ff5a26" />}
            </g>
          )
        })}
        <text x={PAD} y={height - 1} fontSize={11} fill="#7a7462" fontFamily="var(--font-jetbrains), monospace" letterSpacing="0.06em">
          {span} DAYS AGO
        </text>
        <text x={W - PAD} y={height - 1} fontSize={11} fill="#ff7a4a" textAnchor="end" fontFamily="var(--font-jetbrains), monospace" letterSpacing="0.06em">
          TODAY
        </text>
      </svg>
      {tip && series[tip.i] && (
        <div
          className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-border-2 bg-bg/95 px-2.5 py-1.5 shadow-xl"
          style={{ left: `${((PAD + tip.i * step + step / 2) / W) * 100}%` }}
        >
          <span className="label mr-2 text-accent">HEAD@{`{${series[tip.i]!.ago}}`}</span>
          <span className="tabular text-[12px] text-slate-100">{series[tip.i]!.commits} commits</span>
        </div>
      )}
    </div>
  )
}
