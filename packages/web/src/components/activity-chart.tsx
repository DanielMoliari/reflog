'use client'

import { useMemo } from 'react'
import {
  ResponsiveContainer,
  LineChart,
  BarChart,
  AreaChart,
  Line,
  Bar,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
} from 'recharts'
import { GitCommit, GitPullRequest, BarChart2, TrendingUp, Activity } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/empty-state'

interface ChartDataPoint {
  date: string
  value: number
  [key: string]: string | number
}

interface ActivityChartProps {
  data: ChartDataPoint[]
  type?: 'line' | 'bar' | 'area'
  color?: string
  height?: number
  loading?: boolean
  yLabel?: string
  formatValue?: (v: number) => string
  emptyTitle?: string
  emptyDescription?: string
}

function resolveEmpty(yLabel?: string): { icon: React.ReactNode; title: string; description: string } {
  const l = (yLabel ?? '').toLowerCase()
  if (l.includes('pr') || l.includes('pull'))
    return {
      icon: <GitPullRequest className="h-5 w-5" />,
      title: 'No PRs in this period',
      description: 'Open and merge pull requests to see your throughput here.',
    }
  if (l.includes('commit'))
    return {
      icon: <GitCommit className="h-5 w-5" />,
      title: 'No commits yet',
      description: 'Push code to your tracked repositories and your activity will appear here.',
    }
  if (l.includes('churn') || l.includes('line'))
    return {
      icon: <TrendingUp className="h-5 w-5" />,
      title: 'No code changes tracked',
      description: 'Churn data appears once you have commits with additions and deletions.',
    }
  if (l.includes('review'))
    return {
      icon: <BarChart2 className="h-5 w-5" />,
      title: 'No reviews yet',
      description: 'Review pull requests on GitHub and your activity will show up here.',
    }
  return {
    icon: <Activity className="h-5 w-5" />,
    title: 'No activity in this period',
    description: 'Data will appear once your repositories are synced.',
  }
}

function CustomTooltip({
  active,
  payload,
  label,
  fmtTip,
  formatValue,
  color,
  yLabel,
}: {
  active?: boolean
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload?: readonly any[]
  label?: string | number
  fmtTip: (s: string) => string
  formatValue?: (v: number) => string
  color: string
  yLabel?: string
}) {
  if (!active || !payload?.length) return null
  const raw = Number(payload[0]?.value ?? 0)
  const formatted = formatValue ? formatValue(raw) : raw.toLocaleString('en-US')
  const metric = yLabel ?? 'Value'
  return (
    <div
      style={{
        background: '#0b0a08',
        border: '1px solid rgba(238,229,205,0.14)',
        borderRadius: 10,
        padding: '10px 14px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
        minWidth: 140,
      }}
    >
      <p style={{ fontSize: 11, color: '#8a836f', marginBottom: 8, fontWeight: 500 }}>
        {fmtTip(String(label ?? ''))}
      </p>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span
          style={{
            display: 'inline-block',
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: color,
            flexShrink: 0,
          }}
        />
        <span style={{ fontSize: 13, fontWeight: 700, color: '#efe8d6' }}>{formatted}</span>
        <span style={{ fontSize: 11, color: '#7a7462' }}>{metric}</span>
      </div>
    </div>
  )
}

function buildAxisFormatter(data: ChartDataPoint[]) {
  if (data.length === 0) return { fmt: () => '', fmtTip: () => '', interval: 0 as const, ticks: undefined as string[] | undefined }

  // Parse as UTC — dates from DB are "2026-05-07T00:00:00.000Z". Without timeZone:UTC
  // toLocaleDateString would shift the date back one day for users in UTC- timezones.
  const dates = data.map((d) => new Date(d.date))
  // Guard: if data isn't sorted, find true min/max
  const minTime = Math.min(...dates.map((d) => d.getTime()))
  const maxTime = Math.max(...dates.map((d) => d.getTime()))
  const spanDays = (maxTime - minTime) / 86_400_000
  const crossesYear = new Date(minTime).getUTCFullYear() !== new Date(maxTime).getUTCFullYear()

  let mode: 'day' | 'month' | 'year'
  if (spanDays <= 45) mode = 'day'
  else if (spanDays <= 730 && !crossesYear) mode = 'month'
  else mode = 'year'

  const fmt = (raw: string) => {
    const d = new Date(raw)
    if (mode === 'day') return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
    if (mode === 'month') {
      const month = d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })
      return crossesYear ? `${month} '${String(d.getUTCFullYear()).slice(2)}` : month
    }
    return String(d.getUTCFullYear())
  }

  const fmtTip = (raw: string) => {
    const d = new Date(raw)
    return d.toLocaleDateString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
    })
  }

  // Em dias, o Recharts esconde os rótulos que não cabem (minTickGap só vale sem intervalo fixo).
  let interval: number | 'preserveStartEnd' = 'preserveStartEnd'

  // Em meses/anos, um tick por período (o primeiro ponto de cada um), senão os rótulos repetem ("Jun Jun Aug Aug").
  let ticks: string[] | undefined
  if (mode !== 'day') {
    const sorted = [...data].sort((a, b) => a.date.localeCompare(b.date))
    const seen = new Set<string>()
    const firsts: string[] = []
    for (const p of sorted) {
      const k = fmt(p.date)
      if (!seen.has(k)) { seen.add(k); firsts.push(p.date) }
    }
    const step = Math.max(1, Math.ceil(firsts.length / 8))
    ticks = firsts.filter((_, i) => i % step === 0)
    interval = 0
  }

  return { fmt, fmtTip, interval, ticks }
}

export function ActivityChart({
  data,
  type = 'area',
  color = '#ff5a26',
  height = 220,
  loading,
  yLabel,
  formatValue,
  emptyTitle,
  emptyDescription,
}: ActivityChartProps) {
  const { fmt, fmtTip, interval, ticks } = useMemo(() => buildAxisFormatter(data), [data])
  const allZero = data.length > 0 && data.every((d) => d.value === 0)

  if (loading) return <Skeleton style={{ height }} className="w-full" />

  if (data.length === 0 || allZero) {
    const resolved = resolveEmpty(yLabel)
    return (
      <EmptyState
        icon={resolved.icon}
        title={emptyTitle ?? resolved.title}
        description={emptyDescription ?? resolved.description}
        variant="gradient"
        height={height}
      />
    )
  }

  const tickStyle = { fontSize: 11, fill: '#8a836f' }
  const gridStyle = { stroke: 'rgba(238,229,205,0.06)', strokeDasharray: '3 3' }



  const xAxisProps = {
    dataKey: 'date' as const,
    tickFormatter: fmt,
    tick: tickStyle,
    axisLine: false,
    tickLine: false,
    dy: 8,
    interval,
    ticks,
    minTickGap: 24,
  }
  const yAxisProps = {
    tick: tickStyle,
    axisLine: false,
    tickLine: false,
    width: 40,
    tickFormatter: formatValue
      ? (v: number) => formatValue(v)
      : (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toString()),
    allowDecimals: false,
  }

  const sharedProps = {
    data,
    margin: { top: 8, right: 8, bottom: 0, left: 0 },
  }

  const TooltipNode = (
    <RechartsTooltip
      content={(props) => (
        <CustomTooltip
          {...props}
          fmtTip={fmtTip}
          formatValue={formatValue}
          color={color}
          yLabel={yLabel}
        />
      )}
      cursor={{ stroke: 'rgba(238,229,205,0.1)', strokeWidth: 1, fill: 'transparent' }}
    />
  )

  return (
    // onMouseDown prevents the SVG from receiving browser focus on click,
    // which is what causes the blue outline ring Recharts can't suppress internally.
    <div onMouseDown={(e) => e.preventDefault()} style={{ outline: 'none' }}>
      <ResponsiveContainer width="100%" height={height}>
        {type === 'bar' ? (
          <BarChart {...sharedProps}>
            <CartesianGrid vertical={false} {...gridStyle} />
            <XAxis {...xAxisProps} />
            <YAxis {...yAxisProps} />
            {TooltipNode}
            <Bar dataKey="value" fill={color} radius={[3, 3, 0, 0]} maxBarSize={32} />
          </BarChart>
        ) : type === 'line' ? (
          <LineChart {...sharedProps}>
            <CartesianGrid vertical={false} {...gridStyle} />
            <XAxis {...xAxisProps} />
            <YAxis {...yAxisProps} />
            {TooltipNode}
            <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={false} activeDot={{ r: 4, fill: color, stroke: '#0b0a08', strokeWidth: 2 }} />
          </LineChart>
        ) : (
          <AreaChart {...sharedProps}>
            <defs>
              <linearGradient id={`grad-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.3} />
                <stop offset="95%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} {...gridStyle} />
            <XAxis {...xAxisProps} />
            <YAxis {...yAxisProps} />
            {TooltipNode}
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              fill={`url(#grad-${color.replace('#', '')})`}
              dot={false}
              activeDot={{ r: 4, fill: color, stroke: '#0b0a08', strokeWidth: 2 }}
            />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  )
}
