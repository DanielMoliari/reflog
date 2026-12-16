'use client'

import { createContext, useCallback, useContext, useState } from 'react'
import { flushSync } from 'react-dom'
import { Moon, Sun } from 'lucide-react'
import { themeQuery, type SheetTheme } from '@/lib/sheet-theme'
import { cn } from '@/lib/utils'

const SheetThemeContext = createContext<{ theme: SheetTheme; setTheme: (t: SheetTheme) => void }>({
  theme: 'light',
  setTheme: () => {},
})

export const useSheetTheme = () => useContext(SheetThemeContext)

/**
 * Guarda em qual impressão a folha está. O endereço acompanha (`?theme=dark`), então
 * o link copiado, a prévia do link e o cartão baixado saem sempre iguais ao que está na tela.
 */
export function SheetThemeProvider({ initial, children }: { initial: SheetTheme; children: React.ReactNode }) {
  const [theme, setThemeState] = useState<SheetTheme>(initial)

  const setTheme = useCallback((next: SheetTheme) => {
    const apply = () => {
      setThemeState(next)
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${themeQuery(next)}${window.location.hash}`)
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced || typeof document.startViewTransition !== 'function') {
      apply()
      return
    }
    // a folha é "reimpressa" da esquerda para a direita (ver ::view-transition em globals.css)
    document.startViewTransition(() => flushSync(apply))
  }, [])

  return (
    <SheetThemeContext.Provider value={{ theme, setTheme }}>
      <div data-sheet={theme}>{children}</div>
    </SheetThemeContext.Provider>
  )
}

const OPTIONS = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
] as const

export function SheetThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useSheetTheme()
  return (
    <div role="group" aria-label="Sheet theme" className={cn('inline-flex rounded-lg border border-border-2 p-0.5', className)}>
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={theme === value}
          onClick={() => theme !== value && setTheme(value)}
          className={cn(
            'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
            theme === value ? 'bg-surface-3 text-slate-50' : 'text-slate-400 hover:text-slate-200',
          )}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
        </button>
      ))}
    </div>
  )
}
