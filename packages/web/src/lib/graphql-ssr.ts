// Tiny server-side GraphQL fetcher for use in Next.js Server Components and
// `generateMetadata`. The Apollo client in `apollo-client.ts` is tied to
// `localStorage` and only runs on the client; this helper does plain `fetch`
// against the API — which is the right shape for public, anonymous queries.

interface GraphQLResponse<T> {
  data?: T
  errors?: { message: string }[]
}

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:17642'

async function postOnce<T>(
  query: string,
  variables: Record<string, unknown>,
  init: { next?: { revalidate: number }; cache?: 'no-store' },
): Promise<{ ok: true; data: T | null } | { ok: false; reason: string }> {
  try {
    const res = await fetch(`${API_URL}/api/graphql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
      ...init,
    })
    if (!res.ok) return { ok: false, reason: `HTTP ${res.status}` }
    const json = (await res.json()) as GraphQLResponse<T>
    if (json.errors && json.errors.length > 0) {
      return { ok: false, reason: json.errors.map((e) => e.message).join('; ') }
    }
    return { ok: true, data: json.data ?? null }
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) }
  }
}

export async function ssrGraphQL<T>(
  query: string,
  variables: Record<string, unknown>,
  options: { revalidate?: number } = {},
): Promise<T | null> {
  // Caching via the Next.js fetch cache so the public profile route renders
  // fast even under viral load — the API still has its own 5-minute Redis cache,
  // so this is a second layer of defence.
  const first = await postOnce<T>(query, variables, { next: { revalidate: options.revalidate ?? 60 } })
  if (first.ok) return first.data

  // A failed call (API restarting, throttled, internal error) must not look like
  // "profile not found" — and the failed response may now sit in the fetch cache,
  // so retry once bypassing it. Log so the failure is visible in the web logs.
  console.error(`[ssrGraphQL] failed (${first.reason}); retrying once without cache`)
  const retry = await postOnce<T>(query, variables, { cache: 'no-store' })
  if (retry.ok) return retry.data
  console.error(`[ssrGraphQL] retry failed (${retry.reason})`)
  return null
}
