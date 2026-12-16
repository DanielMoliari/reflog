import Link from 'next/link'

/** Marca: grade 3x3 de pontos de meio-tom, o heatmap reduzido a um carimbo. */
export function LogMark({ size = 28 }: { size?: number }) {
  // raio de cada ponto (linha a linha): a diagonal acesa lembra uma sequência
  const R = [
    [0.9, 1.4, 2.4],
    [0.9, 2.1, 3.0],
    [1.4, 2.8, 3.4],
  ]
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {R.map((row, y) =>
        row.map((r, x) => (
          <circle
            key={`${x}-${y}`}
            cx={4 + x * 8}
            cy={4 + y * 8}
            r={r}
            fill={r > 2.5 ? '#ff5a26' : '#efe8d6'}
            opacity={r > 2.5 ? 1 : 0.35 + r / 6}
          />
        )),
      )}
    </svg>
  )
}

interface BrandLogoProps {
  href?: string | null
  size?: 'sm' | 'md'
}

export function BrandLogo({ href = '/', size = 'md' }: BrandLogoProps) {
  const inner = (
    <span className="inline-flex items-center gap-2.5">
      <LogMark size={size === 'sm' ? 22 : 28} />
      <span
        className="font-display leading-none text-slate-100"
        style={{ fontSize: size === 'sm' ? 19 : 23, fontWeight: 600 }}
      >
        reflog
      </span>
    </span>
  )
  return href ? (
    <Link href={href} aria-label="reflog">
      {inner}
    </Link>
  ) : (
    inner
  )
}
