import type { PracticePage } from '@/lib/public'
import { hoursOf, yearsOf } from '@/lib/site'
import { PLACE } from '@/lib/types'

type Person = PracticePage['professionals'][number]

/** Facts a patient can check, never claims */
export function Credentials({ person }: { person: Person }) {
  const years = yearsOf(person)
  const facts = [
    ['Qualifications', person.qualifications],
    ['Registration number', person.registration],
    ['Practising since', person.practising_since ? `${person.practising_since}${years > 1 ? `, ${years} years` : ''}` : ''],
    ['Speaks', person.languages],
    ...(['clinic', 'home'] as const).map((place) => [PLACE[place], hoursOf(person.hours, place).map((line) => `${line.days}, ${line.text}`).join('\n')]),
  ].filter(([, value]) => value)
  return (
    <dl className="grid gap-x-10 gap-y-4 text-sm leading-6 sm:grid-cols-2">
      {facts.map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="font-semibold break-words whitespace-pre-line">{value}</dd></div>)}
    </dl>
  )
}

export function Experience({ lines }: { lines: string[] }) {
  if (!lines.length) return null
  return (
    <ol className="space-y-4 border-l border-brand-gold">
      {lines.map((line) => {
        const [first, ...rest] = line.split(/:\s*/)
        return (
          <li key={line} className="relative pl-6 leading-7 before:absolute before:top-2.5 before:-left-[5px] before:size-[9px] before:rounded-full before:bg-brand-gold">
            {rest.length ? <><span className="block text-sm text-muted-foreground">{first}</span><span className="font-medium">{rest.join(': ')}</span></> : <span className="font-medium">{line}</span>}
          </li>
        )
      })}
    </ol>
  )
}
