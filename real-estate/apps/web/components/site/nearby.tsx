import { mapLink, nearbyPlace, type SiteProject } from '@/lib/site/types'

/** Places near a project, nearest first, each with a line as long as the way there. */
export function Nearby({ project }: { project: SiteProject }) {
  const places = project.nearby.map(nearbyPlace).sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity))
  const farthest = Math.max(...places.map((one) => one.km ?? 0))
  return (
    <div>
      {places.length ? (
        <ul className="space-y-4">
          {places.map((one) => (
            <li key={one.name}>
              <p className="flex justify-between gap-6"><span className="font-semibold">{one.name}</span>{one.distance ? <span className="shrink-0 text-brand-navy/75 tabular-nums">{one.distance}</span> : null}</p>
              {one.km !== null ? <span aria-hidden="true" className="mt-1.5 flex items-center"><span className="size-2.5 rounded-full bg-brand-navy" /><span className="h-0.5 bg-brand-gold" style={{ width: `${Math.max(4, (one.km / farthest) * 92)}%` }} /><span className="size-2 rounded-full border-2 border-brand-gold-dark bg-white" /></span> : null}
            </li>
          ))}
        </ul>
      ) : null}
      <a href={mapLink(project)} target="_blank" rel="noreferrer" className="mt-6 inline-flex h-11 items-center rounded-lg border border-brand-navy/25 bg-white px-5 font-semibold hover:border-brand-navy/60">Open {project.name} in Google Maps</a>
    </div>
  )
}
