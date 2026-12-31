import type { Enums } from '@realestate-crm/database'

/** What agency_site() returns: the only details a visitor can get. */
export type SiteHome = {
  id: string
  project: string
  property_type: Enums<'crm_property_type'>
  locality: string | null
  city: string | null
  project_status: Enums<'crm_project_status'>
  possession_date: string | null
  rera_number: string | null
  listing_type: Enums<'crm_listing_type'>
  price: number | null
  rent: number | null
  deposit: number | null
  maintenance: number | null
  available_from: string | null
  furnishing: Enums<'crm_furnishing'> | null
  description: string | null
  bedrooms: number | null
  bathrooms: number | null
  floor: number | null
  facing: string | null
  parking: number | null
  carpet_area: number | null
  builtup_area: number | null
  super_builtup_area: number | null
  balcony_area: number | null
  featured: boolean
  listed_at: string
  project_id: string
  /** Ids for photoUrl(), cover first. */
  photos: string[]
  /** Floor plans, also for photoUrl(). */
  plans: string[]
}

export type SiteProject = {
  id: string
  slug: string
  name: string
  developer: string | null
  property_type: Enums<'crm_property_type'>
  status: Enums<'crm_project_status'>
  locality: string | null
  city: string | null
  latitude: number | null
  longitude: number | null
  towers: number | null
  floors: number | null
  units: number | null
  land_area: number | null
  possession_date: string | null
  rera_number: string | null
  description: string | null
  highlights: string | null
  amenities: string[]
  nearby: string[]
  /** Ids for photoUrl(), cover first. A concept is made with a computer and must be labelled so. */
  photos: { id: string; concept: boolean }[]
  /** The sizes sold in a project the agency chose to show. Empty for other projects. */
  configurations: SiteConfiguration[]
}

export type SiteConfiguration = {
  id: string
  name: string
  bedrooms: number | null
  bathrooms: number | null
  carpet_area: number | null
  super_builtup_area: number | null
  price: number | null
}

export type AgencySite = {
  name: string
  slug: string
  headline: string | null
  about: string | null
  areas: string | null
  phone: string | null
  whatsapp: string | null
  email: string | null
  rera_number: string | null
  agent_name: string | null
  agent_since: number | null
  languages: string | null
  office_address: string | null
  takes_owners: boolean
  portrait: string | null
  logo: string | null
  /** The picture at the top of the front page. A concept is made with a computer and must be labelled so. */
  cover: string | null
  cover_concept: boolean
  theme: 'navy' | 'green'
  instagram: string | null
  area_guides: { name: string; about: string }[]
  questions: { question: string; answer: string }[]
  projects: SiteProject[]
  homes: SiteHome[]
}

export function isRental(home: SiteHome) {
  return home.listing_type === 'rent' || home.listing_type === 'lease'
}

/** ₹88 lakh, ₹1.25 crore: how buyers here say it. */
export function formatPrice(value: number) {
  const short = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 })
  if (value >= 9_999_500) return `₹${short(value / 10_000_000)} crore`
  if (value >= 100_000) return `₹${short(value / 100_000)} lakh`
  return `₹${short(value)}`
}

export function homePrice(home: SiteHome) {
  if (isRental(home)) return home.rent ? `₹${home.rent.toLocaleString('en-IN')} a month` : 'Rent on request'
  return home.price ? formatPrice(home.price) : 'Price on request'
}

const TYPES: Record<SiteHome['property_type'], string> = {
  apartment: 'Apartment',
  villa: 'Villa',
  plot: 'Plot',
  independent_house: 'Independent house',
  row_house: 'Row house',
  commercial: 'Commercial space',
  office: 'Office',
  retail: 'Shop',
  other: 'Property',
}

export function homeTitle(home: SiteHome) {
  const type = TYPES[home.property_type]
  return home.bedrooms ? `${home.bedrooms} BHK ${type.toLowerCase()}` : type
}

export function homePlace(home: { locality: string | null; city: string | null }) {
  return [home.locality, home.city].filter(Boolean).join(', ')
}

export function homeFacts(home: SiteHome) {
  const [area, kind] = home.carpet_area
    ? [home.carpet_area, 'carpet']
    : home.builtup_area
      ? [home.builtup_area, 'built-up']
      : [home.super_builtup_area, 'super built-up']
  const day = (value: string) =>
    new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(value))

  return [
    area ? `${area.toLocaleString('en-IN')} sq ft ${kind}` : null,
    home.bathrooms ? `${home.bathrooms} bath${home.bathrooms === 1 ? '' : 's'}` : null,
    home.floor === null ? null : home.floor === 0 ? 'Ground floor' : `Floor ${home.floor}`,
    home.facing ? `${home.facing.charAt(0).toUpperCase()}${home.facing.slice(1)} facing` : null,
    home.parking ? `${home.parking} parking` : null,
    home.furnishing
      ? { unfurnished: 'Unfurnished', semi_furnished: 'Semi-furnished', fully_furnished: 'Fully furnished' }[home.furnishing]
      : null,
    home.deposit && isRental(home) ? `${formatPrice(home.deposit)} deposit` : null,
    home.maintenance ? `₹${home.maintenance.toLocaleString('en-IN')} maintenance` : null,
    home.available_from && new Date(home.available_from) > new Date() ? `From ${day(home.available_from)}` : null,
    !isRental(home) && home.possession_date && new Date(home.possession_date) > new Date()
      ? `Possession ${day(home.possession_date)}`
      : null,
  ].filter((fact): fact is string => Boolean(fact))
}

/** wa.me needs the country code; numbers here are usually typed without it. */
export function whatsappNumber(value: string) {
  const digits = value.replace(/\D/g, '').replace(/^0+/, '')
  return digits.length === 10 ? `91${digits}` : digits
}

/** "Meera Homes" becomes meera-homes, as agency_sites.slug needs it. */
export function siteAddress(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40)
    .replace(/^-+|-+$/g, '')
}

export const PROJECT_STATUS: Record<SiteProject['status'], string> = {
  upcoming: 'Coming soon',
  pre_launch: 'Before launch',
  launched: 'Launched',
  under_construction: 'Being built',
  ready_to_move: 'Ready to move in',
  completed: 'Completed',
  sold_out: 'Sold out',
  inactive: 'Not active',
}

/** What the price is for each square foot, on the smallest area we know. */
export function pricePerFoot(home: SiteHome) {
  const [area, kind] = home.carpet_area ? [home.carpet_area, 'carpet'] : home.builtup_area ? [home.builtup_area, 'built-up'] : [home.super_builtup_area, 'super built-up']
  if (!home.price || !area || isRental(home)) return null
  return `₹${Math.round(home.price / area).toLocaleString('en-IN')} a sq ft, on ${kind} area`
}

export function floorName(floor: number) {
  return floor === 0 ? 'Ground floor' : floor < 0 ? `Basement ${-floor}` : `Floor ${floor}`
}

/** "Metro: 1.2 km" becomes a place and its distance in km, when it says one. */
export function nearbyPlace(line: string) {
  const [, name, amount, unit] = line.match(/^(.+?)\s*[:,-]\s*([\d.]+)\s*(km|m)\.?$/i) ?? []
  if (!name || !amount) return { name: line, distance: null, km: null }
  const km = Number(amount) / (unit!.toLowerCase() === 'm' ? 1000 : 1)
  return Number.isFinite(km) ? { name, distance: `${amount} ${unit!.toLowerCase()}`, km } : { name: line, distance: null, km: null }
}

const cheapest = (project: SiteProject) => Math.min(...project.configurations.map((one) => one.price ?? Infinity))
/** "From ₹2.1 crore", when the agent entered a price */
export function priceFrom(project: SiteProject) {
  const price = cheapest(project)
  return Number.isFinite(price) ? `From ${formatPrice(price)}` : null
}

/** "1,900 sq ft, 1,431 carpet" */
export function sizeOf(one: SiteConfiguration) {
  const feet = (value: number) => value.toLocaleString('en-IN')
  if (one.super_builtup_area) return `${feet(one.super_builtup_area)} sq ft${one.carpet_area ? `, ${feet(one.carpet_area)} carpet` : ''}`
  return one.carpet_area ? `${feet(one.carpet_area)} sq ft carpet` : 'Size on request'
}

/** The nearest metro station the agent wrote down */
export function metroOf(project: SiteProject) {
  return project.nearby.map(nearbyPlace).filter((one) => one.km !== null && /\bmetro\b/i.test(one.name)).sort((a, b) => a.km! - b.km!)[0] ?? null
}

export function handoverOf(project: SiteProject) {
  if (!project.possession_date || new Date(project.possession_date) <= new Date()) return null
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(project.possession_date))
}

/** A project shown for its own sake, not only because a home in it is listed */
export const isNewProject = (project: SiteProject) => project.configurations.length > 0

export function mapLink(project: SiteProject) {
  const query = project.latitude !== null && project.longitude !== null ? `${project.latitude},${project.longitude}` : [project.name, project.locality, project.city].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

export const BUDGETS = {
  buy: [5_000_000, 7_500_000, 10_000_000, 15_000_000, 20_000_000, 30_000_000, 50_000_000, 100_000_000],
  rent: [15_000, 25_000, 40_000, 60_000, 100_000, 200_000],
}

export type HomeSearch = { deal: '' | 'buy' | 'rent'; area: string; bhk: string; budget: string; sort: string; ids: string[] }

export function readSearch(params: Record<string, string | string[] | undefined>): HomeSearch {
  const one = (name: string) => { const value = params[name]; return (Array.isArray(value) ? value[0] : value)?.slice(0, 2000).trim() ?? '' }
  const deal = one('deal')
  return {
    deal: deal === 'buy' || deal === 'rent' ? deal : '',
    area: one('area'),
    bhk: /^\d{1,2}$/.test(one('bhk')) ? one('bhk') : '',
    budget: /^\d{4,10}$/.test(one('budget')) ? one('budget') : '',
    sort: one('sort'),
    ids: one('ids').split(',').filter((id) => /^[0-9a-f-]{36}$/.test(id)).slice(0, 30),
  }
}

export function findHomes(homes: SiteHome[], search: HomeSearch) {
  const cost = (home: SiteHome) => (isRental(home) ? home.rent : home.price)
  const found = homes.filter((home) =>
    (!search.ids.length || search.ids.includes(home.id)) &&
    (!search.deal || (search.deal === 'rent') === isRental(home)) &&
    (!search.area || home.locality?.toLowerCase() === search.area.toLowerCase()) &&
    (!search.bhk || (search.bhk === '4' ? (home.bedrooms ?? 0) >= 4 : Math.floor(home.bedrooms ?? 0) === Number(search.bhk))) &&
    // A budget means nothing across sales and rents, so it needs one of them. Prices on request stay in.
    (!search.budget || !search.deal || cost(home) === null || cost(home)! <= Number(search.budget)))
  if (search.sort === 'low') return found.toSorted((a, b) => (cost(a) ?? Infinity) - (cost(b) ?? Infinity))
  if (search.sort === 'high') return found.toSorted((a, b) => (cost(b) ?? -1) - (cost(a) ?? -1))
  if (search.sort === 'new') return found.toSorted((a, b) => b.listed_at.localeCompare(a.listed_at))
  return found
}

export type ProjectSearch = { area: string; bhk: string; budget: string }

/** Projects with a size that fits both the bedrooms and the budget. Prices on request stay in. */
export function findProjects(projects: SiteProject[], search: ProjectSearch) {
  return projects.filter((project) =>
    (!search.area || project.locality?.toLowerCase() === search.area.toLowerCase()) &&
    project.configurations.some((one) =>
      (!search.bhk || (search.bhk === '4' ? (one.bedrooms ?? 0) >= 4 : Math.floor(one.bedrooms ?? 0) === Number(search.bhk))) &&
      (!search.budget || one.price === null || one.price <= Number(search.budget))))
}

/** The areas the shown projects are in, each once */
export const projectAreas = (projects: SiteProject[]) => [...new Set(projects.map((one) => one.locality).filter((one): one is string => Boolean(one)))]

/** "2 and 3 BHK" */
export function bedroomsOf(project: SiteProject) {
  const rooms = [...new Set(project.configurations.map((one) => one.bedrooms).filter((one): one is number => Boolean(one)))].sort((a, b) => a - b)
  return rooms.length ? `${rooms.length > 1 ? `${rooms.slice(0, -1).join(', ')} and ${rooms.at(-1)}` : rooms[0]} BHK` : null
}

/** "1,315 to 1,923 sq ft", only when every size is measured the same way */
export function sizesOf(project: SiteProject) {
  for (const [kind, label] of [['super_builtup_area', ''], ['carpet_area', ' carpet']] as const) {
    const sizes = project.configurations.map((one) => one[kind])
    if (!sizes.length || sizes.some((one) => !one)) continue
    const [low, high] = [Math.min(...(sizes as number[])), Math.max(...(sizes as number[]))]
    return `${low.toLocaleString('en-IN')}${high > low ? ` to ${high.toLocaleString('en-IN')}` : ''} sq ft${label}`
  }
  return null
}

export type SiteArea = { name: string; about: string; homes: number }

/** The page of an area inside an agency's website. Null when the name has no letters an address can use. */
export const areaPage = (name: string) => (siteAddress(name) ? `/areas/${siteAddress(name)}` : null)

/** An area without homes needs a real description, or its page would be nearly empty. */
export const worthFinding = (area: SiteArea) => area.homes > 0 || area.about.trim().length >= 200

/** Areas with a home on the website first, then those the agent only writes about. */
export function siteAreas(site: { area_guides: AgencySite['area_guides']; homes: { locality: string | null }[] }) {
  const areas = new Map<string, SiteArea>()
  for (const guide of site.area_guides) areas.set(guide.name.toLowerCase(), { ...guide, homes: 0 })
  for (const { locality } of site.homes) {
    if (!locality) continue
    const area = areas.get(locality.toLowerCase()) ?? { name: locality, about: '', homes: 0 }
    area.homes += 1
    areas.set(locality.toLowerCase(), area)
  }
  return [...areas.values()].sort((a, b) => b.homes - a.homes)
}

/** Where a price slider starts: the lowest price on the website, or one crore */
export function usualPrice(site: Pick<AgencySite, 'homes' | 'projects'>) {
  const prices = [...site.projects.flatMap((one) => one.configurations.map((size) => size.price)), ...site.homes.filter((one) => !isRental(one)).map((one) => one.price)].filter((one): one is number => Boolean(one))
  return prices.length ? Math.min(100_000_000, Math.max(2_000_000, Math.min(...prices))) : 10_000_000
}
