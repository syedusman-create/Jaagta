import Link from 'next/link'

import { metroOf, priceFrom, type SiteProject } from '@/lib/site/types'
import { cn } from '@/lib/utils'

const FLOOR = 10
const LIFT = 14

/** Looks random, but is the same on the server and in the browser */
const lit = (seed: number) => (Math.imul(seed ^ (seed >>> 5), 0x9e3779b1) >>> 24) % 100 < 34

function Tower({ x, y, width, floors, seed, back }: { x: number; y: number; width: number; floors: number; seed: number; back?: boolean }) {
  const columns = Math.round(width / 11)
  const step = (width - 8) / columns
  const windows = Array.from({ length: floors * columns }, (_, index) => index)
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={width * 0.3} y={-7} width={width * 0.4} height={8} fill={back ? '#123a35' : '#17473c'} />
      <rect width={width} height={floors * FLOOR} fill={back ? '#123a35' : '#17473c'} />
      <rect width={width * 0.24} height={floors * FLOOR} fill="#ffffff" opacity={0.05} />
      {/* One path for all windows of a kind keeps the page small */}
      {[false, true].map((on) => (
        <path key={String(on)} fill={on ? '#ffd58a' : '#0a2620'} opacity={on ? (back ? 0.6 : 0.95) : 0.65}
          d={windows.filter((one) => lit(one * 7 + seed * 131 + 11) === on).map((one) => `M${(4 + (one % columns) * step + 1).toFixed(1)} ${Math.floor(one / columns) * FLOOR + 3}h${(step - 2.5).toFixed(1)}v5h-${(step - 2.5).toFixed(1)}z`).join('')} />
      ))}
    </g>
  )
}

/** How a project is drawn: its real number of towers (up to 9) and floors. Null without floors. */
function plan(project: SiteProject) {
  if (!project.floors || project.floors < 2) return null
  const floors = Math.min(project.floors, 60)
  const towers = Math.min(Math.max(project.towers ?? 1, 1), 9)
  const front = Math.ceil(towers / 2)
  const wide = towers === 1 ? 78 : 46
  const gap = 12
  return { floors, towers, front, wide, gap, width: front * wide + (front - 1) * gap, height: floors * FLOOR + LIFT + 8 }
}

export function ProjectDrawing({ project, seed = 1, className }: { project: SiteProject; seed?: number; className?: string }) {
  const size = plan(project)
  if (!size) return null
  const { floors, towers, front, wide, gap, width, height } = size
  const top = height - floors * FLOOR
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden="true" preserveAspectRatio="xMidYMax meet">
      {Array.from({ length: towers - front }, (_, index) => <Tower key={`back${index}`} back x={wide / 2 + gap / 2 + index * (wide + gap)} y={top - LIFT + 6} width={wide} floors={floors} seed={seed * 10 + index} />)}
      {Array.from({ length: front }, (_, index) => <Tower key={index} x={index * (wide + gap)} y={top} width={wide} floors={floors} seed={seed * 10 + 5 + index} />)}
    </svg>
  )
}

export const canDraw = (projects: SiteProject[]) => projects.length > 0 && projects.length <= 5 && projects.every((one) => plan(one))

/** The agent's new projects as a street at dusk. Each building is the way to its page. */
export function Skyline({ base, projects }: { base: string; projects: SiteProject[] }) {
  const sizes = projects.map((one) => plan(one)!)
  const total = sizes.reduce((sum, one) => sum + one.width, 0) + 48 * (projects.length - 1)
  const tallest = Math.max(...sizes.map((one) => one.height))
  const metro = projects.some((one) => (metroOf(one)?.km ?? 9) <= 1)
  return (
    <div className="relative">
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-3/4 bg-[radial-gradient(60%_90%_at_50%_100%,#e9a45c_0%,#a8683d_30%,transparent_75%)] opacity-70" />
      <ul className="relative mx-auto flex max-w-6xl items-end justify-between px-5 sm:px-8 lg:justify-around">
        {projects.map((project, index) => (
          <li key={project.id} style={{ width: `${(sizes[index]!.width / total) * 100}%` }} className="max-w-[17rem]">
            <Link href={`${base}/projects/${project.slug}`} className="group flex flex-col items-center">
              <span className="-mx-6 mb-3 text-center leading-tight sm:mx-0">
                <span className="block text-[0.8rem] font-bold text-white group-hover:underline sm:text-lg">{project.name}</span>
                <span className="mt-0.5 block text-xs text-white/85 sm:text-sm">{priceFrom(project) ?? 'Ask for prices'}</span>
              </span>
              <span className="block w-full transition-transform duration-500 group-hover:-translate-y-1 motion-reduce:transition-none">
                <span className="mx-auto block" style={{ aspectRatio: `${sizes[index]!.width} / ${sizes[index]!.height}`, maxHeight: `calc(24rem * ${sizes[index]!.height / tallest})` }}><ProjectDrawing project={project} seed={index + 1} className="size-full" /></span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {metro ? (
        <div aria-hidden="true" className="pointer-events-none relative z-10 -mt-9 h-9 overflow-hidden">
          <div className="absolute inset-x-0 top-3 h-1.5 bg-[#c9c3ae]" />
          <div className="absolute inset-x-0 top-4.5 bottom-0 bg-[repeating-linear-gradient(90deg,transparent_0_84px,#a9a591_84px_92px)]" />
          <div className="metro-train absolute top-0 left-0 flex h-3 gap-0.5">{[0, 1, 2, 3].map((car) => <span key={car} className={cn('h-3 w-14 bg-[#f4efe0] bg-[repeating-linear-gradient(90deg,transparent_0_5px,#29423b_5px_12px)] bg-[length:12px_5px] bg-[position:0_2px] bg-repeat-x border-b-2 border-[#f2b705]', car === 0 && 'rounded-l', car === 3 && 'rounded-r')} />)}</div>
        </div>
      ) : null}
      <div aria-hidden="true" className="relative z-10 h-2 bg-brand-navy-deep" />
    </div>
  )
}
