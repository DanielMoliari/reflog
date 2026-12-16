'use client'

import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from 'react'

interface RevealProps {
  children: ReactNode
  /** atraso em ms (escalonar entradas) */
  delay?: number
  as?: ElementType
  className?: string
  style?: CSSProperties
}

/**
 * Revela o conteúdo quando entra na viewport (uma vez). O CSS fica em globals.css
 * ([data-reveal]); com prefers-reduced-motion o conteúdo já nasce visível.
 * Só anima opacity e transform.
 */
export function Reveal({ children, delay = 0, as: Tag = 'div', className, style }: RevealProps) {
  const ref = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      el.setAttribute('data-reveal', 'in')
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            el.setAttribute('data-reveal', 'in')
            io.disconnect()
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <Tag
      ref={ref}
      data-reveal=""
      className={className}
      style={{ ['--reveal-delay' as string]: `${delay}ms`, ...style }}
    >
      {children}
    </Tag>
  )
}
