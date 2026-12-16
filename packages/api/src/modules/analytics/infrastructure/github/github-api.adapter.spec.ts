import { describe, it, expect, vi } from 'vitest'
import { GitHubApiAdapter, isTransientGitHubError } from './github-api.adapter'

type Node = { oid: string; committedDate: string; additions: number; deletions: number }

const page = (nodes: Node[], endCursor: string | null) => ({
  repository: {
    defaultBranchRef: {
      target: { history: { nodes, pageInfo: { hasNextPage: endCursor !== null, endCursor } } },
    },
  },
})

let oidSeq = 0
const commit = (day: string, additions = 1, deletions = 0, oid = `oid${++oidSeq}`): Node => ({
  oid, committedDate: `${day}T12:00:00Z`, additions, deletions,
})

const http = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status })

class TestAdapter extends GitHubApiAdapter {
  protected override delay(): Promise<void> {
    return Promise.resolve()
  }
}

function makeAdapter(graphql: ReturnType<typeof vi.fn>, getCommit = vi.fn()): GitHubApiAdapter {
  const adapter = new TestAdapter()
  vi.spyOn(adapter as unknown as { buildClient: () => unknown }, 'buildClient').mockReturnValue({ graphql, repos: { getCommit } })
  return adapter
}

const files = (list: Array<[string, number, number]>) => ({
  data: { files: list.map(([filename, additions, deletions]) => ({ filename, additions, deletions })) },
})

const since = new Date('2026-07-10T00:00:00Z')

describe('GitHubApiAdapter.getCommitActivity', () => {
  it('shrinks the page and retries the same cursor when GitHub times out, then grows back', async () => {
    const graphql = vi.fn()
      .mockResolvedValueOnce(page([commit('2026-12-15')], 'c1'))
      .mockRejectedValueOnce(http(502))
      .mockResolvedValueOnce(page([commit('2026-12-03', 30, 5)], 'c2'))
      .mockResolvedValueOnce(page([commit('2026-07-19'), commit('2026-07-19', 2, 1)], null))
    const result = await makeAdapter(graphql).getCommitActivity('t', 'DanielMoliari', 'Apex', since)

    const calls = graphql.mock.calls.map(([, vars]) => ({ first: vars.first, cursor: vars.cursor }))
    expect(calls).toEqual([
      { first: 50, cursor: null },
      { first: 50, cursor: 'c1' }, // 502
      { first: 25, cursor: 'c1' }, // same cursor, half the page
      { first: 50, cursor: 'c2' },
    ])
    expect(graphql.mock.calls[0]![1].request).toEqual({ retries: 0 })

    const byDay = Object.fromEntries(result.map((d) => [d.date.toISOString().slice(0, 10), d]))
    expect(Object.keys(byDay).sort()).toEqual(['2026-07-19', '2026-12-03', '2026-12-15'])
    expect(byDay['2026-07-19']).toMatchObject({ count: 2, additions: 3, deletions: 1 })
    expect(byDay['2026-12-03']).toMatchObject({ count: 1, additions: 30, deletions: 5 })
  })

  it('recounts giant commits file by file, leaving data files out of the line totals', async () => {
    const graphql = vi.fn().mockResolvedValueOnce(page([
      commit('2026-12-03', 731_971, 1_048, 'giant'),
      commit('2026-12-03', 200, 50, 'normal'),
    ], null))
    const getCommit = vi.fn().mockResolvedValueOnce(files([
      ['data/itens_agregados.json', 731_000, 1_000],
      ['src/piloto/regras.ts', 971, 48],
    ]))
    const [day] = await makeAdapter(graphql, getCommit).getCommitActivity('t', 'DanielMoliari', 'Apex', since)

    expect(getCommit).toHaveBeenCalledTimes(1) // only the giant one costs a request
    expect(getCommit.mock.calls[0]![0]).toMatchObject({ ref: 'giant', page: 1 })
    expect(day).toMatchObject({ count: 2, additions: 971 + 200, deletions: 48 + 50 })
  })

  it('fails the sync (to retry later) when GitHub times out inspecting a giant commit', async () => {
    const graphql = vi.fn().mockResolvedValueOnce(page([commit('2026-12-03', 100_000, 0)], null))
    const getCommit = vi.fn().mockRejectedValue(http(502))
    await expect(makeAdapter(graphql, getCommit).getCommitActivity('t', 'o', 'r', since)).rejects.toThrow('HTTP 502')
  })

  it('leaves the lines out when a giant commit cannot be inspected for good', async () => {
    const graphql = vi.fn().mockResolvedValueOnce(page([commit('2026-12-03', 100_000, 0)], null))
    const getCommit = vi.fn().mockRejectedValue(http(422))
    const [day] = await makeAdapter(graphql, getCommit).getCommitActivity('t', 'o', 'r', since)
    expect(day).toMatchObject({ count: 1, additions: 0, deletions: 0 })
  })

  it('throws (instead of returning []) when even the smallest page keeps failing', async () => {
    const graphql = vi.fn().mockRejectedValue(http(502))
    await expect(makeAdapter(graphql).getCommitActivity('t', 'o', 'r', since)).rejects.toThrow(/pages of 5/)
    // 50 → 25 → 12 → 6 → 5, then 2 more tries at 5
    expect(graphql.mock.calls.map(([, v]) => v.first)).toEqual([50, 25, 12, 6, 5, 5, 5])
  })

  it('does not retry permanent errors', async () => {
    const graphql = vi.fn().mockRejectedValue(http(401))
    await expect(makeAdapter(graphql).getCommitActivity('t', 'o', 'r', since)).rejects.toThrow('HTTP 401')
    expect(graphql).toHaveBeenCalledTimes(1)
  })

  it('returns nothing for an empty repository (no default branch)', async () => {
    const graphql = vi.fn().mockResolvedValue({ repository: { defaultBranchRef: null } })
    await expect(makeAdapter(graphql).getCommitActivity('t', 'o', 'r', since)).resolves.toEqual([])
  })
})

describe('isTransientGitHubError', () => {
  it('treats 5xx and GraphQL timeouts as transient, 4xx as permanent', () => {
    expect(isTransientGitHubError(http(502))).toBe(true)
    expect(isTransientGitHubError(http(504))).toBe(true)
    expect(isTransientGitHubError(http(404))).toBe(false)
    expect(isTransientGitHubError(new Error('Something went wrong while executing your query. This may be the result of a timeout'))).toBe(true)
    expect(isTransientGitHubError(new Error('Could not resolve to a Repository'))).toBe(false)
  })
})
