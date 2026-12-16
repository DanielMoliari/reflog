import { ImageResponse } from 'next/og'
import type { SheetTheme } from '@/lib/sheet-theme'
import { SITE_HOST } from '@/lib/site'

/**
 * Cartão compartilhável do perfil (1200x627): usado na prévia de link e no download.
 * Duas impressões: tinta sobre papel (light) e brasa sobre grafite (dark).
 */
export const CARD_WIDTH = 1200
export const CARD_HEIGHT = 627

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:17642'

const PROFILE_QUERY = `
  query ShareCard($username: String!) {
    publicProfile(username: $username) {
      username displayName totalCommits currentStreak activeDays
      topLanguages { name percent }
      recentActivity { date level }
    }
  }
`

const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572A5',
  Go: '#00ADD8', Rust: '#dea584', Java: '#b07219', 'C++': '#f34b7d',
  C: '#555555', Ruby: '#701516', Swift: '#F05138', Kotlin: '#A97BFF',
  PHP: '#4F5D95', CSS: '#563d7c', HTML: '#e34c26', Shell: '#89e051', Dart: '#00B4AB',
}

interface Palette {
  bg: string
  ink: string
  soft: string
  line: string
  track: string
  hot: string
  dots: [string, string, string, string, string]
  emptyDot: number
}

const PALETTE: Record<SheetTheme, Palette> = {
  light: {
    bg: '#ece4cf',
    ink: '#15130e',
    soft: 'rgba(21,19,14,0.64)',
    line: 'rgba(21,19,14,0.2)',
    track: 'rgba(21,19,14,0.1)',
    hot: '#c93a0f',
    dots: ['#15130e', '#e9a88f', '#e27a50', '#e0501f', '#c93a0f'],
    emptyDot: 0.18,
  },
  dark: {
    bg: '#12110e',
    ink: '#efe8d6',
    soft: 'rgba(239,232,214,0.62)',
    line: 'rgba(239,232,214,0.18)',
    track: 'rgba(239,232,214,0.1)',
    hot: '#ff5a26',
    dots: ['#efe8d6', '#8a3d22', '#c04a22', '#ee5524', '#ff5a26'],
    emptyDot: 0.16,
  },
}

const DOT_RADIUS = [1.6, 3.2, 5, 6.8, 8.5]
const WEEKS = 22
const STEP = 19

export interface ShareCardProfile {
  username: string
  displayName: string
  totalCommits: number
  currentStreak: number | null
  activeDays: number
  topLanguages: { name: string; percent: number }[]
  recentActivity: { date: string; level: number }[]
}

/** null = perfil não existe. Falha da API lança, para não virar "não encontrado". */
export async function fetchShareCardProfile(username: string): Promise<ShareCardProfile | null> {
  const res = await fetch(`${API_URL}/api/graphql`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: PROFILE_QUERY, variables: { username } }),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`share card: HTTP ${res.status}`)
  const json = (await res.json()) as { data?: { publicProfile: ShareCardProfile | null }; errors?: { message: string }[] }
  if (json.errors?.length) throw new Error(`share card: ${json.errors.map((e) => e.message).join('; ')}`)
  return json.data?.publicProfile ?? null
}

function fmtNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

/** Nomes longos encolhem em vez de vazar do cartão. */
function nameSize(name: string): number {
  if (name.length <= 18) return 96
  if (name.length <= 26) return 74
  return 54
}

function halftone(activity: ShareCardProfile['recentActivity']) {
  const byDay = new Map(activity.map((d) => [d.date.slice(0, 10), d.level]))
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  const start = today.getTime() - ((WEEKS - 1) * 7 + today.getUTCDay()) * 86_400_000
  const dots: { cx: number; cy: number; level: number }[] = []
  for (let c = 0; c < WEEKS; c++) {
    for (let r = 0; r < 7; r++) {
      const d = new Date(start + (c * 7 + r) * 86_400_000)
      if (d > today) continue
      dots.push({ cx: c * STEP + STEP / 2, cy: r * STEP + STEP / 2, level: byDay.get(d.toISOString().slice(0, 10)) ?? 0 })
    }
  }
  return dots
}

/** `scale` 2 no download (2400x1254), 1 na prévia de link. */
export async function renderShareCard(
  profile: ShareCardProfile,
  { theme, scale = 1, headers }: { theme: SheetTheme; scale?: 1 | 2; headers?: Record<string, string> },
): Promise<ImageResponse> {
  const [regular, italic] = await Promise.all([
    fetch(new URL('./fonts/fraunces-medium.ttf', import.meta.url)).then((r) => r.arrayBuffer()),
    fetch(new URL('./fonts/fraunces-medium-italic.ttf', import.meta.url)).then((r) => r.arrayBuffer()),
  ])
  const p = PALETTE[theme]
  const u = (n: number) => n * scale
  const streak = profile.currentStreak ?? 0
  const langs = profile.topLanguages.slice(0, 4)
  const name = profile.displayName.length > 40 ? `${profile.displayName.slice(0, 39)}...` : profile.displayName
  const hmW = WEEKS * STEP
  const hmH = 7 * STEP
  const label = { display: 'flex', fontSize: u(15), letterSpacing: u(2.4), textTransform: 'uppercase' as const, color: p.soft, whiteSpace: 'nowrap' as const }

  return new ImageResponse(
    (
      <div
        style={{
          width: u(CARD_WIDTH),
          height: u(CARD_HEIGHT),
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: p.bg,
          color: p.ink,
          padding: `${u(48)}px ${u(64)}px ${u(44)}px`,
          fontFamily: 'Fraunces',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: u(12) }}>
            <svg width={u(34)} height={u(34)} viewBox="0 0 24 24">
              {[[0.9, 1.4, 2.4], [0.9, 2.1, 3.0], [1.4, 2.8, 3.4]].map((row, y) =>
                row.map((r, x) => <circle key={`${x}${y}`} cx={4 + x * 8} cy={4 + y * 8} r={r} fill={r > 2.5 ? p.hot : p.ink} opacity={r > 2.5 ? 1 : 0.45} />),
              )}
            </svg>
            <div style={{ display: 'flex', fontSize: u(34) }}>reflog</div>
          </div>
          <div style={{ display: 'flex', fontSize: u(21), color: p.soft }}>{`${SITE_HOST}/u/${profile.username}`}</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: u(nameSize(name)), lineHeight: 1, letterSpacing: u(-3) }}>{name}</div>
          <div style={{ display: 'flex', fontSize: u(28), color: p.hot, marginTop: u(12) }}>{`@${profile.username}`}</div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: `${u(1)}px solid ${p.line}`, paddingTop: u(28) }}>
          <div style={{ display: 'flex', gap: u(44), alignItems: 'flex-end' }}>
            {streak > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', alignItems: 'flex-end', color: p.hot }}>
                  <div style={{ display: 'flex', fontSize: u(streak > 999 ? 104 : 140), lineHeight: 0.85 }}>{String(streak)}</div>
                  <div style={{ display: 'flex', fontSize: u(28), fontStyle: 'italic', marginLeft: u(10), marginBottom: u(4), color: p.soft }}>{streak === 1 ? 'day' : 'days'}</div>
                </div>
                <div style={{ ...label, marginTop: u(14) }}>Current streak</div>
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: u(68), lineHeight: 0.9 }}>{fmtNum(profile.totalCommits)}</div>
              <div style={{ ...label, marginTop: u(14) }}>Commits</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: u(68), lineHeight: 0.9 }}>{String(profile.activeDays)}</div>
              <div style={{ ...label, marginTop: u(14) }}>Active days</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <svg width={u(hmW)} height={u(hmH)} viewBox={`0 0 ${hmW} ${hmH}`}>
              {halftone(profile.recentActivity).map((d, i) => (
                <circle key={i} cx={d.cx} cy={d.cy} r={DOT_RADIUS[d.level] ?? 1.6} fill={p.dots[d.level] ?? p.ink} opacity={d.level === 0 ? p.emptyDot : 1} />
              ))}
            </svg>
            {langs.length > 0 && (
              <div style={{ display: 'flex', width: u(hmW), height: u(8), borderRadius: u(4), overflow: 'hidden', marginTop: u(18), background: p.track }}>
                {langs.map((l) => (
                  <div key={l.name} style={{ display: 'flex', width: `${Math.max(l.percent, 1)}%`, background: LANG_COLORS[l.name] ?? '#8a836f' }} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    {
      width: u(CARD_WIDTH),
      height: u(CARD_HEIGHT),
      headers,
      fonts: [
        { name: 'Fraunces', data: regular, weight: 400, style: 'normal' },
        { name: 'Fraunces', data: italic, weight: 400, style: 'italic' },
      ],
    },
  )
}
