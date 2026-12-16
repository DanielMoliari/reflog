import { ImageResponse } from 'next/og'

export const runtime = 'edge'
export const revalidate = 300 // 5 minutes

export const size = { width: 1200, height: 627 }
export const contentType = 'image/png'

const PROFILE_QUERY = `
  query PublicProfile($username: String!) {
    publicProfile(username: $username) {
      username displayName avatarUrl totalCommits currentStreak longestStreak
      activeDays topLanguages { name percent }
      recentActivity { date count level }
    }
  }
`

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:17642'

const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572A5',
  Go: '#00ADD8', Rust: '#dea584', Java: '#b07219', 'C++': '#f34b7d',
  C: '#555555', Ruby: '#701516', Swift: '#F05138', Kotlin: '#A97BFF',
  PHP: '#4F5D95', CSS: '#563d7c', HTML: '#e34c26', Shell: '#89e051', Dart: '#00B4AB',
}

// tinta sobre papel (mesma lógica do heatmap do app)
const PAPER = '#ece4cf'
const INK = '#15130e'
const RED = '#c93a0f'
const DOT_RADIUS = [1.6, 3.4, 5.4, 7.2, 9]
const DOT_COLOR = ['#15130e', '#e9a88f', '#e27a50', '#e0501f', '#c93a0f']

function fmtNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

interface ProfileData {
  username: string
  displayName: string
  avatarUrl: string | null
  totalCommits: number
  currentStreak: number | null
  longestStreak: number | null
  activeDays: number
  topLanguages: { name: string; percent: number }[]
  recentActivity: { date: string; count: number; level: number }[]
}

async function fetchProfile(username: string): Promise<ProfileData | null> {
  try {
    const res = await fetch(`${API_URL}/api/graphql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: PROFILE_QUERY, variables: { username } }),
    })
    if (!res.ok) return null
    const json = (await res.json()) as { data?: { publicProfile: ProfileData | null } }
    return json.data?.publicProfile ?? null
  } catch {
    return null
  }
}

export default async function OgImage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params
  const [profile, regular, italic] = await Promise.all([
    fetchProfile(username),
    fetch(new URL('./fonts/fraunces-medium.ttf', import.meta.url)).then((r) => r.arrayBuffer()),
    fetch(new URL('./fonts/fraunces-medium-italic.ttf', import.meta.url)).then((r) => r.arrayBuffer()),
  ])

  const name = profile?.displayName ?? username
  const commits = profile ? fmtNum(profile.totalCommits) : '0'
  const streak = profile?.currentStreak ?? 0
  const activeDays = profile?.activeDays ?? 0
  const langs = (profile?.topLanguages ?? []).slice(0, 4)

  // últimas 26 semanas, 7 linhas, terminando hoje
  const COLS = 26
  const STEP = 20
  const byDay = new Map((profile?.recentActivity ?? []).map((d) => [d.date.slice(0, 10), d.level]))
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  const start = new Date(today.getTime() - ((COLS - 1) * 7 + today.getUTCDay()) * 86_400_000)
  const dots: { cx: number; cy: number; level: number }[] = []
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < 7; r++) {
      const d = new Date(start.getTime() + (c * 7 + r) * 86_400_000)
      if (d > today) continue
      dots.push({ cx: c * STEP + STEP / 2, cy: r * STEP + STEP / 2, level: byDay.get(d.toISOString().slice(0, 10)) ?? 0 })
    }
  }

  const label = { display: 'flex', fontSize: 15, letterSpacing: 3, textTransform: 'uppercase' as const, color: 'rgba(21,19,14,0.6)', fontWeight: 600 }

  return new ImageResponse(
    (
      <div
        style={{
          width: 1200,
          height: 627,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: PAPER,
          color: INK,
          padding: '48px 64px 44px',
          fontFamily: 'Fraunces',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <svg width="34" height="34" viewBox="0 0 24 24">
              {[[0.9, 1.4, 2.4], [0.9, 2.1, 3.0], [1.4, 2.8, 3.4]].map((row, y) =>
                row.map((r, x) => <circle key={`${x}${y}`} cx={4 + x * 8} cy={4 + y * 8} r={r} fill={r > 2.5 ? RED : INK} opacity={r > 2.5 ? 1 : 0.4} />),
              )}
            </svg>
            <div style={{ display: 'flex', fontSize: 34, fontWeight: 500 }}>reflog</div>
          </div>
          <div style={label}>Public log · reflog.app/u/{username}</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: 96, lineHeight: 1, letterSpacing: -3, fontWeight: 500 }}>{name}</div>
          <div style={{ display: 'flex', fontSize: 26, color: RED, marginTop: 10, fontFamily: 'sans-serif' }}>@{username}</div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: '1px solid rgba(21,19,14,0.2)', paddingTop: 26 }}>
          <div style={{ display: 'flex', gap: 52, alignItems: 'flex-end' }}>
            {streak > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', alignItems: 'flex-end', color: RED }}>
                  <div style={{ display: 'flex', fontSize: 150, lineHeight: 0.85, fontWeight: 500 }}>{streak}</div>
                  <div style={{ display: 'flex', fontSize: 30, fontStyle: 'italic', marginLeft: 10, marginBottom: 6, color: 'rgba(21,19,14,0.6)' }}>days</div>
                </div>
                <div style={{ ...label, marginTop: 12 }}>Current streak</div>
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: 76, lineHeight: 0.9, fontWeight: 500 }}>{commits}</div>
              <div style={{ ...label, marginTop: 12 }}>Commits</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: 76, lineHeight: 0.9, fontWeight: 500 }}>{activeDays}</div>
              <div style={{ ...label, marginTop: 12 }}>Active days</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <svg width={COLS * STEP} height={7 * STEP} viewBox={`0 0 ${COLS * STEP} ${7 * STEP}`}>
              {dots.map((d, i) => (
                <circle key={i} cx={d.cx} cy={d.cy} r={DOT_RADIUS[d.level]!} fill={DOT_COLOR[d.level]!} opacity={d.level === 0 ? 0.18 : 1} />
              ))}
            </svg>
            {langs.length > 0 && (
              <div style={{ display: 'flex', width: COLS * STEP, height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 18, background: 'rgba(21,19,14,0.1)' }}>
                {langs.map((l) => (
                  <div key={l.name} style={{ display: 'flex', width: `${Math.max(l.percent, 1)}%`, background: LANG_COLORS[l.name] ?? '#6b7280' }} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 627,
      fonts: [
        { name: 'Fraunces', data: regular, weight: 500, style: 'normal' },
        { name: 'Fraunces', data: italic, weight: 500, style: 'italic' },
      ],
    },
  )
}
