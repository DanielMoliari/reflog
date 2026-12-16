/**
 * Which changed lines count toward a developer's line totals.
 *
 * Commits that dump data (JSON exports, SQLite files, lockfiles, generated bundles) can add
 * hundreds of thousands of lines and drown the real code in the totals. Small commits are taken
 * as GitHub reports them (no extra request); a commit above GIANT_COMMIT_LINES is inspected file
 * by file and only source files count; if even that leaves more than VENDORED_COMMIT_LINES
 * (a copied library, a generated client), the commit's lines are dropped. The commit itself
 * always counts as a commit.
 */

export const GIANT_COMMIT_LINES = 5_000
export const VENDORED_COMMIT_LINES = 20_000

const DATA_EXTENSIONS = new Set([
  'json', 'jsonl', 'ndjson', 'geojson', 'csv', 'tsv', 'xls', 'xlsx', 'parquet',
  'db', 'sqlite', 'sqlite3', 'dump', 'bak', 'log',
  'lock', 'map', 'snap', 'svg', 'pdf', 'txt',
])

const LOCKFILES = new Set([
  'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb', 'composer.lock',
  'poetry.lock', 'pipfile.lock', 'cargo.lock', 'gemfile.lock', 'go.sum', 'mix.lock',
])

const GENERATED_DIRS = /(^|\/)(node_modules|vendor|dist|build|\.next|coverage|__generated__|generated)\//i

export function isCountableFile(path: string): boolean {
  const lower = path.toLowerCase()
  const name = lower.slice(lower.lastIndexOf('/') + 1)
  if (LOCKFILES.has(name)) return false
  if (GENERATED_DIRS.test(lower)) return false
  if (/\.min\.(js|css)$/.test(name)) return false
  const dot = name.lastIndexOf('.')
  const ext = dot > 0 ? name.slice(dot + 1) : ''
  return !DATA_EXTENSIONS.has(ext)
}

export type FileChange = { filename: string; additions: number; deletions: number }

export function countableLines(files: FileChange[]): { additions: number; deletions: number } {
  let additions = 0
  let deletions = 0
  for (const f of files) {
    if (!isCountableFile(f.filename)) continue
    additions += f.additions
    deletions += f.deletions
  }
  if (additions + deletions > VENDORED_COMMIT_LINES) return { additions: 0, deletions: 0 }
  return { additions, deletions }
}
