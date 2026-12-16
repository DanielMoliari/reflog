'use client'

import { use, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@apollo/client/react'
import { Calendar, ChevronDown, Sparkles } from 'lucide-react'
import { METRICS_QUERY, STREAK_QUERY, ME_QUERY } from '@/graphql/queries'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Reveal } from '@/components/log/reveal'
import { CountUp } from '@/components/log/count-up'
import { ActivityChart } from '@/components/activity-chart'
import { useUpgradeModalStore } from '@/store/upgrade-modal-store'
import type { DailyMetrics, StreakData, User } from '@/graphql/types'

interface PageProps {
  params: Promise<{ year: string }>
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const CURRENT_YEAR = new Date().getFullYear()
const YEAR_OPTIONS = Array.from({ length: CURRENT_YEAR - 2014 + 1 }, (_, i) => CURRENT_YEAR - i)

function formatLarge(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}


/** Linha do livro-razão: rótulo, pontilhado e valor em serifa. */
function LedgerRow({ index, label, value, sub }: { index: number; label: string; value: string | number; sub?: string }) {
  return (
    <div className="flex items-baseline gap-3 py-4">
      <span className="label w-14 shrink-0 text-slate-600">{`HEAD@{${index}}`}</span>
      <span className="text-sm text-slate-300">{label}</span>
      <span className="mb-1 h-px min-w-6 flex-1 self-end border-b border-dotted border-border-2" aria-hidden />
      <span className="text-right">
        <span className="font-display tabular text-4xl leading-none text-slate-100">{value}</span>
        {sub && <span className="label mt-1 block text-slate-600">{sub}</span>}
      </span>
    </div>
  )
}

/** Mês como coluna de pontos: cada ponto vale uma fração do mês de pico. */
function MonthDots({ commits, max, peak, label }: { commits: number; max: number; peak: boolean; label: string }) {
  const ROWS = 10
  const filled = commits > 0 ? Math.max(1, Math.round((commits / max) * ROWS)) : 0
  return (
    <div className="flex flex-col items-center gap-2" title={`${label}: ${commits} commits`}>
      <div className="flex h-[132px] w-full flex-col-reverse items-center justify-start gap-[5px]">
        {Array.from({ length: ROWS }).map((_, r) => {
          const on = r < filled
          return (
            <span
              key={r}
              className="block rounded-full"
              style={{
                width: on ? 11 : 4,
                height: on ? 11 : 4,
                marginTop: on ? 0 : 3.5,
                marginBottom: on ? 0 : 3.5,
                background: on ? (peak ? 'var(--color-accent)' : '#d9761f') : 'var(--color-border-2)',
                opacity: on ? (peak ? 1 : 0.55 + 0.4 * ((r + 1) / ROWS)) : 0.7,
              }}
            />
          )
        })}
      </div>
      <p className="label text-slate-600">{label}</p>
      <p className={`tabular text-[11px] ${commits > 0 ? (peak ? 'text-accent' : 'text-slate-400') : 'text-slate-700'}`}>{commits || '-'}</p>
    </div>
  )
}

export default function YearInCodePage({ params }: PageProps) {
  const { year } = use(params)
  const router = useRouter()
  const [selectedYear, setSelectedYear] = useState(parseInt(year, 10))
  const { openModal: openUpgradeModal } = useUpgradeModalStore()

  const vars = useMemo(() => ({
    from: `${selectedYear}-01-01T00:00:00.000Z`,
    to: `${selectedYear}-12-31T23:59:59.999Z`,
  }), [selectedYear])

  const { data: metricsData, loading: metricsLoading } = useQuery<{ metrics: DailyMetrics[] }>(
    METRICS_QUERY, { variables: vars, fetchPolicy: 'cache-and-network' },
  )
  const { data: streakData } = useQuery<{ streak: StreakData }>(STREAK_QUERY)
  const { data: meData } = useQuery<{ me: User }>(ME_QUERY)

  const metrics = metricsData?.metrics ?? []
  const plan = meData?.me?.plan ?? 'FREE'
  const isFree = plan === 'FREE'
  const partialLabel = isFree ? 'last 90 days' : undefined

  const stats = useMemo(() => {
    let commits = 0, additions = 0, deletions = 0, prsOpened = 0, prsMerged = 0, reviews = 0
    let activeDays = 0, bestDay = 0, bestDayDate = ''
    const byMonth = Array.from({ length: 12 }, () => ({ commits: 0 }))

    const byDay = new Map<string, { commits: number; additions: number; deletions: number; prsOpened: number; prsMerged: number; reviews: number }>()
    for (const m of metrics) {
      const d = new Date(m.date)
      const key = d.toISOString().slice(0, 10)
      const ex = byDay.get(key) ?? { commits: 0, additions: 0, deletions: 0, prsOpened: 0, prsMerged: 0, reviews: 0 }
      ex.commits += m.commits; ex.additions += m.additions; ex.deletions += m.deletions
      ex.prsOpened += m.prsOpened; ex.prsMerged += m.prsMerged; ex.reviews += m.reviewsDone
      byDay.set(key, ex)
      byMonth[d.getUTCMonth()]!.commits += m.commits
    }

    for (const [key, day] of byDay) {
      commits += day.commits; additions += day.additions; deletions += day.deletions
      prsOpened += day.prsOpened; prsMerged += day.prsMerged; reviews += day.reviews
      if (day.commits > 0) activeDays++
      if (day.commits > bestDay) { bestDay = day.commits; bestDayDate = key }
    }

    return { commits, additions, deletions, prsOpened, prsMerged, reviews, activeDays, bestDay, bestDayDate, byMonth }
  }, [metrics])

  const chartData = useMemo(() =>
    metrics
      .reduce<{ date: string; value: number }[]>((acc, m) => {
        const key = new Date(m.date).toISOString().slice(0, 10)
        const ex = acc.find((x) => x.date === key)
        if (ex) ex.value += m.commits
        else acc.push({ date: key, value: m.commits })
        return acc
      }, [])
      .sort((a, b) => a.date.localeCompare(b.date)),
  [metrics])

  const isCurrentYear = selectedYear === CURRENT_YEAR
  const longestStreak = streakData?.streak?.longestStreak ?? 0

  function handleYearChange(y: number) {
    setSelectedYear(y)
    router.replace(`/year/${y}`, { scroll: false })
  }

  const noData = !metricsLoading && stats.commits === 0

  return (
    <div className="space-y-8">
      {/* Header with year dropdown */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="label text-slate-600 mb-3">{`YEAR IN CODE · HEAD@{${CURRENT_YEAR - selectedYear}}`}</p>
          <div className="flex items-baseline gap-4">
            <h1 className="font-display tabular text-[88px] leading-[0.85] tracking-tight text-slate-100 sm:text-[128px]">{selectedYear}</h1>
            {isCurrentYear && <span className="label rounded-sm border border-accent/40 px-2 py-1 text-accent">in progress</span>}
          </div>
          <p className="mt-4 max-w-md text-sm text-slate-500">
            The year as it sits in the log: <em className="font-display not-italic text-slate-300">every commit, line and streak</em>, counted once.
          </p>
        </div>

        {/* Year selector */}
        <div className="relative">
          <select
            value={selectedYear}
            onChange={(e) => handleYearChange(parseInt(e.target.value, 10))}
            aria-label="Select year"
            className="cursor-pointer appearance-none rounded-md border border-border bg-surface px-4 py-2.5 pr-9 text-sm font-semibold text-slate-200 transition-colors hover:border-border-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            {YEAR_OPTIONS.map((y) => (
              <option key={y} value={y}>{y}{y === CURRENT_YEAR ? ' (now)' : ''}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        </div>
      </div>

      {/* No data state */}
      {noData ? (
        <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface-2">
            <Calendar className="h-7 w-7 text-slate-500" />
          </div>
          <div>
            <p className="text-lg font-semibold text-slate-200">No data for {selectedYear}</p>
            <p className="mt-1.5 text-sm text-slate-500 max-w-sm">
              {selectedYear > CURRENT_YEAR
                ? "That year hasn't happened yet."
                : isFree
                  ? `No repositories have activity in the last 90 days of ${selectedYear}. Upgrade to PRO to see your full history.`
                  : `No tracked repositories have activity in ${selectedYear}.`}
            </p>
            {isFree && selectedYear <= CURRENT_YEAR && (
              <button
                onClick={() => openUpgradeModal('See your full code history')}
                className="mt-4 cursor-pointer rounded-lg bg-accent/15 px-4 py-2 text-xs font-semibold text-accent hover:bg-accent/20 transition-colors"
              >
                Upgrade to PRO →
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Loading skeleton */}
          {metricsLoading && metrics.length === 0 ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}
            </div>
          ) : (
            <>
              {/* Hero: commits em destaque + livro-razão com o restante */}
              <Reveal>
                <div className="grid gap-px overflow-hidden rounded-xl border border-border bg-border lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                  <div className="flex flex-col justify-between bg-surface p-7">
                    <p className="label text-slate-600">Total commits</p>
                    <div className="my-6">
                      <p className="font-display tabular text-[96px] leading-[0.85] text-accent sm:text-[136px]">
                        <CountUp value={stats.commits} />
                      </p>
                      <p className="mt-3 text-sm text-slate-500">across tracked repositories</p>
                    </div>
                    {longestStreak > 0 ? (
                      <div className="border-t border-border pt-4">
                        <p className="label text-slate-600">Best streak all-time</p>
                        <p className="mt-1 font-display tabular text-4xl text-slate-100">
                          {longestStreak} <span className="text-base text-slate-500">days</span>
                        </p>
                      </div>
                    ) : <span />}
                    {partialLabel && <p className="label mt-3 text-amber-500/80">{partialLabel}</p>}
                  </div>
                  <div className="divide-y divide-border bg-surface px-7 py-3">
                    <LedgerRow index={0} label="Lines written" value={formatLarge(stats.additions)} sub={`${formatLarge(stats.deletions)} deleted`} />
                    <LedgerRow index={1} label="Active days" value={stats.activeDays} sub={`of ${isCurrentYear ? Math.min(365, Math.round((Date.now() - new Date(selectedYear, 0, 1).getTime()) / 86400000)) : 365} days`} />
                    <LedgerRow index={2} label="Best day" value={stats.bestDay} sub={stats.bestDayDate ? stats.bestDayDate : 'commits'} />
                    <LedgerRow index={3} label="PRs opened" value={stats.prsOpened} sub={`${stats.prsMerged} merged`} />
                    <LedgerRow index={4} label="Code reviews" value={stats.reviews} sub="reviews done" />
                  </div>
                </div>
              </Reveal>

              {/* Month-by-month breakdown — always visible */}
              <Card>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <p className="label text-slate-600">Month by month</p>
                  {partialLabel && (
                    <span className="label text-amber-500/80">{partialLabel}</span>
                  )}
                </div>
                <div className="grid grid-cols-6 gap-x-1 gap-y-5 lg:grid-cols-12">
                  {(() => {
                    const maxCommits = Math.max(...stats.byMonth.map((x) => x.commits), 1)
                    return stats.byMonth.map((m, i) => (
                      <MonthDots key={i} commits={m.commits} max={maxCommits} label={MONTH_NAMES[i]!} peak={m.commits === maxCommits && m.commits > 0} />
                    ))
                  })()}
                </div>
              </Card>

              {/* Daily commit activity chart — always visible */}
              <Card>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <p className="label text-slate-600">Daily commit activity</p>
                  {partialLabel && (
                    <span className="label text-amber-500/80">{partialLabel}</span>
                  )}
                </div>
                <ActivityChart data={chartData} type="area" height={160} loading={metricsLoading} />
              </Card>

              {/* Upgrade CTA for FREE users — history depth limitation */}
              {isFree && (
                <div className="relative overflow-hidden rounded-2xl border border-accent/25 bg-gradient-to-br from-accent/8 via-surface to-surface">
                  <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-accent/10 blur-3xl" />
                  <div className="relative px-6 py-7 flex flex-col sm:flex-row items-center gap-5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/10">
                      <Sparkles className="h-5 w-5 text-accent" />
                    </div>
                    <div className="flex-1 text-center sm:text-left">
                      <p className="text-base font-semibold text-slate-100">
                        You&apos;re viewing the last 90 days of history
                      </p>
                      <p className="mt-1 text-sm text-slate-400">
                        Your real {selectedYear} numbers could be much higher. PRO unlocks your full history, every commit you&apos;ve ever made.
                      </p>
                    </div>
                    <button
                      onClick={() => openUpgradeModal('See your full code history')}
                      className="shrink-0 cursor-pointer rounded-xl bg-accent px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-accent/20 hover:bg-accent/90 transition-colors whitespace-nowrap"
                    >
                      Upgrade to PRO →
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
