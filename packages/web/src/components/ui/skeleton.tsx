import { cn } from '@/lib/utils'

/** Esqueleto de tinta: um brilho lento atravessa a forma (só opacity/transform). */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('animate-pulse rounded-lg bg-surface-2', className)} {...props} />
}

export { Skeleton }
