/**
 * Seed de PRÉVIA (somente desenvolvimento local).
 *
 * Cria um usuário demo com a mesma forma dos dados reais do perfil público
 * (cerca de 780 commits, 90 dias ativos, sequência de 15 dias, 10 repositórios)
 * e preenche o Redis com os caches que normalmente viriam da API do GitHub,
 * para o app rodar sem OAuth e sem token real.
 *
 * Nunca rode contra produção: recusa qualquer DATABASE_URL que não seja localhost.
 *
 *   pnpm --filter api exec tsx prisma/seed-preview.ts
 */
import 'dotenv/config'
import { createCipheriv, randomBytes } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import pg from 'pg'
import Redis from 'ioredis'

const DATABASE_URL = process.env['DATABASE_URL'] ?? ''
const REDIS_URL = process.env['REDIS_URL'] ?? ''
const ENCRYPTION_KEY = process.env['ENCRYPTION_KEY'] ?? ''

if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DATABASE_URL) || !/\/\/(localhost|127\.0\.0\.1)[:/]/.test(REDIS_URL)) {
  console.error('Recusado: o seed de prévia só roda com Postgres e Redis em localhost.')
  process.exit(1)
}

const pool = new pg.Pool({ connectionString: DATABASE_URL })
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })
const redis = new Redis(REDIS_URL)

function makePrng(seed: number) {
  let s = seed | 0
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0
    return (s >>> 0) / 0x100000000
  }
}

const rng = makePrng(20260530)
const randInt = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1))

const DAY = 86_400_000
const now = new Date()
const TODAY = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY)
const START = new Date(Date.UTC(2026, 4, 30)) // entrou em 30/05/2026, como no perfil real

function encryptToken(plain: string): string {
  const key = Buffer.from(ENCRYPTION_KEY, 'hex')
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return [iv.toString('hex'), cipher.getAuthTag().toString('hex'), enc.toString('hex')].join(':')
}

interface RepoDef {
  id: string
  fullName: string
  language: string | null
  isPrivate: boolean
  weight: number
  createdAt: string
  description: string
  languages: Record<string, number>
  topics: string[]
  stars: number
}

const O = 'DanielMoliari'
const REPOS: RepoDef[] = [
  { id: '910000001', fullName: `${O}/CareerStudy`, language: 'TypeScript', isPrivate: false, weight: 20, createdAt: '2026-05-12T10:00:00Z', description: 'Plano de estudos de carreira com trilhas e metas semanais.', languages: { TypeScript: 6_900_000, CSS: 61_000, HTML: 18_000 }, topics: ['nextjs', 'study'], stars: 3 },
  { id: '910000002', fullName: `${O}/reflog`, language: 'TypeScript', isPrivate: false, weight: 22, createdAt: '2026-04-20T10:00:00Z', description: 'Strava para desenvolvedores: sequências, PRs e volume de código do GitHub.', languages: { TypeScript: 3_300_000, CSS: 41_000, JavaScript: 14_000 }, topics: ['github', 'analytics', 'nestjs'], stars: 7 },
  { id: '910000003', fullName: `${O}/EnvGuard`, language: null, isPrivate: false, weight: 6, createdAt: '2026-06-14T10:00:00Z', description: 'Confere variáveis de ambiente antes do deploy.', languages: { TypeScript: 420_000 }, topics: ['devtools'], stars: 1 },
  { id: '910000004', fullName: `${O}/ContentForge`, language: null, isPrivate: false, weight: 5, createdAt: '2026-07-02T10:00:00Z', description: 'Gerador de conteúdo com fila de revisão.', languages: { TypeScript: 610_000, HTML: 90_000 }, topics: [], stars: 0 },
  { id: '910000005', fullName: `${O}/loja-nexo`, language: 'TypeScript', isPrivate: true, weight: 14, createdAt: '2026-08-01T10:00:00Z', description: 'Loja e painel de operação.', languages: { TypeScript: 5_100_000, HTML: 2_900_000, CSS: 80_000 }, topics: [], stars: 0 },
  { id: '910000006', fullName: `${O}/mesa-negocios`, language: 'HTML', isPrivate: true, weight: 9, createdAt: '2026-06-20T10:00:00Z', description: 'Página única de decisões.', languages: { HTML: 3_100_000, JavaScript: 150_000, CSS: 90_000, Python: 9_871 }, topics: [], stars: 0 },
  { id: '910000007', fullName: `${O}/atlas-api`, language: 'TypeScript', isPrivate: true, weight: 8, createdAt: '2026-09-09T10:00:00Z', description: 'API interna.', languages: { TypeScript: 4_300_000 }, topics: [], stars: 0 },
  { id: '910000008', fullName: `${O}/studio-site`, language: 'TypeScript', isPrivate: true, weight: 6, createdAt: '2026-10-03T10:00:00Z', description: 'Site de estúdio.', languages: { TypeScript: 2_800_000, CSS: 20_000 }, topics: [], stars: 0 },
  { id: '910000009', fullName: `${O}/apex-lab`, language: 'TypeScript', isPrivate: true, weight: 6, createdAt: '2026-05-30T10:00:00Z', description: 'Laboratório de experimentos.', languages: { TypeScript: 2_500_000, HTML: 4_000 }, topics: [], stars: 0 },
  { id: '910000010', fullName: `${O}/dotfiles`, language: null, isPrivate: true, weight: 4, createdAt: '2026-05-30T10:00:00Z', description: 'Configurações.', languages: { TypeScript: 300_000 }, topics: [], stars: 0 },
]

async function main() {
  // 1. usuário
  const user = await prisma.user.upsert({
    where: { githubId: '82348047' },
    update: {},
    create: {
      githubId: '82348047',
      githubUsername: 'DanielMoliari',
      username: 'danielmoliari',
      name: 'Daniel Moliari',
      email: 'preview@reflog.local',
      avatarUrl: 'https://avatars.githubusercontent.com/u/82348047?v=4',
      githubToken: encryptToken('preview-token-not-real'),
      plan: 'PRO',
      publicProfile: true,
      createdAt: START,
    },
  })

  // 2. repositórios
  const repoRows = []
  for (const r of REPOS) {
    const row = await prisma.repository.upsert({
      where: { userId_githubRepoId: { userId: user.id, githubRepoId: r.id } },
      update: { fullName: r.fullName, language: r.language, isPrivate: r.isPrivate, isTracked: true },
      create: {
        userId: user.id,
        githubRepoId: r.id,
        fullName: r.fullName,
        language: r.language,
        isPrivate: r.isPrivate,
        isTracked: true,
        pushedAt: addDays(TODAY, -randInt(0, 6)),
        lastSyncedAt: new Date(),
      },
    })
    repoRows.push({ def: r, row })
  }

  // 3. dias ativos: os últimos 15 seguidos (sequência) + 75 espalhados desde o início
  const active = new Set<number>()
  for (let i = 0; i < 15; i++) active.add(i) // i = dias atrás
  const totalDays = Math.round((TODAY.getTime() - START.getTime()) / DAY)
  let guard = 0
  while (active.size < 90 && guard++ < 20000) {
    const ago = randInt(16, totalDays)
    const date = addDays(TODAY, -ago)
    const dow = date.getUTCDay()
    const chance = dow === 0 || dow === 6 ? 0.28 : 0.8
    // semanas de "foco": agrupa dias vizinhos
    const cluster = Math.sin(ago / 9) > -0.2 ? 1 : 0.35
    if (rng() < chance * cluster) active.add(ago)
  }
  // não deixa o dia 16 ativo para a sequência ser exatamente 15
  active.delete(15)

  const ags = [...active].sort((a, b) => b - a)
  const raw = ags.map((ago) => {
    const big = rng() < 0.08
    return { ago, commits: big ? randInt(18, 34) : randInt(2, 14) }
  })
  const rawTotal = raw.reduce((s, x) => s + x.commits, 0)
  const scale = 783 / rawTotal
  for (const r of raw) r.commits = Math.max(1, Math.round(r.commits * scale))

  await prisma.dailyMetrics.deleteMany({ where: { userId: user.id } })
  const weightSum = REPOS.reduce((s, r) => s + r.weight, 0)
  const rows: {
    userId: string
    repoId: string
    date: Date
    commits: number
    additions: number
    deletions: number
    prsOpened: number
    prsMerged: number
    reviewsDone: number
  }[] = []
  for (const { ago, commits } of raw) {
    const date = addDays(TODAY, -ago)
    // distribui os commits do dia em 1 a 3 repositórios, ponderado
    const nRepos = Math.min(commits, randInt(1, 3))
    const picked = new Set<number>()
    while (picked.size < nRepos) {
      let x = rng() * weightSum
      for (let i = 0; i < REPOS.length; i++) {
        x -= REPOS[i]!.weight
        if (x <= 0) {
          picked.add(i)
          break
        }
      }
    }
    const idxs = [...picked]
    let left = commits
    idxs.forEach((ri, k) => {
      const c = k === idxs.length - 1 ? left : Math.max(1, Math.floor(commits / idxs.length))
      left -= c
      if (c <= 0) return
      const huge = rng() < 0.03
      const additions = c * randInt(30, 160) * (huge ? 14 : 1)
      rows.push({
        userId: user.id,
        repoId: repoRows[ri]!.row.id,
        date,
        commits: c,
        additions,
        deletions: Math.floor(additions * (0.15 + rng() * 0.4)),
        prsOpened: rng() < 0.07 ? 1 : 0,
        prsMerged: rng() < 0.05 ? 1 : 0,
        reviewsDone: rng() < 0.05 ? 1 : 0,
      })
    })
  }
  await prisma.dailyMetrics.createMany({ data: rows })

  // 4. sequência
  await prisma.streak.upsert({
    where: { userId: user.id },
    update: { currentStreak: 15, longestStreak: 15, lastActiveDate: TODAY },
    create: { userId: user.id, currentStreak: 15, longestStreak: 15, lastActiveDate: TODAY },
  })

  // 5. caches que viriam do GitHub (sem TTL curto: 30 dias)
  const TTL = 30 * 86_400
  const set = (k: string, v: unknown) => redis.setex(k, TTL, JSON.stringify(v))

  const hours = [0, 0, 0, 0, 0, 1, 3, 12, 38, 61, 74, 52, 33, 41, 66, 79, 68, 49, 37, 44, 58, 71, 46, 18].map(
    (n) => n * 3,
  )
  const maxH = Math.max(...hours)
  const peakHour = hours.indexOf(maxH)
  await set(`analytics:hourly:${user.id}`, { hours, peakHour, peakRatio: maxH / (hours.reduce((a, b) => a + b, 0) / 24) })

  for (const { def, row } of repoRows) {
    await set(`analytics:repo-insight:${row.id}`, {
      description: def.description,
      homepage: null,
      defaultBranch: 'main',
      stars: def.stars,
      forks: 0,
      watchers: def.stars,
      openIssues: randInt(0, 4),
      sizeKb: randInt(900, 48_000),
      createdAt: def.createdAt,
      pushedAt: addDays(TODAY, -randInt(0, 5)).toISOString(),
      topics: def.topics,
      license: def.isPrivate ? null : 'MIT',
      languages: def.languages,
    })
    const prs = Array.from({ length: randInt(0, 7) }, (_, i) => {
      const additions = randInt(8, 900)
      const deletions = randInt(0, Math.floor(additions * 0.8))
      return {
        number: 40 - i,
        title: ['Sincronização adaptativa de páginas', 'Limite de taxa nos resolvers públicos', 'Cartões de conquista', 'Refatora o cálculo de sequência', 'Ajusta o heatmap anual', 'Corrige fuso horário nas métricas', 'Cache do perfil público'][i % 7]!,
        state: i % 4 === 3 ? 'open' : 'merged',
        category: additions + deletions < 50 ? 'patch' : deletions > additions * 0.7 ? 'refactor' : 'high-impact',
        createdAt: addDays(TODAY, -(i * 9 + 3)).toISOString(),
        ...(i % 4 === 3 ? {} : { mergedAt: addDays(TODAY, -(i * 9 + 2)).toISOString() }),
        filesChanged: randInt(1, 22),
        additions,
        deletions,
      }
    })
    await set(`analytics:repo-prs:${row.id}`, prs)
    await set(`analytics:file-ownership:${row.id}`, { ownedFiles: randInt(40, 320), totalFiles: 380, ownershipPercent: randInt(62, 100) })
    await set(`analytics:file-churn:${row.id}`, [
      { path: 'src/app/page.tsx', commits: 24, additions: 612, deletions: 340 },
      { path: 'src/components/heatmap.tsx', commits: 17, additions: 288, deletions: 201 },
      { path: 'src/lib/utils.ts', commits: 13, additions: 96, deletions: 40 },
      { path: 'package.json', commits: 11, additions: 31, deletions: 18 },
      { path: 'src/graphql/queries.ts', commits: 9, additions: 120, deletions: 22 },
    ])
    const others = repoRows.filter((x) => x.row.id !== row.id).slice(0, 2)
    await set(
      `analytics:ecosystem:${row.id}`,
      others.map((o, i) => ({ repoFullName: o.def.fullName, ecosystem: 'npm', sharedDeps: ['react', 'typescript', 'zod'].slice(0, 3 - i), sharedCount: 3 - i, overlapScore: 0.62 - i * 0.2 })),
    )
  }

  await redis.del(`public-profile:danielmoliari`)
  const sumCommits = rows.reduce((s, r) => s + r.commits, 0)
  console.log(`Prévia pronta: ${sumCommits} commits em ${active.size} dias ativos, ${REPOS.length} repositórios, usuário ${user.id}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
    redis.disconnect()
  })
