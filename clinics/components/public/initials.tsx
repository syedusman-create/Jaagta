import { cn } from '@/lib/utils'

/** Stands in for a photo until there is one */
export function Initials({ name, className }: { name: string; className?: string }) {
  const words = name.replace(/^(dr|mr|mrs|ms)\.?\s+/i, '').split(/\s+/)
  return (
    <span aria-hidden="true" className={cn('grid place-items-center bg-[linear-gradient(160deg,#0b1f33,#33325a_55%,#8a5a7a)] text-5xl font-semibold tracking-tight text-white', className)}>
      {[words[0], words.length > 1 ? words.at(-1) : ''].map((word) => word?.[0]?.toUpperCase()).join('')}
    </span>
  )
}
