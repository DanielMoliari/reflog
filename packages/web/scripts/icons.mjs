/**
 * Gera a família de ícones e a imagem padrão de compartilhamento a partir da marca (grade 3x3 de pontos).
 * Uso: CHROME=<chrome-headless-shell> PLAYWRIGHT=<pasta do playwright> node scripts/icons.mjs
 * Os arquivos saem em public/ e ficam versionados; só rode de novo se a marca mudar.
 */
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright')
const here = dirname(fileURLToPath(import.meta.url))
const pub = join(here, '../public')
const BG = '#12110e'
const BONE = '#efe8d6'
const RED = '#ff5a26'

// Mesmos raios do LogMark. Em tamanho pequeno os pontos engordam para não sumirem na aba.
const FULL = [[0.9, 1.4, 2.4], [0.9, 2.1, 3.0], [1.4, 2.8, 3.4]]
const SMALL = [[1.5, 2.0, 2.9], [1.5, 2.6, 3.5], [2.0, 3.3, 3.8]]

function mark(radii, small) {
  return radii
    .flatMap((row, y) =>
      row.map((r, x) => {
        const hot = FULL[y][x] > 2.5
        const op = hot ? 1 : Math.min(1, (small ? 0.55 : 0.35) + FULL[y][x] / 6)
        return `<circle cx="${4 + x * 8}" cy="${4 + y * 8}" r="${r}" fill="${hot ? RED : BONE}"${op < 1 ? ` opacity="${op.toFixed(2)}"` : ''}/>`
      }),
    )
    .join('')
}

/** scale = fração do lado ocupada pela marca; radius = canto do azulejo (0 = quadrado cheio). */
function tile({ scale, radius, small = false }) {
  const s = (64 * scale) / 24
  const o = (64 - 24 * s) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="${BG}"/><g transform="translate(${o.toFixed(2)} ${o.toFixed(2)}) scale(${s.toFixed(4)})">${mark(small ? SMALL : FULL, small)}</g></svg>\n`
}

const favicon = tile({ scale: 0.76, radius: 14, small: true })
const app = tile({ scale: 0.64, radius: 14 })
const square = tile({ scale: 0.6, radius: 0 })
const maskable = tile({ scale: 0.5, radius: 0 })

const browser = await chromium.launch({ executablePath: process.env.CHROME })
const page = await browser.newPage()

async function png(svg, size) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`)
  return page.screenshot({ omitBackground: true })
}

/** ICO com PNGs dentro (aceito por todo navegador atual). */
function ico(images) {
  const head = Buffer.alloc(6 + images.length * 16)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(images.length, 4)
  let offset = head.length
  images.forEach(({ size, data }, i) => {
    const p = 6 + i * 16
    head.writeUInt8(size, p)
    head.writeUInt8(size, p + 1)
    head.writeUInt16LE(1, p + 4)
    head.writeUInt16LE(32, p + 6)
    head.writeUInt32LE(data.length, p + 8)
    head.writeUInt32LE(offset, p + 12)
    offset += data.length
  })
  return Buffer.concat([head, ...images.map((i) => i.data)])
}

writeFileSync(join(pub, 'favicon.svg'), favicon)
const small = []
for (const size of [16, 32, 48]) small.push({ size, data: await png(favicon, size) })
writeFileSync(join(pub, 'favicon.ico'), ico(small))
writeFileSync(join(pub, 'apple-touch-icon.png'), await png(square, 180))
writeFileSync(join(pub, 'icon-192.png'), await png(app, 192))
writeFileSync(join(pub, 'icon-512.png'), await png(app, 512))
writeFileSync(join(pub, 'icon-maskable-512.png'), await png(maskable, 512))
rmSync(join(pub, 'icon.png'), { force: true })

// Imagem padrão de compartilhamento (home e páginas sem imagem própria)
const font = (f) => readFileSync(join(here, '../src/lib/share-card/fonts', f)).toString('base64')
const WEEKS = 48
const STEP = 25
let dots = ''
let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
for (let c = 0; c < WEEKS; c++)
  for (let r = 0; r < 7; r++) {
    const wave = 0.5 + 0.5 * Math.sin(c / 4.2) * Math.cos(r / 2.1)
    const level = Math.max(0, Math.min(4, Math.round((wave * 0.65 + rnd() * 0.5) * (0.35 + (c / WEEKS) * 0.9) * 4.2 - 0.4)))
    dots += `<circle cx="${c * STEP + STEP / 2}" cy="${r * STEP + STEP / 2}" r="${[2, 4, 6.4, 8.8, 11][level]}" fill="${[BONE, '#8a3d22', '#c04a22', '#ee5524', RED][level]}" opacity="${level ? 1 : 0.16}"/>`
  }
await page.setViewportSize({ width: 1200, height: 630 })
await page.setContent(`<style>
@font-face{font-family:F;src:url(data:font/ttf;base64,${font('fraunces-medium.ttf')})}
@font-face{font-family:F;font-style:italic;src:url(data:font/ttf;base64,${font('fraunces-medium-italic.ttf')})}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:${BG};color:${BONE};font-family:F;padding:56px 64px;position:relative;overflow:hidden}
.b{display:flex;align-items:center;gap:14px;font-size:38px}
h1{font-weight:500;font-size:118px;line-height:.95;letter-spacing:-.03em;margin-top:40px}
i{color:${RED}}
svg.d{position:absolute;left:0;bottom:32px}
</style><div class="b"><svg width="38" height="38" viewBox="0 0 24 24">${mark(FULL)}</svg>reflog</div>
<h1>Your commits,<br>kept <i>on the record.</i></h1>
<svg class="d" width="1200" height="${7 * STEP}">${dots}</svg>`)
await page.evaluate(() => document.fonts.ready)
writeFileSync(join(pub, 'og-default.png'), await page.screenshot())
await browser.close()
console.log('ícones e og-default gerados em public/')
