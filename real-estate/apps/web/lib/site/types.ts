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
  /** Ids for photoUrl(), cover first. */
  photos: string[]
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

export function homePlace(home: SiteHome) {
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
