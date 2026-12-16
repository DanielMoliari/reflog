'use client'

import type { ReactNode } from 'react'

type EmptyStateVariant = 'dashed' | 'gradient'

interface EmptyStateProps {
  icon: ReactNode
  title: string
  description?: string
  variant?: EmptyStateVariant
  height?: number | string
  action?: ReactNode
}

/**
 * Estado vazio como linha de caderno em branco: uma fileira de pontos de meio-tom
 * ainda sem tinta, e a explicação embaixo.
 */
export function EmptyState({ icon, title, description, variant = 'dashed', height = 200, action }: EmptyStateProps) {
  return (
    <div
      className={
        variant === 'gradient'
          ? 'flex flex-col items-center justify-center gap-3 rounded-xl bg-surface-2/40 p-8'
          : 'flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border-2 p-8'
      }
      style={{ minHeight: height }}
    >
      <div className="flex items-center gap-1.5 text-slate-600" aria-hidden="true">
        {[2, 3.4, 4.6, 3.4, 2].map((r, i) => (
          <span key={i} className="block rounded-full bg-current opacity-30" style={{ width: r * 2, height: r * 2 }} />
        ))}
      </div>
      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-slate-400">
        {icon}
      </div>
      <div className="text-center">
        <p className="font-display text-lg text-slate-200">{title}</p>
        {description && <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-slate-500">{description}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  )
}
