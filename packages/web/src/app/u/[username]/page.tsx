import type { Metadata } from 'next'
import Link from 'next/link'
import { GitBranch, Code2, Users, Star, MapPin, TrendingUp, ArrowRight } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import { Heatmap } from '@/components/heatmap'
import { Stamp } from '@/components/streak-milestone-card'
import { EmbedCardButton } from '@/components/embed-card-button'
import { ShareButton } from '@/components/share-button'
import { SheetThemeProvider, SheetThemeToggle } from '@/components/sheet-theme'
import { ssrGraphQL } from '@/lib/graphql-ssr'
import { parseSheetTheme, themeQuery } from '@/lib/sheet-theme'
import { SITE_HOST } from '@/lib/site'
import { formatNumber, languageColor } from '@/lib/utils'
import type { PublicProfile } from '@/graphql/types'

const PROFILE_QUERY = `
  query PublicProfile($username: String!) {
    publicProfile(username: $username) {
      username
      displayName
      avatarUrl
      joinedAt
      activeDays
      totalCommits
      totalAdditions
      totalPrs
      avgCommitsPerActiveDay
      currentStreak
      longestStreak
      topLanguages { name bytes percent }
      recentActivity { date count level }
      trackedRepos { fullName language }
    }
  }
`

const PLATFORM_STATS_QUERY = `
  query PlatformStats {
    platformStats { userCount commitCount }
  }
`

const SEARCH_QUERY = `
  query SearchProfile($query: String!) {
    searchProfile(query: $query) {
      source username displayName avatarUrl bio location followers publicRepos
      topLanguages { name percent }
      topRepos { fullName language stargazersCount }
    }
  }
`

interface GithubProfile {
  source: string
  username: string
  displayName: string
  avatarUrl?: string
  bio?: string
  location?: string
  followers?: number
  publicRepos?: number
  topLanguages?: { name: string; percent: number }[]
  topRepos?: { fullName: string; language?: string; stargazersCount: number }[]
}

interface PageProps {
  params: Promise<{ username: string }>
  searchParams: Promise<{ theme?: string | string[] }>
}

async function fetchReflogProfile(username: string): Promise<PublicProfile | null> {
  const data = await ssrGraphQL<{ publicProfile: PublicProfile | null }>(
    PROFILE_QUERY,
    { username },
    { revalidate: 60 },
  )
  return data?.publicProfile ?? null
}

async function fetchGitHubProfile(username: string): Promise<GithubProfile | null> {
  const data = await ssrGraphQL<{ searchProfile: GithubProfile | null }>(
    SEARCH_QUERY,
    { query: username },
    { revalidate: 300 },
  )
  const result = data?.searchProfile ?? null
  if (!result || result.source !== 'github') return null
  return result
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { username } = await params
  const theme = parseSheetTheme((await searchParams).theme)
  const profile = await fetchReflogProfile(username)

  if (profile) {
    const streakBlurb = profile.currentStreak !== null && profile.currentStreak > 0
      ? `${profile.currentStreak}-day streak · `
      : ''
    const description = `${streakBlurb}${formatNumber(profile.totalCommits)} commits · ${profile.activeDays} active days in the last year`
    const title = `${profile.displayName} on reflog`
    // a prévia do link sai no mesmo tema da folha compartilhada
    const image = { url: `/u/${username}/card${themeQuery(theme)}`, width: 1200, height: 627, alt: `${title}: ${description}` }
    return {
      title,
      description,
      openGraph: {
        title, description, type: 'profile',
        url: `/u/${username}${themeQuery(theme)}`,
        images: [image],
      },
      twitter: { card: 'summary_large_image', title, description, images: [image.url] },
    }
  }

  const gh = await fetchGitHubProfile(username)
  if (gh) {
    const title = `${gh.displayName} · GitHub`
    const description = [
      gh.bio,
      gh.followers != null ? `${gh.followers.toLocaleString()} followers` : null,
      gh.publicRepos != null ? `${gh.publicRepos} repos` : null,
    ].filter(Boolean).join(' · ')
    return {
      title,
      description: description || `${gh.username} on GitHub`,
      openGraph: {
        title, description: description || `${gh.username} on GitHub`,
        ...(gh.avatarUrl ? { images: [{ url: gh.avatarUrl }] } : {}),
      },
    }
  }

  return {
    title: 'Profile not found · reflog',
    description: `@${username} was not found on reflog or GitHub.`,
  }
}

function activeDaysLabel(activeDays: number): string | null {
  if (activeDays >= 300) return 'Top 1% most active'
  if (activeDays >= 200) return 'Top 5% most active'
  if (activeDays >= 100) return 'Top 15% most active'
  if (activeDays >= 50) return 'Top 30% most active'
  return null
}

function linesWrittenLabel(totalAdditions: number): string | null {
  if (totalAdditions >= 500_000) return 'Top 5% by lines written'
  if (totalAdditions >= 200_000) return 'Top 15% by lines written'
  if (totalAdditions >= 50_000) return 'Top 30% by lines written'
  return null
}

function prsLabel(totalPrs: number): string | null {
  if (totalPrs >= 500) return 'Top 5% by PRs opened'
  if (totalPrs >= 200) return 'Top 15% by PRs opened'
  if (totalPrs >= 50) return 'Top 30% by PRs opened'
  return null
}

function commitIntensityLabel(avgCommitsPerActiveDay: number): string | null {
  if (avgCommitsPerActiveDay >= 10) return 'Top 10% commit intensity'
  if (avgCommitsPerActiveDay >= 5) return 'Top 25% commit intensity'
  return null
}

function NotFoundState({ username }: { username: string }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center text-center">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-surface-2">
        <GitBranch className="h-7 w-7 text-slate-500" />
      </div>
      <h1 className="font-display text-4xl text-slate-50">No profile found</h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-500">
        <span className="font-mono text-slate-300">@{username}</span> isn&apos;t on reflog yet
        and wasn&apos;t found on GitHub either.
      </p>
      <p className="mt-2 text-xs text-slate-600">Double-check the username, or be the first.</p>
      <Link
        href="/"
        className="mt-8 inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-ink shadow-lg shadow-accent/20 hover:bg-[#ff6e3f] transition-colors"
      >
        Start tracking for free →
      </Link>
    </div>
  )
}

function GitHubProfilePage({ gh }: { gh: GithubProfile }) {
  const initials = gh.displayName.split(/\s+/).map((n) => n[0] ?? '').join('').toUpperCase().slice(0, 2)

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-start sm:text-left">
        <Avatar className="h-24 w-24 ring-2 ring-border-2">
          <AvatarImage src={gh.avatarUrl ?? undefined} alt={gh.displayName} />
          <AvatarFallback className="text-2xl">{initials}</AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 justify-center sm:justify-start flex-wrap">
            <h1 className="font-display text-4xl font-medium text-slate-50 sm:text-5xl">{gh.displayName}</h1>
            <span className="rounded-full border border-border-2 bg-surface-2 px-2.5 py-0.5 text-xs text-slate-500">
              GitHub
            </span>
          </div>
          <p className="mt-1 font-mono text-sm text-slate-500">@{gh.username}</p>
          {gh.bio && <p className="mt-2 text-sm text-slate-400 max-w-prose">{gh.bio}</p>}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600 sm:justify-start">
            {gh.location && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3" />{gh.location}
              </span>
            )}
            {gh.followers != null && (
              <span className="flex items-center gap-1">
                <Users className="h-3 w-3" />{gh.followers.toLocaleString()} followers
              </span>
            )}
            {gh.publicRepos != null && (
              <span className="flex items-center gap-1">
                <GitBranch className="h-3 w-3" />{gh.publicRepos} repos
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Top languages */}
      {gh.topLanguages && gh.topLanguages.length > 0 && (
        <section>
          <Card>
            <p className="mb-4 flex items-center gap-1.5 text-xs font-medium uppercase tracking-widest text-slate-500">
              <Code2 className="h-3 w-3" /> Top languages
            </p>
            <div className="space-y-3">
              {gh.topLanguages.map((lang) => (
                <div key={lang.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: languageColor(lang.name) }} />
                      <span className="text-slate-200 font-medium">{lang.name}</span>
                    </div>
                    <span className="tabular text-slate-500">{lang.percent.toFixed(1)}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${lang.percent}%`, backgroundColor: languageColor(lang.name) }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </section>
      )}

      {/* Top repos */}
      {gh.topRepos && gh.topRepos.length > 0 && (
        <section>
          <Card>
            <p className="mb-4 flex items-center gap-1.5 text-xs font-medium uppercase tracking-widest text-slate-500">
              <GitBranch className="h-3 w-3" /> Top repositories
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {gh.topRepos.slice(0, 12).map((r) => (
                <a
                  key={r.fullName}
                  href={`https://github.com/${r.fullName}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-2 px-3 py-2.5 transition-colors hover:border-border-2 hover:bg-surface-3"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {r.language && (
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: languageColor(r.language) }} />
                    )}
                    <span className="truncate font-mono text-xs text-slate-300 group-hover:text-slate-100">
                      {r.fullName.split('/')[1]}
                    </span>
                  </div>
                  {r.stargazersCount > 0 && (
                    <span className="flex shrink-0 items-center gap-1 text-[11px] text-slate-500">
                      <Star className="h-3 w-3" />{r.stargazersCount.toLocaleString()}
                    </span>
                  )}
                </a>
              ))}
            </div>
          </Card>
        </section>
      )}

      {/* CTA */}
      <footer className="rounded-xl border border-accent/20 bg-gradient-to-br from-accent/5 to-transparent px-6 py-8 text-center">
        <p className="font-display text-2xl text-slate-50">See your own developer story</p>
        <p className="mt-1.5 text-sm text-slate-400 max-w-sm mx-auto">
          Connect GitHub and get your commit streaks, language evolution, and contribution heatmap in one place.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-ink shadow-lg shadow-accent/20 hover:bg-[#ff6e3f] transition-colors"
        >
          Start tracking for free →
        </Link>
        <p className="mt-3 text-[11px] text-slate-600">Free plan · No credit card required</p>
      </footer>
    </div>
  )
}

export default async function PublicProfilePage({ params, searchParams }: PageProps) {
  const { username } = await params
  const theme = parseSheetTheme((await searchParams).theme)

  const [profile, platformStats] = await Promise.all([
    fetchReflogProfile(username),
    ssrGraphQL<{ platformStats: { userCount: number; commitCount: number } }>(
      PLATFORM_STATS_QUERY,
      {},
      { revalidate: 3600 },
    ).then((d) => d?.platformStats ?? null),
  ])

  if (!profile) {
    const gh = await fetchGitHubProfile(username)
    if (!gh) return <NotFoundState username={username} />
    return <GitHubProfilePage gh={gh} />
  }

  const initials = profile.displayName
    .split(/\s+/)
    .map((n) => n[0] ?? '')
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const showStreak = profile.currentStreak !== null && profile.longestStreak !== null
  const enoughUsers = (platformStats?.userCount ?? 0) >= 10
  const rankLabel = enoughUsers ? activeDaysLabel(profile.activeDays) : null
  const linesLabel = enoughUsers ? linesWrittenLabel(profile.totalAdditions) : null
  const prsRankLabel = enoughUsers ? prsLabel(profile.totalPrs) : null
  const intensityLabel = enoughUsers ? commitIntensityLabel(profile.avgCommitsPerActiveDay) : null
  // Only show commit share when there are enough users for it to be meaningful,
  // and cap at 100% to guard against data inconsistencies (e.g. untracked repo metrics).
  const commitSharePct =
    platformStats && platformStats.commitCount > 0 && platformStats.userCount >= 10
      ? Math.min((profile.totalCommits / platformStats.commitCount) * 100, 100).toFixed(1)
      : null

  const langs = profile.topLanguages
  const pills = [rankLabel, linesLabel, prsRankLabel, intensityLabel].filter(Boolean) as string[]
  const joined = new Date(profile.joinedAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  return (
    <SheetThemeProvider initial={theme}>
    <div className="space-y-6">
      {/* Barra de ações (fica na tinta, fora do papel) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="label">The record of @{profile.username}</p>
        <div className="flex flex-wrap items-center gap-2">
          <SheetThemeToggle />
          <ShareButton username={profile.username} totalCommits={profile.totalCommits} currentStreak={profile.currentStreak} activeDays={profile.activeDays} />
          <EmbedCardButton username={profile.username} />
        </div>
      </div>

      {/* A folha impressa */}
      <article className="paper sheet relative overflow-hidden rounded-[22px] px-6 py-8 sm:px-12 sm:py-12">
        <div className="flex items-start justify-between gap-6 border-b border-ink/15 pb-5">
          <p className="label !text-ink/60">reflog · public log</p>
          <p className="label !text-ink/60">On the record since {joined}</p>
        </div>

        <header className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-center">
          <Avatar className="h-24 w-24 shrink-0 ring-2 ring-ink/80 ring-offset-4 ring-offset-paper">
            <AvatarImage src={profile.avatarUrl ?? undefined} alt={profile.displayName} />
            <AvatarFallback className="bg-paper-2 text-2xl text-ink">{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h1 className="font-display text-5xl font-medium leading-[0.95] text-ink sm:text-7xl">{profile.displayName}</h1>
            <p className="mt-3 font-mono text-sm text-press">@{profile.username}</p>
          </div>
          <Stamp size={120} className="ml-auto hidden -rotate-12 opacity-90 lg:block" />
        </header>

        {/* Os três números */}
        <section className="mt-10 grid grid-cols-1 border-y border-ink/15 sm:grid-cols-3 sm:divide-x sm:divide-ink/15">
          {showStreak && (
            <div className="py-6 sm:pr-8">
              <p className="label !text-ink/60">Current streak</p>
              <p className="font-display mt-3 flex items-baseline gap-2 leading-none text-press">
                <span className="text-[92px] font-medium">{profile.currentStreak}</span>
                <span className="text-xl italic text-ink/60">days</span>
              </p>
              <p className="mt-2 text-xs text-ink/60">Best: {profile.longestStreak} days</p>
            </div>
          )}
          <div className="border-t border-ink/15 py-6 sm:border-t-0 sm:px-8">
            <p className="label !text-ink/60">Total commits</p>
            <p className="font-display mt-3 text-[92px] font-medium leading-none text-ink">{formatNumber(profile.totalCommits)}</p>
            <p className="mt-2 text-xs text-ink/60">All-time on tracked repos</p>
          </div>
          <div className="border-t border-ink/15 py-6 sm:border-t-0 sm:pl-8">
            <p className="label !text-ink/60">Active days</p>
            <p className="font-display mt-3 flex items-baseline gap-2 leading-none text-ink">
              <span className="text-[92px] font-medium">{profile.activeDays}</span>
              <span className="text-xl italic text-ink/60">/ 365</span>
            </p>
            <p className="mt-2 text-xs text-ink/60">Last 12 months</p>
          </div>
        </section>

        {/* Números menores */}
        <section className="grid grid-cols-3 divide-x divide-ink/15 border-b border-ink/15">
          {[
            ['Lines written', formatNumber(profile.totalAdditions), 'all time'],
            ['PRs opened', formatNumber(profile.totalPrs), 'all time'],
            ['Commits / active day', String(profile.avgCommitsPerActiveDay), 'avg intensity'],
          ].map(([l, v, sub], i) => (
            <div key={l} className={`py-5 ${i === 0 ? 'pr-4' : 'px-4'}`}>
              <p className="label !text-ink/60 !text-[10px]">{l}</p>
              <p className="font-display mt-2 text-4xl font-medium leading-none text-ink">{v}</p>
              <p className="mt-1.5 text-[11px] text-ink/60">{sub}</p>
            </div>
          ))}
        </section>

        {(pills.length > 0 || commitSharePct) && (
          <div className="mt-6 flex flex-wrap gap-2">
            {pills.map((p) => (
              <span key={p} className="inline-flex items-center gap-1.5 rounded-full border border-press/40 px-3 py-1 text-xs font-medium text-press-deep">
                <TrendingUp className="h-3 w-3" aria-hidden="true" /> {p} on reflog
              </span>
            ))}
            {commitSharePct && (
              <span className="inline-flex rounded-full border border-ink/25 px-3 py-1 text-xs text-ink/70">{commitSharePct}% of all tracked commits</span>
            )}
          </div>
        )}

        {/* Heatmap */}
        <section className="mt-10">
          <p className="label mb-5 !text-ink/60">Every day, one dot · last year</p>
          <Heatmap data={profile.recentActivity} paper />
        </section>

        {/* Linguagens: uma faixa só */}
        {langs.length > 0 && (
          <section className="mt-10">
            <p className="label mb-4 flex items-center gap-1.5 !text-ink/60"><Code2 className="h-3 w-3" aria-hidden="true" /> Languages</p>
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-ink/10">
              {langs.map((l) => (
                <div key={l.name} title={`${l.name} ${l.percent.toFixed(1)}%`} style={{ width: `${Math.max(l.percent, 0.8)}%`, backgroundColor: languageColor(l.name) }} />
              ))}
            </div>
            <ul className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2">
              {langs.map((l) => (
                <li key={l.name} className="flex items-center justify-between border-b border-ink/10 py-1.5 text-sm">
                  <span className="flex items-center gap-2 text-ink">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: languageColor(l.name) }} />
                    {l.name}
                  </span>
                  <span className="tabular text-xs text-ink/65">{l.percent.toFixed(1)}%</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Repositórios públicos */}
        {profile.trackedRepos && profile.trackedRepos.length > 0 && (
          <section className="mt-10">
            <p className="label mb-4 flex items-center gap-1.5 !text-ink/60"><GitBranch className="h-3 w-3" aria-hidden="true" /> Public repositories ({profile.trackedRepos.length})</p>
            <ul className="grid gap-x-8 sm:grid-cols-2">
              {profile.trackedRepos.slice(0, 30).map((r) => (
                <li key={r.fullName}>
                  <a href={`https://github.com/${r.fullName}`} target="_blank" rel="noopener noreferrer" className="group flex items-center justify-between gap-3 border-b border-ink/10 py-2.5 transition-colors hover:border-press">
                    <span className="truncate font-mono text-[13px] text-ink group-hover:text-press-deep">{r.fullName}</span>
                    {r.language && (
                      <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-ink/65">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: languageColor(r.language) }} />
                        {r.language}
                      </span>
                    )}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="mt-12 flex items-end justify-between border-t border-ink/15 pt-5">
          <p className="label !text-ink/55">Kept with reflog · {SITE_HOST}/u/{profile.username}</p>
          <p className="font-display text-lg italic text-ink/60">on the record.</p>
        </footer>
      </article>

      {/* CTA */}
      <footer className="flex flex-col items-center gap-3 py-10 text-center">
        <p className="font-display text-3xl text-slate-50 sm:text-4xl">See your own <span className="italic text-accent">developer story</span></p>
        <p className="max-w-sm text-sm text-slate-400">Connect GitHub and get your commit streaks, language evolution and contribution heatmap in one place.</p>
        <Link href="/" className="press mt-3 inline-flex h-12 items-center gap-2 rounded-lg bg-accent px-7 text-[15px] font-semibold text-ink shadow-[0_0_0_1px_rgba(255,90,38,0.4),0_8px_24px_-10px_rgba(255,90,38,0.7)] hover:bg-[#ff6e3f]">
          Start tracking for free <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <p className="label mt-1">Free plan · No credit card required</p>
      </footer>
    </div>
    </SheetThemeProvider>
  )
}
