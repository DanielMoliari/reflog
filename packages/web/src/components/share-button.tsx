'use client'

import { useState } from 'react'
import { Share2, Copy, Check, Download, ExternalLink, Loader2, Moon, Sun } from 'lucide-react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Button } from '@/components/ui/button'
import { useSheetTheme } from '@/components/sheet-theme'
import { parseSheetTheme, themeQuery } from '@/lib/sheet-theme'
import { SITE_URL } from '@/lib/site'
import { formatNumber } from '@/lib/utils'

interface ShareButtonProps {
  username: string
  totalCommits: number
  currentStreak: number | null
  activeDays: number
}

function buildLinkedInPost(totalCommits: number, currentStreak: number | null, activeDays: number, url: string): string {
  const streakLine = currentStreak && currentStreak > 0
    ? `${currentStreak}-day active streak\n`
    : ''
  return `Just hit ${formatNumber(totalCommits)} commits tracked on reflog, my developer pulse in one view.

${streakLine}${activeDays} active days in the last year
All my GitHub stats, languages, and contribution patterns in one place

If you're a developer who likes tracking your progress like an athlete, check out reflog, Strava for developers.

${url}`
}

function LinkedInIcon() {
  return (
    <svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="#0A66C2" xmlns="http://www.w3.org/2000/svg">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  )
}

function XIcon() {
  return (
    <svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="#ddd5bf" xmlns="http://www.w3.org/2000/svg">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.748l7.73-8.835L1.254 2.25H8.08l4.26 5.632L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77z" />
    </svg>
  )
}

type Busy = 'png' | 'jpg' | null

function saveBlob(blob: Blob, filename: string) {
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 10_000)
}

/** O servidor só desenha PNG; o JPG é convertido aqui, no navegador. */
async function toJpg(png: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(png)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas unavailable')
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('jpg encoding failed'))), 'image/jpeg', 0.94),
  )
}

const itemClass =
  'flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm text-slate-300 outline-none data-[highlighted]:bg-surface-3 data-[highlighted]:text-slate-100'

export function ShareButton({ username, totalCommits, currentStreak, activeDays }: ShareButtonProps) {
  const { theme, setTheme } = useSheetTheme()
  const [copiedLink, setCopiedLink] = useState(false)
  const [copiedPost, setCopiedPost] = useState(false)
  const [busy, setBusy] = useState<Busy>(null)
  const [failed, setFailed] = useState(false)

  const profileUrl = `${SITE_URL}/u/${username}${themeQuery(theme)}`
  const postText = buildLinkedInPost(totalCommits, currentStreak, activeDays, profileUrl)
  const linkedInShareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(profileUrl)}`
  const twitterShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    `Just hit ${formatNumber(totalCommits)} commits tracked on reflog, my developer pulse in one view.\n\n${currentStreak && currentStreak > 0 ? `${currentStreak}-day streak · ` : ''}${activeDays} active days this year\n\n${profileUrl}`
  )}`

  function copyLink() {
    void navigator.clipboard.writeText(profileUrl).then(() => {
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 1800)
    })
  }

  function copyPost() {
    void navigator.clipboard.writeText(postText).then(() => {
      setCopiedPost(true)
      setTimeout(() => setCopiedPost(false), 1800)
    })
  }

  async function download(format: 'png' | 'jpg') {
    if (busy) return
    setBusy(format)
    setFailed(false)
    try {
      const res = await fetch(`/u/${encodeURIComponent(username)}/card?theme=${theme}&download=1`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const png = await res.blob()
      saveBlob(format === 'png' ? png : await toJpg(png), `reflog-${username}-${theme}.${format}`)
    } catch {
      setFailed(true)
    } finally {
      setBusy(null)
    }
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="outline" size="sm">
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          Share
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="sheet-menu z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] w-[min(20rem,calc(100vw-24px))] origin-[var(--radix-dropdown-menu-content-transform-origin)] overflow-y-auto rounded-xl border border-border-2 bg-surface-2 p-2 shadow-lg animate-in fade-in-0 zoom-in-95"
        >
          {/* O cartão como ele sai, nas duas impressões (empilhadas: a troca é um fade) */}
          <div className="relative aspect-[1200/627] overflow-hidden rounded-lg border border-border bg-surface-3">
            {(['light', 'dark'] as const).map((t) => (
              <img
                key={t}
                src={`/u/${encodeURIComponent(username)}/card?theme=${t}`}
                alt={t === theme ? `Share card of @${username}, ${t} version` : ''}
                aria-hidden={t !== theme}
                className="absolute inset-0 h-full w-full transition-opacity duration-300"
                style={{ opacity: t === theme ? 1 : 0 }}
              />
            ))}
          </div>

          <DropdownMenu.RadioGroup value={theme} onValueChange={(v) => setTheme(parseSheetTheme(v))} aria-label="Card theme" className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-surface-3 p-1">
            {([['light', 'Light', Sun], ['dark', 'Dark', Moon]] as const).map(([value, label, Icon]) => (
              <DropdownMenu.RadioItem
                key={value}
                value={value}
                onSelect={(e) => e.preventDefault()}
                className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-medium text-slate-400 outline-none transition-colors data-[state=checked]:bg-surface data-[state=checked]:text-slate-50 data-[highlighted]:text-slate-100 data-[highlighted]:ring-1 data-[highlighted]:ring-border-2"
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>

          <div className="mt-2 grid grid-cols-2 gap-2">
            {(['png', 'jpg'] as const).map((format) => (
              <DropdownMenu.Item
                key={format}
                onSelect={(e) => { e.preventDefault(); void download(format) }}
                aria-label={`Download card as ${format.toUpperCase()}`}
                aria-busy={busy === format}
                className="press flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border-2 text-sm font-semibold text-slate-100 outline-none transition-colors data-[highlighted]:border-accent data-[highlighted]:text-accent"
              >
                {busy === format
                  ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  : <Download className="h-4 w-4" aria-hidden="true" />}
                {format.toUpperCase()}
              </DropdownMenu.Item>
            ))}
          </div>
          <p className="px-1 pt-2 text-[11px] text-slate-500" role="status">
            {failed ? 'The card could not be generated. Try again in a moment.' : 'The link you share opens in the theme picked here.'}
          </p>

          <DropdownMenu.Separator className="my-1.5 h-px bg-border" />

          <DropdownMenu.Item asChild>
            <a href={linkedInShareUrl} target="_blank" rel="noopener noreferrer" className={itemClass}>
              <LinkedInIcon />
              <span>Share on LinkedIn</span>
              <ExternalLink className="ml-auto h-3 w-3 text-slate-600" aria-hidden="true" />
            </a>
          </DropdownMenu.Item>

          <DropdownMenu.Item asChild>
            <a href={twitterShareUrl} target="_blank" rel="noopener noreferrer" className={itemClass}>
              <XIcon />
              <span>Share on X / Twitter</span>
              <ExternalLink className="ml-auto h-3 w-3 text-slate-600" aria-hidden="true" />
            </a>
          </DropdownMenu.Item>

          <DropdownMenu.Item onSelect={(e) => { e.preventDefault(); copyLink() }} className={itemClass}>
            {copiedLink
              ? <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              : <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />}
            <span>{copiedLink ? 'Link copied' : 'Copy profile link'}</span>
          </DropdownMenu.Item>

          <DropdownMenu.Item onSelect={(e) => { e.preventDefault(); copyPost() }} className={itemClass}>
            {copiedPost
              ? <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              : <LinkedInIcon />}
            <span>{copiedPost ? 'Post text copied' : 'Copy a ready-made post'}</span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
