import { describe, it, expect, vi } from 'vitest'
import { GitHubApiAdapter, isTransientGitHubError } from './github-api.adapter'

type Node = { committedDate: string; additions: number; deletions: number }

const page = (nodes: Node[], endCursor: string | null) => ({
  repository: {
    defaultBranchRef: {
      target: { history: { nodes, pageInfo: { hasNextPage: endCursor !== null, endCursor } } },
    },
  },
})

const commit = (day: string, additions = 1, deletions = 0): Node => ({
  committedDate: `${day}T12:00:00Z`, additions, deletions,
})

const http = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status })

class TestAdapter extends GitHubApiAdapter {
  protected override delay(): Promise<void> {
    return Promise.resolve()
  }
}

function makeAdapter(graphql: ReturnType<typeof vi.fn>): GitHubApiAdapter {
  const adapter = new TestAdapter()
  vi.spyOn(adapter as unknown as { buildClient: () => unknown }, 'buildClient').mockReturnValue({ graphql })
  return adapter
}

const since = new Date('2026-07-10T00:00:00Z')

describe('GitHubApiAdapter.getCommitActivity', () => {
  it('shrinks the page and retries the same cursor when GitHub times out, then grows back', async () => {
    const graphql = vi.fn()
      .mockResolvedValueOnce(page([commit('2026-12-15')], 'c1'))
      .mockRejectedValueOnce(http(502))
      .mockResolvedValueOnce(page([commit('2026-12-03', 731_971, 1_048)], 'c2'))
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
    expect(byDay['2026-12-03']).toMatchObject({ count: 1, additions: 731_971 })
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
