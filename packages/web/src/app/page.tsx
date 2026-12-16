'use client'

import Link from 'next/link'
import { gql } from '@apollo/client'
import { useQuery } from '@apollo/client/react'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Search, BarChart2, AlertTriangle, FileText, ShieldCheck, MessageSquare, TrendingUp } from 'lucide-react'
import { AuthRedirect } from '@/components/auth-redirect'
import { Button } from '@/components/ui/button'
import { BrandLogo } from '@/components/brand-logo'
import { Heatmap } from '@/components/heatmap'
import { Reveal } from '@/components/log/reveal'
import { CountUp } from '@/components/log/count-up'
import { Stamp } from '@/components/streak-milestone-card'
import { PricingSection } from '@/components/pricing-section'
import { TeamWaitlistForm } from '@/components/team-waitlist-form'
import { PLATFORM_STATS_QUERY } from '@/graphql/queries'
import type { HeatmapDay } from '@/graphql/types'
import { languageColor } from '@/lib/utils'

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:17642'
const SIGN_IN = `${API_URL}/api/v1/auth/github`
const SHOWCASE_USER = 'danielmoliari'

const SHOWCASE_QUERY = gql`
  query PublicProfileLanding($username: String!) {
    publicProfile(username: $username) {
      username
      displayName
      avatarUrl
      totalCommits
      activeDays
      currentStreak
      longestStreak
      topLanguages { name percent }
      recentActivity { date count level }
      trackedRepos { fullName }
    }
  }
`

interface Showcase {
  username: string
  displayName: string
  avatarUrl: string | null
  totalCommits: number
  activeDays: number
  currentStreak: number | null
  longestStreak: number | null
  topLanguages: { name: string; percent: number }[]
  recentActivity: HeatmapDay[]
  trackedRepos: { fullName: string }[] | null
}

function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}k`
  return String(n)
}

/** Amostra determinística usada só enquanto o perfil real carrega ou se a API não responder. */
function sampleActivity(): HeatmapDay[] {
  const out: HeatmapDay[] = []
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  for (let i = 0; i < 210; i++) {
    const d = new Date(today.getTime() - i * 86_400_000)
    const r = (((i * 7919 + 104729) * 9301 + 49297) % 233280) / 233280
    const dow = d.getUTCDay()
    const on = dow === 0 || dow === 6 ? r > 0.7 : r > 0.25
    const count = on ? Math.round(r * 12) + 1 : 0
    out.push({ date: d.toISOString(), count, level: count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 10 ? 3 : 4 })
  }
  return out
}

/** Rabisco vermelhão que se desenha embaixo de uma palavra. */
function InkUnderline() {
  return (
    <svg viewBox="0 0 400 20" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-[0.28em] w-full overflow-visible" aria-hidden="true">
      <path
        d="M3 14 C 70 4, 140 18, 210 9 S 340 6, 397 12"
        fill="none"
        stroke="#ff5a26"
        strokeWidth="5"
        strokeLinecap="round"
        pathLength={1}
        style={{ strokeDasharray: 1, strokeDashoffset: 1, animation: 'draw-line 900ms cubic-bezier(0.22,1,0.36,1) 900ms forwards' }}
      />
    </svg>
  )
}

function RepoSearchBar() {
  const router = useRouter()
  const [query, setQuery] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = query.trim()
    if (!trimmed) return
    const parts = trimmed.replace(/^https?:\/\/github\.com\//, '').split('/')
    if (parts.length >= 2) router.push(`/r/${parts[0]}/${parts[1]}`)
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full max-w-md items-center gap-2" role="search">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Analyze a public repository"
          placeholder="owner/repo: analyze any public repo"
          className="h-11 w-full rounded-lg border border-border-2 bg-surface pl-10 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/30"
        />
      </div>
      <Button type="submit" variant="outline" className="h-11 shrink-0">
        Analyze
      </Button>
    </form>
  )
}

/* ── mini ilustrações das entradas do registro (decorativas, não são dados) ── */

function MiniHalftone() {
  const rows = 5
  const cols = 16
  return (
    <svg viewBox="0 0 160 56" className="w-full max-w-[260px]" aria-hidden="true">
      {Array.from({ length: cols }).map((_, c) =>
        Array.from({ length: rows }).map((__, r) => {
          const k = (((c * 5 + r) * 9301 + 49297) % 233280) / 233280
          const rad = k < 0.3 ? 0.9 : 1.6 + k * 3.2
          return <circle key={`${c}-${r}`} cx={5 + c * 10} cy={6 + r * 11} r={rad} fill={k < 0.3 ? '#efe8d6' : '#ff5a26'} opacity={k < 0.3 ? 0.2 : 1} />
        }),
      )}
    </svg>
  )
}

function MiniTape() {
  const bars = [3, 5, 2, 0, 6, 4, 7, 5, 8, 6, 9, 7, 10, 8]
  return (
    <svg viewBox="0 0 160 56" className="w-full max-w-[260px]" aria-hidden="true">
      <line x1="0" x2="160" y1="48.5" y2="48.5" stroke="rgba(238,229,205,0.2)" />
      {bars.map((b, i) =>
        b === 0 ? (
          <circle key={i} cx={6 + i * 11} cy={45} r={1.6} fill="#8a836f" />
        ) : (
          <rect key={i} x={3 + i * 11} y={46 - b * 4} width={6} height={b * 4} rx={3} fill={i > 3 ? '#ff5a26' : '#5c5646'} />
        ),
      )}
      <line x1="50" x2="154" y1="53" y2="53" stroke="#ff5a26" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function MiniPairs() {
  const a = [4, 7, 5, 9, 6, 8, 10]
  const b = [1, 3, 2, 4, 2, 5, 6]
  return (
    <svg viewBox="0 0 160 56" className="w-full max-w-[260px]" aria-hidden="true">
      <line x1="0" x2="160" y1="50.5" y2="50.5" stroke="rgba(238,229,205,0.2)" />
      {a.map((v, i) => (
        <g key={i}>
          <rect x={6 + i * 22} y={50 - v * 4.4} width={8} height={v * 4.4} rx={2} fill="#efe8d6" opacity={0.55} />
          <rect x={15 + i * 22} y={50 - b[i]! * 4.4} width={8} height={b[i]! * 4.4} rx={2} fill="#ff5a26" />
        </g>
      ))}
    </svg>
  )
}

function MiniBars() {
  const rows = [
    ['feature', 0.78, '#ff5a26'],
    ['fix', 0.46, '#e8b04a'],
    ['chore', 0.24, '#8fa7d1'],
  ] as const
  return (
    <svg viewBox="0 0 160 56" className="w-full max-w-[260px]" aria-hidden="true">
      {rows.map(([, w, c], i) => (
        <g key={i}>
          <rect x="0" y={6 + i * 17} width="160" height="8" rx="4" fill="rgba(238,229,205,0.08)" />
          <rect x="0" y={6 + i * 17} width={160 * w} height="8" rx="4" fill={c} />
        </g>
      ))}
    </svg>
  )
}

function MiniLine() {
  const pts = [34, 30, 36, 28, 31, 22, 26, 18, 20, 12, 15, 8]
  const d = pts.map((y, i) => `${i === 0 ? 'M' : 'L'}${(i * 160) / 11} ${y + 6}`).join(' ')
  return (
    <svg viewBox="0 0 160 56" className="w-full max-w-[260px]" aria-hidden="true">
      <path d={d} fill="none" stroke="#ff5a26" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="160" cy="14" r="3.4" fill="#ff5a26" />
    </svg>
  )
}

function MiniCard() {
  return (
    <div className="paper w-full max-w-[220px] -rotate-2 rounded-lg p-3" aria-hidden="true">
      <div className="mb-2 flex items-center gap-2">
        <span className="h-5 w-5 rounded-full bg-ink/80" />
        <span className="h-2 w-16 rounded bg-ink/70" />
      </div>
      <div className="flex gap-1.5">
        {[0.9, 1.4, 2.2, 1.2, 2.8, 1.8].map((r, i) => (
          <span key={i} className="block rounded-full bg-[#c93a0f]" style={{ width: r * 4, height: r * 4, opacity: 0.5 + r / 6 }} />
        ))}
      </div>
    </div>
  )
}

const ENTRIES = [
  { title: 'Contribution heatmap', desc: 'Every commit, every day, as a dot of ink. Consistency stops being a feeling and becomes something you can see.', viz: <MiniHalftone /> },
  { title: 'Streak tracking', desc: 'Your streak is kept alive and you get a warning before it is at risk, so you never lose it by accident.', viz: <MiniTape /> },
  { title: 'Commits and PRs, over time', desc: 'Commits, pull requests and reviews side by side. See how your output moves week over week.', viz: <MiniPairs /> },
  { title: 'PR insights', desc: 'Features, fixes and chores, sorted for you. Merge more, review faster, ship with confidence.', viz: <MiniBars /> },
  { title: 'Growth trends', desc: 'Are you shipping more than last month? reflog answers without you digging for it.', viz: <MiniLine /> },
  { title: 'A public page of your own', desc: 'Your developer identity in one link. Put it in your bio, your README or your next application.', viz: <MiniCard /> },
]

const TEAM_FEATURES = [
  { Icon: BarChart2, title: 'Team dashboard', desc: "See who's shipping, who's reviewing and how the team moves as a whole, from GitHub data." },
  { Icon: AlertTriangle, title: 'Health signals', desc: 'Spot overload and bottlenecks before they become problems.' },
  { Icon: FileText, title: 'Executive reports', desc: 'Engineering summaries ready to share in retros or when onboarding someone new.' },
  { Icon: ShieldCheck, title: 'Access and privacy', desc: 'Connect your GitHub org, set roles, control what each person can see.' },
  { Icon: MessageSquare, title: 'Slack integration', desc: 'Your weekly team pulse, delivered to your engineering channel.' },
  { Icon: TrendingUp, title: 'Growth tracking', desc: 'Watch new devs ramp up and established ones keep momentum.' },
]

export default function LandingPage() {
  const { data: statsData } = useQuery<{ platformStats: { userCount: number; commitCount: number } }>(PLATFORM_STATS_QUERY)
  const { data: showData } = useQuery<{ publicProfile: Showcase | null }>(SHOWCASE_QUERY, {
    variables: { username: SHOWCASE_USER },
    errorPolicy: 'ignore',
  })
  const stats = statsData?.platformStats
  const show = showData?.publicProfile ?? null
  const sample = useMemo(sampleActivity, [])
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  const activity = show?.recentActivity ?? sample
  const streak = show?.currentStreak ?? null

  return (
    <div className="min-h-screen overflow-x-clip bg-bg text-slate-100">
      <AuthRedirect />

      {/* Nav */}
      <nav className={`fixed inset-x-0 top-0 z-50 transition-[background-color,border-color] duration-300 ${scrolled ? 'border-b border-border bg-bg/85 backdrop-blur-md' : 'border-b border-transparent'}`}>
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-5 sm:px-8">
          <BrandLogo />
          <div className="flex items-center gap-6">
            <Link href="#log" className="hidden text-sm text-slate-400 transition-colors hover:text-slate-50 sm:block">What it records</Link>
            <Link href="#pricing" className="hidden text-sm text-slate-400 transition-colors hover:text-slate-50 sm:block">Pricing</Link>
            <Button asChild size="sm">
              <a href={SIGN_IN}>Connect GitHub</a>
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative px-5 pb-16 pt-32 sm:px-8 sm:pt-40">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[640px] opacity-[0.14]" style={{ background: 'radial-gradient(60% 60% at 15% 0%, #ff5a26, transparent 70%)' }} />
        <div className="relative mx-auto max-w-[1240px]">
          <Reveal>
            <p className="label mb-6 flex items-center gap-3">
              <span className="inline-block h-px w-8 bg-accent" /> Strava for developers
            </p>
          </Reveal>
          <h1 className="font-display text-[46px] font-medium leading-[0.95] tracking-[-0.03em] text-slate-50 sm:text-[96px] lg:text-[128px]">
            <Reveal as="span" className="block" delay={60}>Your commits,</Reveal>
            <Reveal as="span" className="block" delay={160}>
              kept{' '}
              <span className="relative inline-block italic text-accent">
                on the record.
                <InkUnderline />
              </span>
            </Reveal>
          </h1>

          <div className="mt-12 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-end">
            <Reveal delay={300}>
              <p className="max-w-xl text-lg leading-relaxed text-slate-300">
                reflog turns your GitHub history into a training log: streaks, a heatmap that reads like a print, pull requests, and the hours you really work. Connect once. Read it like a logbook.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button asChild size="lg" className="gap-2.5">
                  <a href={SIGN_IN}>
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
                      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" />
                    </svg>
                    Connect with GitHub
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href={`/u/${SHOWCASE_USER}`}>See a real profile</Link>
                </Button>
              </div>
              <p className="label mt-5">Free forever · No credit card · Connects in 30 seconds</p>
              <div className="mt-8">
                <RepoSearchBar />
              </div>
            </Reveal>

            {/* O número vivo: a sequência real de um perfil real */}
            <Reveal delay={420} className="lg:justify-self-end">
              <div className="relative">
                <p className="label mb-2">{show ? `Live from @${show.username}` : 'Sample log'}</p>
                <div className="flex items-baseline gap-4">
                  <span className="font-display text-[132px] font-medium leading-[0.8] tracking-tight text-slate-50 sm:text-[176px]">
                    {streak !== null ? <CountUp value={streak} duration={1600} /> : '15'}
                  </span>
                  <span className="font-display text-3xl italic text-slate-400">days<br />in a row</span>
                </div>
              </div>
            </Reveal>
          </div>

          {/* O registro de um ano, ao vivo */}
          <Reveal delay={520} className="mt-16 rounded-2xl border border-border bg-surface/60 p-5 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <p className="label">Every day, one dot</p>
              <p className="label hidden sm:block">Hover a dot to read the entry</p>
            </div>
            <Heatmap data={activity} hideLegend />
            <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-border pt-4">
              <p className="text-sm text-slate-400">
                <span className="tabular text-slate-100">{show ? show.totalCommits.toLocaleString('en-US') : '784'}</span> commits
              </p>
              <p className="text-sm text-slate-400">
                <span className="tabular text-slate-100">{show ? show.activeDays : '90'}</span> active days
              </p>
              <p className="text-sm text-slate-400">
                <span className="tabular text-slate-100">{show?.trackedRepos?.length ?? 4}</span> public repos
              </p>
              <Link href={`/u/${SHOWCASE_USER}`} className="ml-auto inline-flex items-center gap-1.5 text-sm text-accent hover:underline">
                Open this profile <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Faixa de números da plataforma */}
      <section className="border-y border-border bg-surface/50 px-5 py-10 sm:px-8">
        <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-8 sm:grid-cols-4">
          {[
            { value: stats ? formatCount(stats.commitCount) : '...', label: 'Commits tracked' },
            { value: stats ? formatCount(stats.userCount) : '...', label: 'Developers joined' },
            { value: '6', label: 'Metrics per repo' },
            { value: 'Free', label: 'To get started' },
          ].map(({ value, label }) => (
            <div key={label}>
              <p className="font-display text-5xl font-medium leading-none text-slate-50">{value}</p>
              <p className="label mt-3">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* O que entra no registro */}
      <section id="log" className="px-5 py-28 sm:px-8">
        <div className="mx-auto max-w-[1240px]">
          <Reveal>
            <p className="label mb-4">What goes in the log</p>
            <h2 className="font-display max-w-3xl text-5xl font-medium leading-[1] text-slate-50 sm:text-7xl">
              Built for people who <span className="italic text-accent">keep score</span> of their own work.
            </h2>
          </Reveal>
          <ol className="mt-16 border-t border-border-2">
            {ENTRIES.map((e, i) => (
              <Reveal as="li" key={e.title} delay={60} className="group grid items-center gap-5 border-b border-border py-8 transition-colors duration-300 hover:bg-surface/50 sm:grid-cols-[110px_1fr_280px] sm:gap-10 sm:px-4">
                <span className="tabular text-sm text-accent">HEAD@{`{${i}}`}</span>
                <div>
                  <h3 className="font-display text-3xl font-medium text-slate-50 sm:text-4xl">{e.title}</h3>
                  <p className="mt-2 max-w-xl leading-relaxed text-slate-400">{e.desc}</p>
                </div>
                <div className="flex justify-start sm:justify-end">
                  <div className="w-full max-w-[260px] opacity-90 transition-[opacity,transform] duration-500 group-hover:scale-[1.04] group-hover:opacity-100 sm:origin-right">{e.viz}</div>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* Página pública: a folha impressa */}
      <section className="px-5 pb-28 sm:px-8">
        <div className="mx-auto grid max-w-[1240px] items-center gap-14 overflow-hidden rounded-3xl border border-border bg-surface px-6 py-14 sm:px-14 lg:grid-cols-2">
          <Reveal>
            <p className="label mb-4">Public profile</p>
            <h2 className="font-display text-5xl font-medium leading-[1] text-slate-50 sm:text-6xl">
              Your record, <span className="italic text-accent">printed</span> for anyone to read.
            </h2>
            <p className="mt-6 max-w-md leading-relaxed text-slate-400">
              Every reflog user gets a public page at <span className="font-mono text-sm text-slate-200">reflog.app/u/you</span>. Share it in your GitHub bio, on LinkedIn or in your README. It updates live with your real numbers.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild>
                <a href={SIGN_IN}>Create your profile</a>
              </Button>
              <Button asChild variant="ghost" className="gap-1.5">
                <Link href={`/u/${SHOWCASE_USER}`}>See an example <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
              </Button>
            </div>
          </Reveal>

          <Reveal delay={150} className="flex justify-center">
            <Link href={`/u/${SHOWCASE_USER}`} className="paper group block w-full max-w-sm -rotate-2 rounded-2xl p-6 transition-transform duration-500 hover:-translate-y-1 hover:rotate-0" aria-label="Open example profile">
              <div className="flex items-center justify-between border-b border-ink/15 pb-3">
                <span className="label !text-ink/60">reflog · public log</span>
                <Stamp size={44} className="-rotate-12" />
              </div>
              <div className="mt-4 flex items-center gap-3">
                {show?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={show.avatarUrl} alt="" className="h-12 w-12 rounded-full object-cover ring-2 ring-ink/80 ring-offset-2 ring-offset-paper" />
                ) : (
                  <span className="h-12 w-12 rounded-full bg-ink/80" />
                )}
                <div>
                  <p className="font-display text-2xl leading-none text-ink">{show?.displayName ?? 'Daniel Moliari'}</p>
                  <p className="mt-1 font-mono text-xs text-[#c93a0f]">@{show?.username ?? SHOWCASE_USER}</p>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-3 divide-x divide-ink/15 border-y border-ink/15 text-center">
                {[
                  [String(show?.currentStreak ?? 15), 'Streak'],
                  [formatCount(show?.totalCommits ?? 784), 'Commits'],
                  [String(show?.trackedRepos?.length ?? 4), 'Repos'],
                ].map(([v, l]) => (
                  <div key={l} className="py-3">
                    <p className="font-display text-3xl leading-none text-ink">{v}</p>
                    <p className="label mt-1.5 !text-[9px] !text-ink/60">{l}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-ink/10">
                {(show?.topLanguages ?? [{ name: 'TypeScript', percent: 80 }, { name: 'HTML', percent: 18.6 }]).slice(0, 5).map((l) => (
                  <div key={l.name} style={{ width: `${Math.max(l.percent, 1)}%`, backgroundColor: languageColor(l.name) }} />
                ))}
              </div>
              <p className="mt-2 text-[11px] text-ink/65">{(show?.topLanguages ?? [{ name: 'TypeScript' }, { name: 'HTML' }]).slice(0, 4).map((l) => l.name).join(' · ')}</p>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Team */}
      <section id="team" className="border-t border-border px-5 py-28 sm:px-8">
        <div className="mx-auto max-w-[1240px]">
          <Reveal className="max-w-3xl">
            <p className="label mb-4 text-accent">Team plan · coming soon</p>
            <h2 className="font-display text-5xl font-medium leading-[1] text-slate-50 sm:text-6xl">
              Your team, finally <span className="italic text-accent">legible</span>.
            </h2>
            <p className="mt-5 max-w-xl leading-relaxed text-slate-400">
              Real signals from GitHub, with no surveys, standups or spreadsheets. Built for managers who lead with data, not gut feel.
            </p>
          </Reveal>

          <div className="mt-14 grid gap-x-12 gap-y-0 md:grid-cols-2 lg:grid-cols-3">
            {TEAM_FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={i * 50} className="border-t border-border py-7">
                <f.Icon className="mb-4 h-5 w-5 text-accent" aria-hidden="true" />
                <h3 className="font-display text-2xl text-slate-50">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.desc}</p>
              </Reveal>
            ))}
          </div>

          <div className="mt-10 flex flex-col items-start gap-3">
            <p className="text-sm text-slate-400">
              Starting at <span className="font-semibold text-slate-100">$49/mo</span> for teams up to 5 devs. No per-seat pricing.
            </p>
            <TeamWaitlistForm source="landing" compact />
            <p className="label">Expected launch Q3 2026 · No charge until launch</p>
          </div>
        </div>
      </section>

      <PricingSection />

      {/* Chamada final */}
      <section className="relative overflow-hidden px-5 py-32 sm:px-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[420px] opacity-[0.16]" style={{ background: 'radial-gradient(50% 70% at 50% 100%, #ff5a26, transparent 70%)' }} />
        <div className="relative mx-auto max-w-[1240px] text-center">
          <Reveal>
            <Stamp size={96} className="mx-auto mb-8 -rotate-12" />
            <h2 className="font-display text-6xl font-medium leading-[0.95] tracking-[-0.03em] text-slate-50 sm:text-[112px]">
              Start the <span className="italic text-accent">log.</span>
            </h2>
            <p className="mx-auto mt-6 max-w-md text-slate-400">Connect GitHub and see your dashboard in under a minute.</p>
            <Button asChild size="lg" className="mt-9 gap-2.5">
              <a href={SIGN_IN}>
                Connect with GitHub, it&apos;s free <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </Button>
          </Reveal>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border px-5 py-8 sm:px-8">
        <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-between gap-4 sm:flex-row">
          <BrandLogo size="sm" href="/" />
          <div className="flex items-center gap-6 text-xs text-slate-500">
            <Link href="#log" className="transition-colors hover:text-slate-200">What it records</Link>
            <Link href="#pricing" className="transition-colors hover:text-slate-200">Pricing</Link>
            <Link href={`/u/${SHOWCASE_USER}`} className="transition-colors hover:text-slate-200">Example profile</Link>
          </div>
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} reflog</p>
        </div>
      </footer>
    </div>
  )
}
