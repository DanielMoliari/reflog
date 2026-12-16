'use client'

import { useId, useState } from 'react'
import { Share2, X, Check, Copy } from 'lucide-react'
import { SITE_URL } from '@/lib/site'

const MILESTONES = [7, 30, 60, 100, 200, 365]

function getMilestone(streak: number): number | null {
  return [...MILESTONES].reverse().find((m) => streak >= m) ?? null
}

function getMilestoneLabel(days: number): string {
  if (days >= 365) return 'One full year'
  if (days >= 200) return 'Two hundred days'
  if (days >= 100) return 'Triple digits'
  if (days >= 60) return 'Two months straight'
  if (days >= 30) return 'One month strong'
  return 'One week done'
}

/** Carimbo circular com texto em arco: "ON THE RECORD". */
export function Stamp({ size = 112, className }: { size?: number; className?: string }) {
  const id = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-hidden="true">
      <defs>
        <path id={id} d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
      </defs>
      <circle cx="60" cy="60" r="56" fill="none" stroke="#ff5a26" strokeWidth="2" />
      <circle cx="60" cy="60" r="34" fill="none" stroke="#ff5a26" strokeWidth="1" strokeDasharray="2 3" />
      <text fontFamily="var(--font-jetbrains), monospace" fontSize="10.5" letterSpacing="3.2" fill="#ff5a26" fontWeight="600">
        <textPath href={`#${id}`} startOffset="0">
          ON THE RECORD · ON THE RECORD ·
        </textPath>
      </text>
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={46 + i * 14} cy="60" r={3 + i * 1.6} fill="#ff5a26" />
      ))}
    </svg>
  )
}

interface StreakMilestoneCardProps {
  streak: number
  username: string | null | undefined
  onDismiss: () => void
}

/**
 * A conquista vira um bilhete impresso em papel (cartão compartilhável): número em serifa,
 * carimbo vermelhão levemente torto, picote nas laterais.
 */
export function StreakMilestoneCard({ streak, username, onDismiss }: StreakMilestoneCardProps) {
  const milestone = getMilestone(streak)
  const [copied, setCopied] = useState<'link' | 'post' | null>(null)

  if (!milestone) return null

  const label = getMilestoneLabel(milestone)
  const profileUrl = username ? `${window.location.origin}/u/${username}` : null

  const postText = `${milestone}-day coding streak on reflog.\n\n${label}: ${milestone} consecutive days of shipping.\n\nTrack your own dev momentum:\n${profileUrl ?? SITE_URL}`

  function flash(k: 'link' | 'post') {
    setCopied(k)
    setTimeout(() => setCopied(null), 2000)
  }
  const copyLink = () => profileUrl && void navigator.clipboard.writeText(profileUrl).then(() => flash('link'))
  const copyPost = () => void navigator.clipboard.writeText(postText).then(() => flash('post'))
  const shareLinkedIn = () =>
    window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(profileUrl ?? SITE_URL)}`, '_blank', 'noopener,noreferrer,width=600,height=600')
  const shareTwitter = () =>
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(postText)}`, '_blank', 'noopener,noreferrer,width=600,height=500')

  const btn =
    'press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-ink/25 px-3 text-xs font-semibold text-ink transition-colors hover:bg-ink hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

  return (
    <div
      className="paper relative overflow-hidden rounded-2xl"
      style={{
        // picote do bilhete nas laterais
        WebkitMaskImage: 'radial-gradient(circle 9px at 0 50%, transparent 98%, #000), radial-gradient(circle 9px at 100% 50%, transparent 98%, #000)',
        WebkitMaskComposite: 'source-in',
        maskImage: 'radial-gradient(circle 9px at 0 50%, transparent 98%, #000), radial-gradient(circle 9px at 100% 50%, transparent 98%, #000)',
        maskComposite: 'intersect',
      }}
    >
      <button onClick={onDismiss} className="absolute right-4 top-4 z-10 cursor-pointer rounded-md p-1.5 text-ink/50 transition-colors hover:text-ink" aria-label="Dismiss milestone">
        <X className="h-4 w-4" />
      </button>

      <div className="relative grid gap-6 px-7 py-6 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-10 sm:px-10">
        <div className="flex items-center gap-6">
          <div>
            <p className="label !text-ink/60">Milestone · Entry Nº {String(milestone).padStart(4, '0')}</p>
            <p className="font-display mt-2 flex items-baseline gap-2 leading-none text-ink">
              <span className="text-[88px] font-semibold tracking-tight">{milestone}</span>
              <span className="text-2xl italic">days</span>
            </p>
            <p className="mt-1 text-[15px] text-ink/75">{label}</p>
          </div>
          <Stamp size={104} className="hidden -rotate-12 opacity-90 sm:block" />
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:justify-end sm:pr-8">
          <button className={btn} onClick={shareLinkedIn}>
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> LinkedIn
          </button>
          <button className={btn} onClick={shareTwitter}>
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> X / Twitter
          </button>
          <button className={btn} onClick={copyPost}>
            {copied === 'post' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied === 'post' ? 'Copied' : 'Copy post'}
          </button>
          {profileUrl && (
            <button className={btn} onClick={copyLink}>
              {copied === 'link' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              {copied === 'link' ? 'Copied' : 'Copy link'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
