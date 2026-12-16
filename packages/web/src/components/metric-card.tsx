'use client'

import { useId } from 'react'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { CountUp } from '@/components/log/count-up'
import { cn, formatNumber } from '@/lib/utils'

interface MetricCardProps {
  title: string
  value: number | string
  unit?: string
  trend?: { value: number; direction: 'up' | 'down' | 'flat' }
  trendLabel?: string
  sparkline?: { value: number }[]
  loading?: boolean
  accent?: boolean
  className?: string
}

/** Linha de tinta: traçada uma vez ao entrar, com o último ponto marcado. */
function Spark({ points }: { points: { value: number }[] }) {
  const id = useId()
  const W = 120
  const H = 44
  const max = Math.max(...points.map((p) => p.value), 1)
  const step = W / Math.max(points.length - 1, 1)
  const xy = points.map((p, i) => [i * step, H - 4 - (p.value / max) * (H - 10)] as const)
  const d = xy.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const last = xy[xy.length - 1]!
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="shrink-0" aria-hidden="true">
      <path
        id={id}
        d={d}
        fill="none"
        stroke="#ff5a26"
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        pathLength={1}
        style={{ strokeDasharray: 1, strokeDashoffset: 1, animation: 'draw-line 1100ms cubic-bezier(0.22,1,0.36,1) 200ms forwards' }}
      />
      <circle cx={last[0]} cy={last[1]} r={2.6} fill="#ff5a26" />
    </svg>
  )
}

export function MetricCard({
  title,
  value,
  unit,
  trend,
  trendLabel = 'vs last week',
  sparkline,
  loading,
  accent,
  className,
}: MetricCardProps) {
  if (loading) {
    return (
      <Card className={className}>
        <Skeleton className="mb-4 h-3 w-24" />
        <Skeleton className="mb-3 h-10 w-20" />
        <Skeleton className="h-3 w-28" />
      </Card>
    )
  }

  const TrendIcon = trend?.direction === 'up' ? TrendingUp : trend?.direction === 'down' ? TrendingDown : Minus
  const trendColor =
    trend?.direction === 'up' ? 'text-success' : trend?.direction === 'down' ? 'text-danger' : 'text-slate-500'

  return (
    <Card className={cn('relative flex flex-col justify-between overflow-hidden', className)}>
      {accent && <span className="absolute left-0 top-5 h-8 w-[3px] rounded-r bg-accent" aria-hidden="true" />}
      <p className="label mb-4">{title}</p>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-[44px] font-medium leading-none text-slate-50">
              {typeof value === 'number' ? (
                <CountUp value={value} format={(n) => formatNumber(n)} />
              ) : (
                value
              )}
            </span>
            {unit && <span className="text-sm text-slate-500">{unit}</span>}
          </div>
          {trend && (
            <div className={cn('mt-3 flex items-center gap-1.5 text-xs', trendColor)}>
              <TrendIcon className="h-3 w-3" aria-hidden="true" />
              <span className="tabular font-medium">{trend.value}%</span>
              <span className="text-slate-500">{trendLabel}</span>
            </div>
          )}
        </div>
        {sparkline && sparkline.length > 1 && <Spark points={sparkline} />}
      </div>
    </Card>
  )
}
