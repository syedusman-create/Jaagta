import { shortDay } from '@/lib/time'

/** Pain at each visit, 0 to 10, oldest first. The words beside it say the same. */
export function PainChart({ points }: { points: { at: string; score: number }[] }) {
  if (points.length < 2) return null
  const x = (index: number) => 28 + (index * 284) / (points.length - 1)
  const y = (score: number) => 100 - score * 9
  const first = points[0]!
  const last = points.at(-1)!
  return (
    <figure>
      <svg viewBox="0 0 328 124" className="w-full max-w-lg" role="img" aria-label={`Pain went from ${first.score} of 10 on ${shortDay(first.at)} to ${last.score} of 10 on ${shortDay(last.at)}`}>
        {[0, 5, 10].map((score) => <g key={score}><line x1="28" x2="318" y1={y(score)} y2={y(score)} stroke="currentColor" strokeOpacity="0.14" /><text x="18" y={y(score) + 3.5} textAnchor="end" fontSize="10" fill="currentColor" opacity="0.65">{score}</text></g>)}
        <polyline points={points.map((one, index) => `${x(index)},${y(one.score)}`).join(' ')} fill="none" stroke="var(--brand-gold-dark)" strokeWidth="2" strokeLinejoin="round" />
        {points.map((one, index) => <circle key={one.at} cx={x(index)} cy={y(one.score)} r="4" fill="var(--brand-navy)" stroke="var(--card)" strokeWidth="1.5"><title>{`${shortDay(one.at)}: ${one.score} of 10`}</title></circle>)}
        <text x="28" y="120" fontSize="10" fill="currentColor" opacity="0.65">{shortDay(first.at)}</text>
        <text x="318" y="120" textAnchor="end" fontSize="10" fill="currentColor" opacity="0.65">{shortDay(last.at)}</text>
      </svg>
      <figcaption className="mt-1 text-sm">Pain went from {first.score} to {last.score} of 10.</figcaption>
    </figure>
  )
}
