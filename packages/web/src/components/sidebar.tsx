'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useQuery } from '@apollo/client/react'
import { LayoutDashboard, GitBranch, Flame, Settings, PanelLeftClose, PanelLeftOpen, X, Sparkles, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUIStore } from '@/store/ui-store'
import { Button } from '@/components/ui/button'
import { BrandLogo, LogMark } from '@/components/brand-logo'
import { ME_QUERY, STREAK_QUERY } from '@/graphql/queries'
import type { StreakData, User } from '@/graphql/types'

const NAV_MAIN = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/repos', label: 'Repositories', icon: GitBranch },
  { href: '/streaks', label: 'Streaks', icon: Flame },
  { href: `/year/${new Date().getFullYear()}`, label: 'Year in Code', icon: Sparkles },
]

const NAV_BOTTOM = [{ href: '/settings', label: 'Settings', icon: Settings }]

function navItemClass(active: boolean, collapsed: boolean) {
  return cn(
    'group relative flex h-10 items-center gap-3 rounded-lg px-3 text-[14px] transition-colors duration-150',
    active ? 'bg-surface-2 text-slate-50' : 'text-slate-400 hover:bg-surface-2/60 hover:text-slate-100',
    collapsed && 'justify-center px-0',
  )
}

function ActiveTick({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r bg-accent transition-[opacity,transform] duration-200',
        active ? 'scale-y-100 opacity-100' : 'scale-y-0 opacity-0',
      )}
    />
  )
}

function NavLinks({ onLinkClick }: { onLinkClick?: () => void }) {
  const pathname = usePathname()
  const { sidebarOpen } = useUIStore()
  const { data: meData } = useQuery<{ me: User }>(ME_QUERY)
  const isTeamPlan = meData?.me?.plan === 'TEAM'
  const collapsed = !sidebarOpen && !onLinkClick

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/')

  return (
    <>
      {NAV_MAIN.map(({ href, label, icon: Icon }) => {
        const active = isActive(href)
        return (
          <Link key={href} href={href} onClick={onLinkClick} title={collapsed ? label : undefined} className={navItemClass(active, collapsed)} aria-current={active ? 'page' : undefined}>
            <ActiveTick active={active} />
            <Icon className={cn('h-[18px] w-[18px] shrink-0', active ? 'text-accent' : '')} aria-hidden="true" />
            {!collapsed && <span>{label}</span>}
          </Link>
        )
      })}

      <Link href="/team" onClick={onLinkClick} title={collapsed ? 'Team' : undefined} className={navItemClass(isActive('/team'), collapsed)}>
        <ActiveTick active={isActive('/team')} />
        <Users className={cn('h-[18px] w-[18px] shrink-0', isActive('/team') ? 'text-accent' : '')} aria-hidden="true" />
        {!collapsed && (
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <span className="truncate">Team</span>
            {!isTeamPlan && <span className="label rounded bg-accent/10 px-1.5 py-1 text-accent">Soon</span>}
          </span>
        )}
      </Link>

      {NAV_BOTTOM.map(({ href, label, icon: Icon }) => {
        const active = isActive(href)
        return (
          <Link key={href} href={href} onClick={onLinkClick} title={collapsed ? label : undefined} className={navItemClass(active, collapsed)} aria-current={active ? 'page' : undefined}>
            <ActiveTick active={active} />
            <Icon className={cn('h-[18px] w-[18px] shrink-0', active ? 'text-accent' : '')} aria-hidden="true" />
            {!collapsed && <span>{label}</span>}
          </Link>
        )
      })}
    </>
  )
}

/** Mini registro no rodapé da barra: sequência atual e os 7 últimos dias como pontos. */
function StreakTicker() {
  const { data } = useQuery<{ streak: StreakData | null }>(STREAK_QUERY, { fetchPolicy: 'cache-first' })
  const { sidebarOpen } = useUIStore()
  const streak = data?.streak?.currentStreak ?? 0
  if (!sidebarOpen) {
    return (
      <div className="flex flex-col items-center gap-1 py-3" title={`${streak}-day streak`}>
        <Flame className={cn('h-4 w-4', streak > 0 ? 'text-accent' : 'text-slate-600')} fill={streak > 0 ? 'currentColor' : 'none'} aria-hidden="true" />
        <span className="tabular text-[11px] text-slate-300">{streak}</span>
      </div>
    )
  }
  return (
    <div className="mx-2 mb-2 rounded-xl border border-border bg-surface-2/50 p-3">
      <div className="flex items-baseline justify-between">
        <span className="label">Streak</span>
        <span className="font-display text-2xl leading-none text-slate-50">{streak}</span>
      </div>
      <div className="mt-3 flex items-end justify-between" aria-hidden="true">
        {Array.from({ length: 7 }).map((_, i) => {
          const on = i >= 7 - Math.min(streak, 7)
          return <span key={i} className={cn('block rounded-full', on ? 'bg-accent' : 'bg-slate-700/60')} style={{ width: on ? 9 : 5, height: on ? 9 : 5 }} />
        })}
      </div>
      <p className="label mt-3 normal-case tracking-normal text-slate-500">
        {streak > 0 ? 'Last 7 days on the record' : 'Commit today to start one'}
      </p>
    </div>
  )
}

export function MobileDrawer() {
  const { mobileMenuOpen, setMobileMenuOpen } = useUIStore()
  if (!mobileMenuOpen) return null
  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-[2px] md:hidden" onClick={() => setMobileMenuOpen(false)} />
      <aside className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border bg-surface md:hidden">
        <div className="flex h-16 items-center justify-between border-b border-border px-5">
          <BrandLogo href="/dashboard" />
          <button onClick={() => setMobileMenuOpen(false)} className="cursor-pointer rounded-md p-2 text-slate-500 hover:text-slate-200" aria-label="Close menu">
            <X className="h-4 w-4" />
          </button>
        </div>
        <nav className="flex-1 space-y-1 p-3 pt-4">
          <NavLinks onLinkClick={() => setMobileMenuOpen(false)} />
        </nav>
      </aside>
    </>
  )
}

/** Barra inferior no celular: as 4 telas de uso diário ao alcance do polegar. */
export function MobileTabBar() {
  const pathname = usePathname()
  const tabs = [
    { href: '/dashboard', label: 'Today', icon: LayoutDashboard },
    { href: '/repos', label: 'Repos', icon: GitBranch },
    { href: '/streaks', label: 'Streaks', icon: Flame },
    { href: `/year/${new Date().getFullYear()}`, label: 'Year', icon: Sparkles },
  ]
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-border bg-bg/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      {tabs.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(href + '/')
        return (
          <Link key={href} href={href} aria-current={active ? 'page' : undefined} className="press flex h-14 flex-col items-center justify-center gap-1">
            <Icon className={cn('h-[19px] w-[19px]', active ? 'text-accent' : 'text-slate-500')} aria-hidden="true" />
            <span className={cn('label tracking-wider', active ? 'text-slate-100' : '')}>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export function Sidebar() {
  const { sidebarOpen, toggleSidebar } = useUIStore()
  return (
    <aside className={cn('hidden h-full flex-col border-r border-border bg-surface/60 transition-[width] duration-200 md:flex', sidebarOpen ? 'w-60' : 'w-[68px]')}>
      <div className={cn('flex h-16 items-center border-b border-border', sidebarOpen ? 'px-5' : 'justify-center')}>
        {sidebarOpen ? <BrandLogo href="/dashboard" /> : (
          <Link href="/dashboard" aria-label="reflog"><LogMark size={26} /></Link>
        )}
      </div>
      <nav className="flex-1 space-y-1 p-3 pt-4">
        <NavLinks />
      </nav>
      <StreakTicker />
      <div className="border-t border-border p-3">
        <Button variant="ghost" size="icon" onClick={toggleSidebar} className="w-full" title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'} aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}>
          {sidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
        </Button>
      </div>
    </aside>
  )
}
