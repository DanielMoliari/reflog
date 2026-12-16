import { describe, it, expect } from 'vitest'
import { countableLines, isCountableFile, VENDORED_COMMIT_LINES } from './countable-lines'

describe('isCountableFile', () => {
  it('counts source code', () => {
    for (const f of ['src/app.ts', 'web/ap.css', 'scripts/teste-navegacao.mjs', 'api/Main.php', 'migrations/001_init.sql', 'Dockerfile', 'README.md']) {
      expect(isCountableFile(f), f).toBe(true)
    }
  })

  it('skips data, lockfiles and generated output', () => {
    for (const f of [
      'data/itens_agregados.json', 'data/piloto_historico_2026-12.json', 'data/apex.db', 'export.csv', 'events.jsonl',
      'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'go.sum', 'Cargo.lock',
      'public/app.min.js', 'dist/index.js', 'node_modules/x/index.js', 'src/__generated__/schema.ts', 'bundle.js.map', 'logo.svg',
    ]) {
      expect(isCountableFile(f), f).toBe(false)
    }
  })
})

describe('countableLines', () => {
  it('sums only countable files', () => {
    expect(countableLines([
      { filename: 'data/itens_agregados.json', additions: 286_469, deletions: 0 },
      { filename: 'src/piloto/regras.ts', additions: 120, deletions: 30 },
      { filename: 'web/app.tsx', additions: 40, deletions: 10 },
    ])).toEqual({ additions: 160, deletions: 40 })
  })

  it('drops the whole commit when even the code part is vendored-sized', () => {
    expect(countableLines([
      { filename: 'lib/copied-library.js', additions: VENDORED_COMMIT_LINES + 1, deletions: 0 },
    ])).toEqual({ additions: 0, deletions: 0 })
  })
})
