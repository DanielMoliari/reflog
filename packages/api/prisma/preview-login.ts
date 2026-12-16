/**
 * Login de PRÉVIA (somente desenvolvimento local, fora do código da API).
 *
 * Sobe um servidorzinho em http://localhost:17643 que assina um JWT para o
 * usuário demo do seed-preview, grava o cookie `auth_token` e manda o navegador
 * para /auth/callback do web (que marca a sessão e abre o dashboard).
 * Não existe rota nova na API e nada disso vai para produção.
 *
 *   pnpm --filter api exec tsx prisma/preview-login.ts
 */
import 'dotenv/config'
import { createHmac } from 'node:crypto'
import { createServer } from 'node:http'
import pg from 'pg'

const DATABASE_URL = process.env['DATABASE_URL'] ?? ''
const JWT_SECRET = process.env['JWT_SECRET'] ?? ''
const WEB = process.env['PREVIEW_WEB_URL'] ?? 'http://localhost:38929'
const PORT = Number(process.env['PREVIEW_LOGIN_PORT'] ?? 17643)

if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DATABASE_URL)) {
  console.error('Recusado: a prévia só roda com Postgres em localhost.')
  process.exit(1)
}

const b64 = (x: string | Buffer) => Buffer.from(x).toString('base64url')

function sign(payload: Record<string, unknown>): string {
  const head = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = b64(JSON.stringify(payload))
  const sig = createHmac('sha256', JWT_SECRET).update(`${head}.${body}`).digest('base64url')
  return `${head}.${body}.${sig}`
}

const pool = new pg.Pool({ connectionString: DATABASE_URL })

createServer(async (_req, res) => {
  const { rows } = await pool.query('select id, "githubId", plan from users where username = $1', ['danielmoliari'])
  const u = rows[0]
  if (!u) {
    res.writeHead(500).end('Rode antes: pnpm --filter api exec tsx prisma/seed-preview.ts')
    return
  }
  const iat = Math.floor(Date.now() / 1000)
  const token = sign({ sub: u.id, githubId: u.githubId, plan: u.plan, iat, exp: iat + 7 * 86400 })
  res.writeHead(302, {
    'Set-Cookie': `auth_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 86400}`,
    Location: `${WEB}/auth/callback`,
  })
  res.end()
}).listen(PORT, '127.0.0.1', () => console.log(`Prévia: abra http://localhost:${PORT} para entrar como o usuário demo`))
