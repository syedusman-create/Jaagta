/*
 * The Jaagta logo. "Jaagta" means awake: the two a's in the middle are open eyes.
 * Letters take the current text colour; the eyes use the brand gold.
 */

const RING = { r: 50, fill: 'none', stroke: 'currentColor', strokeWidth: 27 }
const LINE = { fill: 'none', stroke: 'currentColor', strokeWidth: 27 }

function LetterA({ x }: { x: number }) {
  return (
    <>
      <circle cx={x} {...RING} />
      <path d={`M${x + 50} -63.5V63.5`} {...LINE} />
    </>
  )
}

function Eye({ x }: { x: number }) {
  return (
    <>
      <circle cx={x} r={50} fill="var(--brand-gold-light)" />
      <LetterA x={x} />
      <circle cx={x + 9} cy={-7} r={20.5} fill="var(--brand-navy-deep)" />
    </>
  )
}

type LogoProps = {
  className?: string
}

/** Full name. Set the height with a class such as `h-8`. */
export function JaagtaLogo({ className }: LogoProps) {
  return (
    <svg
      viewBox="-60 -128 742 266"
      role="img"
      aria-label="Jaagta"
      className={className}
    >
      <path d="M0 -63.5V74q0 36-36 36h-10" {...LINE} />
      <circle cy={-96} r={18.5} fill="currentColor" />
      <Eye x={90} />
      <Eye x={226} />
      <circle cx={364} {...RING} />
      <path d="M414 -63.5V74q0 36-36 36h-44" {...LINE} />
      <path d="M478 -104V14q0 36 34 36h12M448 -50h72" {...LINE} />
      <LetterA x={604} />
    </svg>
  )
}

/** Only the two eyes, for small square places. */
export function JaagtaMark({ className }: LogoProps) {
  return (
    <svg
      viewBox="-140 -72 266 144"
      role="img"
      aria-label="Jaagta"
      className={className}
    >
      <Eye x={-73} />
      <Eye x={61} />
    </svg>
  )
}
