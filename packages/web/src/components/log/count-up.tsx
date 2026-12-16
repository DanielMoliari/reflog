'use client'

import { useEffect, useRef, useState } from 'react'

interface CountUpProps {
  value: number
  /** duração em ms */
  duration?: number
  /** formata o número (padrão: toLocaleString) */
  format?: (n: number) => string
  className?: string
}

/**
 * Contador que sobe até o valor ao entrar na tela. Respeita prefers-reduced-motion
 * (mostra o valor final direto). Usa rAF e desacelera no fim (ease-out).
 */
export function CountUp({ value, duration = 1100, format, className }: CountUpProps) {
  const ref = useRef<HTMLSpanElement | null>(null)
  const [shown, setShown] = useState(value)
  const started = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce || typeof IntersectionObserver === 'undefined') {
      setShown(value)
      return
    }
    let raf = 0
    const run = () => {
      const t0 = performance.now()
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / duration)
        const eased = 1 - Math.pow(1 - p, 4)
        setShown(Math.round(value * eased))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }
    // já animou uma vez e o valor mudou (dado chegou depois): anima de novo até o novo valor
    if (started.current) {
      run()
      return () => cancelAnimationFrame(raf)
    }
    setShown(0)
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !started.current) {
          started.current = true
          run()
          io.disconnect()
        }
      },
      { threshold: 0.4 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [value, duration])

  return (
    <span ref={ref} className={className}>
      {format ? format(shown) : shown.toLocaleString('en-US')}
    </span>
  )
}
