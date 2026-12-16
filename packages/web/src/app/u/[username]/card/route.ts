import { parseSheetTheme } from '@/lib/sheet-theme'
import { fetchShareCardProfile, renderShareCard } from '@/lib/share-card/render'

export const runtime = 'edge'

/**
 * GET /u/:username/card              imagem de prévia de link (1200x627)
 *     ?theme=dark                    versão escura
 *     ?download=1                    mesmo cartão em 2x, como arquivo PNG
 */
export async function GET(request: Request, { params }: { params: Promise<{ username: string }> }): Promise<Response> {
  const { username } = await params
  const query = new URL(request.url).searchParams
  const theme = parseSheetTheme(query.get('theme'))
  const download = query.get('download') === '1'

  try {
    const profile = await fetchShareCardProfile(username)
    if (!profile) return new Response('Profile not found', { status: 404 })

    const headers: Record<string, string> = {
      'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=86400',
    }
    if (download) {
      const safe = profile.username.replace(/[^a-zA-Z0-9-]/g, '')
      headers['Content-Disposition'] = `attachment; filename="reflog-${safe}-${theme}.png"`
    }
    return await renderShareCard(profile, { theme, scale: download ? 2 : 1, headers })
  } catch (err) {
    console.error('[share card]', err)
    return new Response('Card unavailable, try again in a moment', { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
