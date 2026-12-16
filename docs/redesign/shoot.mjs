// Capturas das telas principais (desktop e celular) + relatório de erros de console.
//
//   node docs/redesign/shoot.mjs <pasta-de-saida> [filtro]
//
// Requer a prévia rodando (veja docs/redesign/README.md) e o usuário demo do seed-preview.
import { chromium } from 'playwright'
import { createHmac } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from '../../packages/api/node_modules/pg/lib/index.js'

const here = dirname(fileURLToPath(import.meta.url))
const out = process.argv[2] ?? join(here, 'depois')
const only = process.argv[3]
mkdirSync(out, { recursive: true })

const WEB = process.env.WEB ?? 'http://localhost:38929'
const API = process.env.API ?? 'http://localhost:17642'

// .env da API (JWT_SECRET e DATABASE_URL locais)
const env = Object.fromEntries(
  readFileSync(join(here, '../../packages/api/.env'), 'utf8')
    .split('\n')
    .filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
)
const b64 = (x) => Buffer.from(x).toString('base64url')
function sign(payload) {
  const head = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = b64(JSON.stringify(payload))
  const sig = createHmac('sha256', env.JWT_SECRET).update(`${head}.${body}`).digest('base64url')
  return `${head}.${body}.${sig}`
}
const pool = new pg.Pool({ connectionString: env.DATABASE_URL })
const { rows: u } = await pool.query(`select id, "githubId", plan from users where username = 'danielmoliari'`)
const { rows: repos } = await pool.query(`select id, "fullName" from repositories where "userId" = $1 order by "fullName"`, [u[0].id])
await pool.end()
const iat = Math.floor(Date.now() / 1000)
const token = sign({ sub: u[0].id, githubId: u[0].githubId, plan: u[0].plan, iat, exp: iat + 86400 })
const repoId = repos.find((r) => r.fullName.endsWith('/reflog'))?.id ?? repos[0].id

const SCREENS = [
  { name: 'landing', path: '/', auth: false },
  { name: 'dashboard', path: '/dashboard', auth: true },
  { name: 'repos', path: '/repos', auth: true },
  { name: 'repo-detalhe', path: `/repos/${repoId}`, auth: true },
  { name: 'streaks', path: '/streaks', auth: true },
  { name: 'perfil-publico', path: '/u/danielmoliari', auth: false },
  { name: 'repo-publico', path: '/r/DanielMoliari/reflog', auth: false },
  { name: 'configuracoes', path: '/settings', auth: true },
  { name: 'ano', path: '/year/2026', auth: true },
]

const VIEWPORTS = [
  { tag: 'desktop', width: 1440, height: 900, dsf: 1, mobile: false },
  { tag: 'celular', width: 390, height: 844, dsf: 2, mobile: true },
]

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined })
const report = []

for (const vp of VIEWPORTS) {
  for (const s of SCREENS) {
    if (only && !s.name.includes(only)) continue
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: vp.dsf,
      isMobile: vp.mobile,
      hasTouch: vp.mobile,
      reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference',
    })
    if (s.auth) {
      await ctx.addCookies([{ name: 'auth_token', value: token, domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Lax' }])
      await ctx.addInitScript(() => sessionStorage.setItem('authed', '1'))
    }
    const page = await ctx.newPage()
    const errors = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
    try {
      await page.goto(WEB + s.path, { waitUntil: 'networkidle', timeout: 45000 })
    } catch (e) {
      errors.push(`goto: ${e.message}`)
    }
    await page.waitForTimeout(1800)
    // percorre a página para disparar reveals por scroll, depois volta ao topo
    const total = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, ...[...document.querySelectorAll('main')].map((m) => m.scrollHeight)))
    for (let y = 0; y < total; y += vp.height * 0.6) {
      await page.evaluate((yy) => {
        window.scrollTo(0, yy)
        document.querySelectorAll('main').forEach((m) => (m.scrollTop = yy))
      }, y)
      await page.waitForTimeout(160)
    }
    await page.evaluate(() => {
      window.scrollTo(0, 0)
      document.querySelectorAll('main').forEach((m) => (m.scrollTop = 0))
    })
    await page.waitForTimeout(1200)
    const file = join(out, `${s.name}-${vp.tag}.png`)
    // telas do app rolam dentro do <main>: expande para a captura inteira
    const scrollsInMain = await page.evaluate(() => {
      const m = document.querySelector('main')
      return !!m && m.scrollHeight > m.clientHeight + 4 && getComputedStyle(m).overflowY !== 'visible'
    })
    if (scrollsInMain) {
      const h = await page.evaluate(() => document.querySelector('main').scrollHeight + 160)
      await page.setViewportSize({ width: vp.width, height: Math.min(h, 6000) })
      await page.waitForTimeout(500)
      await page.screenshot({ path: file })
    } else {
      const h = await page.evaluate(() => document.documentElement.scrollHeight)
      await page.setViewportSize({ width: vp.width, height: Math.min(h, 9000) })
      await page.waitForTimeout(600)
      await page.screenshot({ path: file })
    }
    report.push({ tela: s.name, vp: vp.tag, errosDeConsole: errors })
    console.log(`${s.name} ${vp.tag}: ${errors.length} erro(s)`)
    await ctx.close()
  }
}

// cartões: SVG embutível e imagem de compartilhamento (og)
{
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 700 }, deviceScaleFactor: 2 })
  const page = await ctx.newPage()
  if (!only || 'cartao'.includes(only) || only.includes('cart')) {
    await page.goto(`${API}/api/v1/card/danielmoliari`)
    const svg = await page.locator('svg').first()
    await svg.screenshot({ path: join(out, 'cartao-embed.png') })
    const res = await page.request.get(`${WEB}/u/danielmoliari/opengraph-image`)
    writeFileSync(join(out, 'cartao-og.png'), await res.body())
  }
  await ctx.close()
}

await browser.close()
writeFileSync(join(out, 'console.json'), JSON.stringify(report, null, 2))
const bad = report.filter((r) => r.errosDeConsole.length)
console.log(bad.length ? `Erros de console em ${bad.length} captura(s), veja console.json` : 'Zero erros de console.')
