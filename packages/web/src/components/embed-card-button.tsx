'use client'

import { useState } from 'react'
import { Code2, Copy, Check } from 'lucide-react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import * as Tabs from '@radix-ui/react-tabs'
import { Button } from '@/components/ui/button'
import { useSheetTheme } from '@/components/sheet-theme'
import { themeQuery } from '@/lib/sheet-theme'
import { SITE_URL } from '@/lib/site'
import { cn } from '@/lib/utils'

type EmbedTheme = 'light' | 'dark' | 'auto'

const THEMES: { value: EmbedTheme; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'auto', label: 'Auto' },
]

interface EmbedCardButtonProps {
  username: string
}

export function EmbedCardButton({ username }: EmbedCardButtonProps) {
  const [copied, setCopied] = useState<'md' | 'html' | null>(null)

  const { theme: sheetTheme } = useSheetTheme()
  const [picked, setPicked] = useState<EmbedTheme | null>(null)
  const theme = picked ?? sheetTheme

  const base = `${SITE_URL}/api/v1/card/${username}`
  const darkUrl = `${base}${themeQuery('dark')}`
  const cardUrl = theme === 'dark' ? darkUrl : base
  const profileUrl = `${SITE_URL}/u/${username}${theme === 'auto' ? '' : themeQuery(theme)}`
  const img = `<img src="${cardUrl}" alt="reflog card" width="495" height="195" />`
  // "Auto" acompanha o tema de quem lê (o GitHub respeita <picture> no README)
  const auto = `<picture><source media="(prefers-color-scheme: dark)" srcset="${darkUrl}" />${img}</picture>`
  const html = `<a href="${profileUrl}">${theme === 'auto' ? auto : img}</a>`
  const markdown = theme === 'auto' ? html : `[![reflog card](${cardUrl})](${profileUrl})`

  function handleCopy(type: 'md' | 'html') {
    const text = type === 'md' ? markdown : html
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(type)
      setTimeout(() => setCopied(null), 1800)
    })
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="outline" size="sm">
          <Code2 className="h-3.5 w-3.5" />
          Embed card
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="sheet-menu z-50 w-[min(20rem,calc(100vw-24px))] rounded-lg border border-border-2 bg-surface-2 p-4 shadow-lg animate-in fade-in-0 zoom-in-95"
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <p className="mb-1 text-xs font-medium uppercase tracking-widest text-slate-500">
            Embed your reflog card
          </p>
          <p className="mb-3 text-xs text-slate-600">
            Drop this into any README or webpage, the card updates automatically.
          </p>

          <div role="group" aria-label="Card theme" className="mb-2 flex gap-1 rounded-md bg-surface-3 p-0.5">
            {THEMES.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={theme === value}
                onClick={() => setPicked(value)}
                className={cn(
                  'h-7 flex-1 cursor-pointer rounded text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  theme === value ? 'bg-surface-2 text-slate-100' : 'text-slate-500 hover:text-slate-300',
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {theme === 'auto' && (
            <p className="mb-2 text-[11px] text-slate-500">Follows the reader: light on a light README, dark on a dark one.</p>
          )}

          <Tabs.Root defaultValue="md">
            <Tabs.List className="mb-3 flex gap-1 rounded-md bg-surface-3 p-0.5">
              <Tabs.Trigger
                value="md"
                className="flex-1 rounded px-2 py-1 text-xs text-slate-500 transition-colors data-[state=active]:bg-surface-2 data-[state=active]:text-slate-200"
              >
                Markdown
              </Tabs.Trigger>
              <Tabs.Trigger
                value="html"
                className="flex-1 rounded px-2 py-1 text-xs text-slate-500 transition-colors data-[state=active]:bg-surface-2 data-[state=active]:text-slate-200"
              >
                HTML
              </Tabs.Trigger>
            </Tabs.List>

            <Tabs.Content value="md">
              <div className="flex items-center gap-2 rounded-md border border-accent/20 bg-accent/5 px-2.5 py-1.5">
                <span className="flex-1 truncate font-mono text-[11px] text-accent">{markdown}</span>
                <Button variant="ghost" size="icon-sm" onClick={() => handleCopy('md')} title="Copy markdown">
                  {copied === 'md'
                    ? <Check className="h-3.5 w-3.5 text-emerald-400" />
                    : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </Tabs.Content>

            <Tabs.Content value="html">
              <div className="flex items-start gap-2 rounded-md border border-accent/20 bg-accent/5 px-2.5 py-1.5">
                <span className="flex-1 break-all font-mono text-[11px] leading-relaxed text-accent">{html}</span>
                <Button variant="ghost" size="icon-sm" onClick={() => handleCopy('html')} title="Copy HTML" className="mt-0.5 shrink-0">
                  {copied === 'html'
                    ? <Check className="h-3.5 w-3.5 text-emerald-400" />
                    : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </Tabs.Content>
          </Tabs.Root>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
