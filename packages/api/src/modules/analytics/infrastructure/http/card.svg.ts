import type { PublicProfileData } from '../../application/services/public-profile.service'

/**
 * Cartão embutível (README do GitHub): a "folha impressa" do reflog.
 * Papel cor de osso, tinta vermelhão, heatmap em meio-tom das últimas 13 semanas.
 * SVG puro, sem fontes externas (o GitHub não carrega): serifa e mono do sistema.
 */

const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Python: '#3572A5',
  Go: '#00ADD8',
  Rust: '#dea584',
  HTML: '#e34c26',
  CSS: '#563d7c',
  Java: '#b07219',
}

export type CardTheme = 'light' | 'dark'

/** Duas impressões da mesma folha: tinta sobre papel (light) e brasa sobre grafite (dark). */
const PALETTE = {
  light: { PAPER: '#ece4cf', INK: '#15130e', RED: '#c93a0f', DOTS: ['#15130e', '#e9a88f', '#e27a50', '#e0501f', '#c93a0f'] },
  dark: { PAPER: '#12110e', INK: '#efe8d6', RED: '#ff5a26', DOTS: ['#efe8d6', '#8a3d22', '#c04a22', '#ee5524', '#ff5a26'] },
} as const
type Palette = (typeof PALETTE)[CardTheme]

const DEFAULT_HOST = 'reflog-dev.duckdns.org'

const SERIF = "Georgia, 'Times New Roman', serif"
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"

// nível de intensidade (0 a 4) -> raio do ponto (a cor vem da paleta)
const DOT_R = [1.1, 2.2, 3.4, 4.5, 5.6]

function escSvg(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function langColor(name: string): string {
  return LANG_COLORS[name] ?? '#8a836f'
}

function fmtNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

/** Até 3 linguagens, só as que cabem na largura do heatmap (a fonte é mono). */
function langLabel(names: string[]): string {
  const MAX_CHARS = 26
  let out = ''
  for (const name of names.slice(0, 3)) {
    const next = out ? `${out} / ${name}` : name
    if (next.length > MAX_CHARS) break
    out = next
  }
  return out.toUpperCase()
}

/** Marca: grade 3x3 de pontos. */
function mark(x: number, y: number, { INK, RED }: Palette): string {
  const R = [
    [0.9, 1.4, 2.4],
    [0.9, 2.1, 3.0],
    [1.4, 2.8, 3.4],
  ]
  const s = 0.55
  return R.map((row, j) =>
    row
      .map(
        (r, i) =>
          `<circle cx="${x + (4 + i * 8) * s}" cy="${y + (4 + j * 8) * s}" r="${(r * s).toFixed(2)}" fill="${r > 2.5 ? RED : INK}" opacity="${r > 2.5 ? 1 : 0.4}" />`,
      )
      .join(''),
  ).join('')
}

/** Heatmap das últimas `weeks` semanas, terminando hoje. */
function halftone(
  activity: { date: Date | string; level: number }[],
  x0: number,
  y0: number,
  weeks: number,
  step: number,
  { DOTS }: Palette,
): string {
  const byDay = new Map<string, number>()
  for (const a of activity) {
    const d = a.date instanceof Date ? a.date : new Date(a.date)
    byDay.set(d.toISOString().slice(0, 10), a.level)
  }
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  const start = new Date(today.getTime() - ((weeks - 1) * 7 + today.getUTCDay()) * 86_400_000)
  let out = ''
  for (let c = 0; c < weeks; c++) {
    for (let r = 0; r < 7; r++) {
      const d = new Date(start.getTime() + (c * 7 + r) * 86_400_000)
      if (d > today) continue
      const level = byDay.get(d.toISOString().slice(0, 10)) ?? 0
      const op = level === 0 ? 0.2 : 1
      out += `<circle cx="${x0 + c * step + step / 2}" cy="${y0 + r * step + step / 2}" r="${DOT_R[level]}" fill="${DOTS[level]}" opacity="${op}" />`
    }
  }
  return out
}

export function renderProfileCard(
  profile: Pick<
    PublicProfileData,
    'username' | 'displayName' | 'activeDays' | 'totalCommits' | 'currentStreak' | 'longestStreak' | 'topLanguages'
  > &
    Partial<Pick<PublicProfileData, 'recentActivity'>>,
  theme: CardTheme = 'light',
  host: string = DEFAULT_HOST,
): string {
  const palette = PALETTE[theme]
  const { PAPER, INK, RED } = palette
  const W = 495
  const H = 195
  const PAD = 22

  const username = escSvg(profile.username)
  const displayName = escSvg(profile.displayName.length > 22 ? `${profile.displayName.slice(0, 21)}...` : profile.displayName)
  const streak = profile.currentStreak ?? 0
  const langs = profile.topLanguages.slice(0, 4)

  // coluna direita: heatmap 13 semanas (13 x 7) e faixa de linguagens
  const STEP = 12
  const hmW = 13 * STEP
  const hmX = W - PAD - hmW
  const hmY = 50
  const barY = hmY + 7 * STEP + 8

  let langBar = ''
  let cursor = hmX
  const total = langs.reduce((s, l) => s + l.percent, 0) || 1
  for (const l of langs) {
    const w = Math.max(2, (l.percent / total) * hmW)
    langBar += `<rect x="${cursor.toFixed(1)}" y="${barY}" width="${w.toFixed(1)}" height="4" fill="${langColor(l.name)}" />`
    cursor += w
  }

  const streakBlock =
    streak > 0
      ? `<text x="${PAD}" y="136" font-size="62" fill="${RED}" font-family="${SERIF}" font-weight="500">${streak}</text>
  <text x="${PAD + 8 + String(streak).length * 34}" y="136" font-size="16" fill="${INK}" opacity="0.6" font-family="${SERIF}" font-style="italic">day streak</text>`
      : `<text x="${PAD}" y="128" font-size="18" fill="${INK}" opacity="0.55" font-family="${SERIF}" font-style="italic">No active streak</text>`

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="reflog card for @${username}">
  <title>reflog: @${username}</title>
  <rect width="${W}" height="${H}" rx="12" fill="${PAPER}" />
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="11.5" fill="none" stroke="${INK}" stroke-opacity="0.18" />

  ${mark(PAD, 16, palette)}
  <text x="${PAD + 22}" y="30" font-size="15" font-weight="600" fill="${INK}" font-family="${SERIF}">reflog</text>
  <text x="${W - PAD}" y="29" font-size="10" fill="${INK}" opacity="0.6" font-family="${MONO}" text-anchor="end" letter-spacing="0.6">@${username}</text>

  <text x="${PAD}" y="66" font-size="22" font-weight="500" fill="${INK}" font-family="${SERIF}">${displayName}</text>

  ${streakBlock}

  <text x="${PAD}" y="164" font-size="11" fill="${INK}" opacity="0.7" font-family="${MONO}" letter-spacing="0.4">${fmtNum(profile.totalCommits)} COMMITS  ·  ${profile.activeDays} ACTIVE DAYS</text>

  ${profile.recentActivity ? halftone(profile.recentActivity, hmX, hmY, 13, STEP, palette) : ''}
  ${langBar}
  <text x="${hmX}" y="${barY + 18}" font-size="9" fill="${INK}" opacity="0.6" font-family="${MONO}" letter-spacing="0.4">${escSvg(langLabel(langs.map((l) => l.name)))}</text>

  <line x1="${PAD}" x2="${W - PAD}" y1="${H - 18}" y2="${H - 18}" stroke="${INK}" stroke-opacity="0.15" />
  <text x="${PAD}" y="${H - 6}" font-size="9" fill="${INK}" opacity="0.55" font-family="${MONO}" letter-spacing="0.5">ON THE RECORD</text>
  <text x="${W - PAD}" y="${H - 6}" font-size="9" fill="${INK}" opacity="0.55" font-family="${MONO}" text-anchor="end" letter-spacing="0.5">${escSvg(host)}</text>
</svg>`
}

export function renderNotFoundCard(username: string, theme: CardTheme = 'light', host: string = DEFAULT_HOST): string {
  const palette = PALETTE[theme]
  const { PAPER, INK } = palette
  const W = 495
  const H = 195
  const safe = escSvg(username)

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="reflog: profile not found">
  <title>reflog: profile not found</title>
  <rect width="${W}" height="${H}" rx="12" fill="${PAPER}" />
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="11.5" fill="none" stroke="${INK}" stroke-opacity="0.18" />
  ${mark(22, 16, palette)}
  <text x="44" y="30" font-size="15" font-weight="600" fill="${INK}" font-family="${SERIF}">reflog</text>
  <text x="${W / 2}" y="${H / 2 - 6}" font-size="22" fill="${INK}" font-family="${SERIF}" text-anchor="middle">No entry yet</text>
  <text x="${W / 2}" y="${H / 2 + 18}" font-size="11" fill="${INK}" opacity="0.65" font-family="${MONO}" text-anchor="middle">@${safe} has no public reflog profile.</text>
  <text x="${W - 22}" y="${H - 8}" font-size="9" fill="${INK}" opacity="0.55" font-family="${MONO}" text-anchor="end" letter-spacing="0.5">${escSvg(host)}</text>
</svg>`
}
