import type { Metadata } from 'next'
import Link from 'next/link'
import { ExternalLink, Users, ArrowLeft, ArrowRight } from 'lucide-react'
import { ssrGraphQL } from '@/lib/graphql-ssr'
import { formatNumber, formatRelative, languageColor } from '@/lib/utils'
import { BrandLogo } from '@/components/brand-logo'

const REPO_QUERY = `
  query SearchRepo($owner: String!, $repo: String!) {
    searchRepo(owner: $owner, repo: $repo) {
      fullName description primaryLanguage
      stars forks openIssues sizeKb totalFiles
      createdAt pushedAt homepage topics
      languages { name bytes percent }
      contributors { login avatarUrl contributions }
      weeklyCommits { week total }
      punchCard { day hour count }
      fileExtensions { ext count }
    }
  }
`

interface RepoData {
  fullName: string
  description?: string
  primaryLanguage?: string
  stars: number
  forks: number
  openIssues: number
  sizeKb: number
  totalFiles: number
  createdAt: string
  pushedAt: string
  homepage?: string
  topics: string[]
  languages: { name: string; bytes: number; percent: number }[]
  contributors: { login: string; avatarUrl?: string; contributions: number }[]
  weeklyCommits: { week: number; total: number }[]
  punchCard: { day: number; hour: number; count: number }[]
  fileExtensions: { ext: string; count: number }[]
}

interface PageProps {
  params: Promise<{ owner: string; repo: string }>
}

async function fetchRepo(owner: string, repo: string): Promise<RepoData | null> {
  const res = await ssrGraphQL<{ searchRepo: RepoData | null }>(REPO_QUERY, { owner, repo })
  return res?.searchRepo ?? null
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { owner, repo } = await params
  const data = await fetchRepo(owner, repo)
  if (!data) return { title: `${owner}/${repo} | reflog` }
  return {
    title: `${data.fullName} | reflog`,
    description: data.description ?? `Repository analysis for ${data.fullName}`,
  }
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** Cartão de ponto: dia x hora em meio-tom (o raio do ponto é o volume de commits). */
function PunchCardChart({ data }: { data: { day: number; hour: number; count: number }[] }) {
  const maxCount = Math.max(...data.map((d) => d.count), 1)
  const grid: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0))
  for (const slot of data) grid[slot.day]![slot.hour] = slot.count
  const peak = data.reduce((best, s) => (s.count > best.count ? s : best), data[0] ?? { day: 0, hour: 0, count: 0 })
  const STEP = 26
  const LEFT = 36
  const W = LEFT + 24 * STEP
  const H = 20 + 7 * STEP

  return (
    <div>
      {peak.count > 0 && (
        <p className="mb-4 text-sm text-slate-400">
          Busiest slot: <span className="text-slate-50">{DAYS[peak.day]} at {String(peak.hour).padStart(2, '0')}:00</span>
          <span className="tabular ml-2 text-xs text-slate-500">{peak.count} commits</span>
        </p>
      )}
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[560px] w-full" role="img" aria-label="Commits by day of week and hour">
          {Array.from({ length: 24 }, (_, h) =>
            h % 3 === 0 ? (
              <text key={h} x={LEFT + h * STEP + STEP / 2} y={11} textAnchor="middle" fontSize={10} fill="#8a836f" fontFamily="var(--font-jetbrains), monospace">
                {String(h).padStart(2, '0')}
              </text>
            ) : null,
          )}
          {grid.map((hours, day) => (
            <g key={day}>
              <text x={0} y={20 + day * STEP + STEP / 2 + 3} fontSize={10} fill="#8a836f" fontFamily="var(--font-jetbrains), monospace">
                {DAYS[day]!.toUpperCase()}
              </text>
              {hours.map((count, hour) => {
                const k = count / maxCount
                return (
                  <circle key={hour} cx={LEFT + hour * STEP + STEP / 2} cy={20 + day * STEP + STEP / 2} r={count > 0 ? 2 + Math.sqrt(k) * (STEP / 2 - 2) : 1.3} fill={count > 0 ? '#ff5a26' : '#efe8d6'} opacity={count > 0 ? 0.35 + k * 0.65 : 0.16}>
                    {count > 0 && <title>{`${DAYS[day]} ${hour}:00, ${count} commits`}</title>}
                  </circle>
                )
              })}
            </g>
          ))}
        </svg>
      </div>
    </div>
  )
}

function CommitSparkline({ weeks }: { weeks: { week: number; total: number }[] }) {
  if (!weeks.length || weeks.every((w) => w.total === 0)) return null
  const max = Math.max(...weeks.map((w) => w.total), 1)
  const totalCommits = weeks.reduce((s, w) => s + w.total, 0)
  const activeWeeks = weeks.filter((w) => w.total > 0).length

  return (
    <div>
      <div className="mb-5 flex items-end justify-between">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-6xl font-medium leading-none text-slate-50">{formatNumber(totalCommits)}</span>
          <span className="label">commits · last 52 weeks</span>
        </div>
        <span className="label">{activeWeeks} active weeks</span>
      </div>
      <div className="flex items-end gap-[3px]" style={{ height: 96 }}>
        {weeks.map((w, i) => {
          const h = w.total > 0 ? Math.max(4, (w.total / max) * 96) : 3
          const label = new Date(w.week * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          return (
            <div
              key={i}
              title={`${label}: ${w.total} commits`}
              className="flex-1 cursor-default rounded-full transition-opacity hover:opacity-100"
              style={{ height: h, backgroundColor: w.total > 0 ? '#ff5a26' : '#3a362c', opacity: w.total > 0 ? 0.55 + (w.total / max) * 0.45 : 0.6 }}
            />
          )
        })}
      </div>
      <div className="mt-2 flex" style={{ height: 14 }}>
        {weeks.map((w, i) => {
          const d = new Date(w.week * 1000)
          return (
            <div key={i} className="flex-1 overflow-visible whitespace-nowrap font-mono text-[9px] uppercase text-slate-600">
              {d.getDate() <= 7 ? d.toLocaleDateString('en-US', { month: 'short' }) : ''}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function LanguageBar({ languages }: { languages: RepoData['languages'] }) {
  return (
    <div className="space-y-4">
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-2">
        {languages.map((l) => (
          <div key={l.name} style={{ width: `${l.percent}%`, backgroundColor: languageColor(l.name) }} title={`${l.name}: ${l.percent}%`} />
        ))}
      </div>
      <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
        {languages.map((l) => (
          <li key={l.name} className="flex items-center gap-2 border-b border-border py-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: languageColor(l.name) }} />
            <span className="truncate text-sm text-slate-200">{l.name}</span>
            <span className="tabular ml-auto shrink-0 text-xs text-slate-400">{l.percent}%</span>
          </li>
        ))}
      </ul>
      <p className="label flex justify-between">
        <span>{formatNumber(languages.reduce((s, l) => s + l.bytes, 0))} bytes</span>
        <span>{languages.length} languages</span>
      </p>
    </div>
  )
}

function FileExtChart({ extensions, totalFiles }: { extensions: RepoData['fileExtensions']; totalFiles: number }) {
  const maxCount = extensions[0]?.count ?? 1
  return (
    <div className="space-y-2.5">
      {extensions.slice(0, 10).map((e) => (
        <div key={e.ext} className="flex items-center gap-3">
          <span className="tabular w-12 shrink-0 text-right text-[11px] text-slate-400">.{e.ext}</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-slate-400/60" style={{ width: `${(e.count / maxCount) * 100}%` }} />
          </div>
          <span className="tabular w-10 shrink-0 text-right text-[11px] text-slate-400">{e.count}</span>
        </div>
      ))}
      <p className="label pt-2">{totalFiles.toLocaleString('en-US')} total files</p>
    </div>
  )
}

function Panel({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-6 sm:p-7">
      <div className="mb-6">
        <h2 className="font-display text-2xl text-slate-50">{title}</h2>
        {sub && <p className="label mt-2">{sub}</p>}
      </div>
      {children}
    </section>
  )
}

export default async function RepoPage({ params }: PageProps) {
  const { owner, repo } = await params
  const data = await fetchRepo(owner, repo)

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg px-4">
        <div className="text-center">
          <p className="font-display text-8xl text-slate-700">404</p>
          <p className="mt-2 text-slate-300">Repository not found</p>
          <p className="mb-6 mt-1 font-mono text-sm text-slate-500">{owner}/{repo}</p>
          <Link href="/" className="text-sm text-accent hover:underline">Back to reflog</Link>
        </div>
      </main>
    )
  }

  const primaryColor = languageColor(data.primaryLanguage)
  const sizeLabel = data.sizeKb > 1024 ? `${(data.sizeKb / 1024).toFixed(1)} MB` : `${data.sizeKb} KB`
  const ageYears = ((Date.now() - new Date(data.createdAt).getTime()) / (1000 * 60 * 60 * 24 * 365)).toFixed(1)
  const hasPunchCard = data.punchCard.some((s) => s.count > 0)
  const hasActivity = data.weeklyCommits.some((w) => w.total > 0)

  const specs = [
    { value: formatNumber(data.stars), label: 'stars' },
    { value: formatNumber(data.forks), label: 'forks' },
    { value: String(data.openIssues), label: 'open issues' },
    { value: sizeLabel, label: 'on disk' },
    { value: data.totalFiles.toLocaleString('en-US'), label: 'files' },
    { value: `${ageYears}y`, label: 'old' },
    { value: formatRelative(data.pushedAt), label: 'last push' },
  ]

  return (
    <main className="min-h-screen bg-bg text-slate-100">
      <nav className="sticky top-0 z-10 border-b border-border bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 md:px-6">
          <BrandLogo />
          <Link href={`https://github.com/${data.fullName}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs text-slate-400 transition-colors hover:text-slate-100">
            View on GitHub <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      </nav>

      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 md:px-6">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-slate-500 transition-colors hover:text-slate-200">
          <ArrowLeft className="h-3 w-3" aria-hidden="true" /> Search another repo
        </Link>

        {/* Cabeçalho: a folha de rosto do repositório */}
        <header className="relative overflow-hidden rounded-3xl border border-border bg-surface px-6 py-10 sm:px-12 sm:py-14">
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-[0.18] blur-3xl" style={{ background: `radial-gradient(closest-side, ${primaryColor}, transparent)` }} />
          <p className="label relative mb-4 flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: primaryColor }} />
            Repository log · {data.primaryLanguage ?? 'mixed'}
          </p>
          <h1 className="relative">
            <span className="block font-mono text-sm text-slate-500">{owner}/</span>
            <span className="font-display block break-words text-5xl font-medium leading-[1] text-slate-50 sm:text-7xl">{repo}</span>
          </h1>
          {data.description && <p className="relative mt-5 max-w-2xl text-base leading-relaxed text-slate-300">{data.description}</p>}
          {data.homepage && (
            <a href={data.homepage.startsWith('http') ? data.homepage : `https://${data.homepage}`} target="_blank" rel="noopener noreferrer" className="relative mt-4 inline-flex items-center gap-1.5 text-sm text-accent hover:underline">
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> {data.homepage.replace(/^https?:\/\//, '')}
            </a>
          )}

          <dl className="relative mt-10 grid grid-cols-2 gap-y-6 border-t border-border-2 pt-6 sm:grid-cols-4 lg:grid-cols-7">
            {specs.map(({ value, label }) => (
              <div key={label}>
                <dd className="font-display text-3xl font-medium leading-none text-slate-50">{value}</dd>
                <dt className="label mt-2">{label}</dt>
              </div>
            ))}
          </dl>

          {data.topics.length > 0 && (
            <div className="relative mt-6 flex flex-wrap gap-2">
              {data.topics.map((t) => (
                <span key={t} className="rounded-full border border-accent/30 px-2.5 py-1 font-mono text-[11px] text-accent">{t}</span>
              ))}
            </div>
          )}
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
          <Panel title="Languages" sub="by bytes of code">
            {data.languages.length > 0 ? <LanguageBar languages={data.languages} /> : <p className="text-xs text-slate-500">No language data</p>}
          </Panel>
          <Panel title="File types" sub="by extension count">
            {data.fileExtensions.length > 0 ? <FileExtChart extensions={data.fileExtensions} totalFiles={data.totalFiles} /> : <p className="text-xs text-slate-500">No file data</p>}
          </Panel>
        </div>

        {hasActivity && (
          <Panel title="Commit activity" sub="weekly, last 52 weeks">
            <CommitSparkline weeks={data.weeklyCommits} />
          </Panel>
        )}

        {hasPunchCard && (
          <Panel title="When commits happen" sub="day by hour, bigger dot = more commits">
            <PunchCardChart data={data.punchCard} />
          </Panel>
        )}

        {data.contributors.length > 0 && (
          <Panel title="Contributors" sub="by commit count">
            <p className="label -mt-3 mb-5 flex items-center gap-1"><Users className="h-3 w-3" aria-hidden="true" /> {data.contributors.length} shown</p>
            <div className="space-y-3">
              {data.contributors.map((c, i) => {
                const maxC = data.contributors[0]?.contributions ?? 1
                const pct = Math.round((c.contributions / maxC) * 100)
                return (
                  <div key={c.login} className="flex items-center gap-3">
                    <span className="tabular w-4 shrink-0 text-right text-[10px] text-slate-600">{i + 1}</span>
                    {c.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.avatarUrl} alt="" className="h-8 w-8 shrink-0 rounded-full ring-1 ring-border-2" />
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[11px] font-semibold text-slate-300">{c.login[0]?.toUpperCase()}</div>
                    )}
                    <a href={`/u/${c.login}`} className="truncate font-mono text-xs text-slate-300 transition-colors hover:text-slate-50">{c.login}</a>
                    <div className="ml-auto flex shrink-0 items-center gap-3">
                      <div className="hidden h-1.5 w-28 overflow-hidden rounded-full bg-surface-2 sm:block">
                        <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="tabular w-20 text-right text-[11px] text-slate-400">{c.contributions.toLocaleString('en-US')} commits</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </Panel>
        )}

        <div className="rounded-3xl border border-border bg-surface px-6 py-14 text-center">
          <BrandLogo size="md" href="/" />
          <p className="font-display mt-6 text-4xl text-slate-50">Track <span className="italic text-accent">your</span> repos on reflog</p>
          <p className="mx-auto mt-3 max-w-sm text-sm text-slate-400">Commit streaks, language drift and health scores: everything GitHub does not show you.</p>
          <Link href="/" className="press mt-7 inline-flex h-12 items-center gap-2 rounded-lg bg-accent px-7 text-[15px] font-semibold text-ink shadow-[0_0_0_1px_rgba(255,90,38,0.4),0_8px_24px_-10px_rgba(255,90,38,0.7)] hover:bg-[#ff6e3f]">
            Connect GitHub, it&apos;s free <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </main>
  )
}
