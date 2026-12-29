import type { ImportRow, ImportType } from './types'

/**
 * Turns a spreadsheet as agents keep it into the values the database takes:
 * "Mobile No" is the phone, "85 L" is 8500000, "2 BHK" is 2.
 */

export type ImportField = { key: string; label: string; also: string[] }

const f = (key: string, label: string, ...also: string[]): ImportField => ({ key, label, also })

export const IMPORT_FIELDS: Record<ImportType, ImportField[]> = {
  leads: [
    f('display_name', 'Full name', 'name', 'client', 'client name', 'customer', 'customer name', 'buyer', 'buyer name', 'lead name', 'contact name'),
    f('first_name', 'First name'),
    f('last_name', 'Last name', 'surname'),
    f('phone', 'Phone', 'mobile', 'phone number', 'mobile number', 'mobile no', 'phone no', 'contact', 'contact number', 'contact no', 'whatsapp', 'whatsapp number', 'number'),
    f('email', 'Email', 'email id', 'email address', 'mail'),
    f('budget_min', 'Budget from', 'min budget', 'minimum budget', 'budget min'),
    f('budget_max', 'Budget', 'budget', 'budget up to', 'max budget', 'maximum budget', 'budget max'),
    f('bedrooms', 'Bedrooms (BHK)', 'bhk', 'configuration', 'type', 'requirement', 'beds'),
    f('preferred_location', 'Preferred area', 'area', 'location', 'locality', 'preferred area', 'place'),
    f('source_name', 'Where they came from', 'source', 'lead source', 'portal', 'campaign', 'platform'),
    f('temperature', 'Hot, warm or cold', 'lead temperature', 'interest', 'lead status'),
    f('priority', 'Priority'),
    f('lead_score', 'Score out of 100', 'score'),
    f('notes', 'Notes', 'note', 'remarks', 'remark', 'comments', 'comment', 'message', 'details'),
    f('occupation', 'Occupation', 'profession', 'job'),
    f('company_name', 'Company', 'company name'),
    f('preferred_language', 'Language', 'preferred language'),
  ],
  properties: [
    f('project_name', 'Project or building', 'project', 'building', 'building name', 'society', 'apartment name', 'property', 'property name'),
    f('unit_number', 'Unit number', 'unit', 'unit no', 'flat', 'flat no', 'flat number', 'door no', 'house no'),
    f('bedrooms', 'Bedrooms (BHK)', 'bhk', 'beds', 'type of flat'),
    f('bathrooms', 'Bathrooms', 'baths', 'toilets'),
    f('asking_price', 'Price', 'price', 'cost', 'rate', 'amount', 'sale price', 'expected price'),
    f('super_builtup_area_sqft', 'Super built-up area (sq ft)', 'area', 'size', 'sqft', 'sq ft', 'area sqft', 'area sq ft', 'saleable area', 'super builtup area', 'super built up area', 'sba'),
    f('builtup_area_sqft', 'Built-up area (sq ft)', 'builtup area', 'built up area'),
    f('carpet_area_sqft', 'Carpet area (sq ft)', 'carpet area', 'carpet'),
    f('floor_number', 'Floor', 'floor no'),
    f('facing', 'Facing', 'direction'),
    f('parking_count', 'Car parks', 'parking', 'car parking', 'car park'),
    f('unit_status', 'Available, reserved or sold', 'status', 'availability'),
    f('property_type', 'Kind of property', 'property type', 'category', 'type'),
    f('property_category', 'New, resale or rental', 'sale type', 'listing type', 'property category', 'for'),
    f('developer_name', 'Builder', 'developer', 'builder name'),
    f('address_line_1', 'Address', 'location', 'locality', 'address line 1'),
    f('city', 'City'),
    f('state', 'State'),
    f('postal_code', 'PIN code', 'pincode', 'pin', 'zip'),
    f('project_status', 'Project status', 'construction status'),
    f('possession_date', 'Possession date', 'possession', 'handover'),
    f('rera_number', 'RERA number', 'rera', 'rera no', 'rera id'),
    f('configuration_name', 'Configuration name', 'configuration', 'unit type'),
    f('description', 'Description', 'remarks', 'notes', 'details'),
  ],
}

const plain = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** Finds the column for each field. A column is used once, and the closest name wins. */
export function matchColumns(type: ImportType, headers: string[]): Record<string, string> {
  const left = new Map(headers.map((header) => [plain(header), header]))
  const mapping: Record<string, string> = {}
  const take = (field: ImportField, names: string[]) => {
    const name = names.find((item) => left.has(item))
    if (mapping[field.key] || !name) return
    mapping[field.key] = left.get(name) as string
    left.delete(name)
  }
  for (const field of IMPORT_FIELDS[type]) take(field, [plain(field.key), plain(field.label)])
  // The first other names of each field before the vaguer ones that follow
  for (let i = 0; i < 20; i += 1) for (const field of IMPORT_FIELDS[type]) if (field.also[i]) take(field, [field.also[i] as string])
  return mapping
}

const MONEY = new Set(['asking_price', 'budget_min', 'budget_max'])
const NUMBERS = new Set([
  'bedrooms', 'bathrooms', 'super_builtup_area_sqft', 'builtup_area_sqft', 'carpet_area_sqft', 'floor_number', 'parking_count', 'lead_score',
])

const WORDS: Record<string, Record<string, string>> = {
  temperature: { cold: 'cold', warm: 'warm', hot: 'hot', interested: 'warm', new: 'cold' },
  priority: { low: 'low', medium: 'normal', normal: 'normal', high: 'high', urgent: 'urgent' },
  unit_status: {
    available: 'available', vacant: 'available', unsold: 'available', open: 'available', reserved: 'reserved', booked: 'reserved', hold: 'reserved', 'on hold': 'reserved',
    blocked: 'reserved', sold: 'sold', leased: 'leased', rented: 'leased', let: 'leased', 'under maintenance': 'under_maintenance', 'off market': 'off_market',
  },
  property_type: {
    apartment: 'apartment', flat: 'apartment', villa: 'villa', plot: 'plot', land: 'plot', site: 'plot', house: 'independent_house', 'independent house': 'independent_house',
    'row house': 'row_house', commercial: 'commercial', office: 'office', shop: 'retail', retail: 'retail', other: 'other',
  },
  property_category: {
    'primary sale': 'primary_sale', new: 'primary_sale', primary: 'primary_sale', sale: 'primary_sale', resale: 'resale', secondary: 'resale', rental: 'rental', rent: 'rental', lease: 'rental',
  },
  project_status: {
    upcoming: 'upcoming', 'pre launch': 'pre_launch', launched: 'launched', 'under construction': 'under_construction', ongoing: 'under_construction',
    'ready to move': 'ready_to_move', ready: 'ready_to_move', completed: 'completed', 'sold out': 'sold_out', inactive: 'inactive',
  },
}

const NONE = /^(-+|n\/?a|nil|none|null|tbd)$/i

/** "₹1.2 Cr", "85 lakhs", "90,00,000" or "75k" in rupees; null when it is not an amount. */
export function rupees(value: string): number | null {
  const match = value.replace(/[₹,\s]|rs\.?|inr|\/-/gi, '').match(/^(\d+(?:\.\d+)?)(crores?|cr|lakhs?|lacs?|l|k)?\.?$/i)
  if (!match) return null
  const unit = match[2]?.toLowerCase() ?? ''
  const times = unit.startsWith('c') ? 10_000_000 : unit.startsWith('l') ? 100_000 : unit === 'k' ? 1000 : 1
  return Math.round(Number(match[1]) * times)
}

/** "80-95 L" as two amounts. A unit on the second one counts for both. */
function rupeeRange(value: string): [number, number] | null {
  const parts = value.split(/\s*(?:-|–|to)\s*/i)
  if (parts.length !== 2) return null
  const unit = (parts[1] as string).match(/[a-z]+\.?$/i)?.[0] ?? ''
  const low = rupees(/[a-z]$/i.test(parts[0] as string) ? (parts[0] as string) : `${parts[0]}${unit}`)
  const high = rupees(parts[1] as string)
  return low !== null && high !== null && low <= high ? [low, high] : null
}

function isoDate(value: string) {
  const match = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  return match ? `${match[3]}-${match[2]?.padStart(2, '0')}-${match[1]?.padStart(2, '0')}` : value
}

/** Values that can't be understood stay as they are, and the check that follows reports them. */
export function prepareRow(type: ImportType, row: ImportRow, mapping: Record<string, string>): ImportRow {
  const values: Record<string, string> = {}
  for (const { key } of IMPORT_FIELDS[type]) {
    const raw = (row.values[mapping[key] ?? ''] ?? '').trim()
    if (!raw || NONE.test(raw)) continue
    if (MONEY.has(key)) {
      const range = key === 'budget_max' ? rupeeRange(raw) : null
      if (range) {
        values.budget_min ??= String(range[0])
        values.budget_max = String(range[1])
      } else values[key] = String(rupees(raw) ?? raw)
    } else if (NUMBERS.has(key)) {
      if (key === 'floor_number' && /^g(round)?( floor)?$/i.test(raw)) values[key] = '0'
      else values[key] = raw.replaceAll(',', '').match(/^\d+(\.\d+)?/)?.[0] ?? raw
    } else if (WORDS[key]) values[key] = WORDS[key][plain(raw)] ?? raw
    else if (key === 'possession_date') values[key] = isoDate(raw)
    else values[key] = raw
  }
  if (type === 'properties') {
    values.property_type ??= 'apartment'
    // A flat in someone's list with a price is for sale, unless the sheet says otherwise
    values.property_category ??= 'primary_sale'
  }
  return { rowNumber: row.rowNumber, values }
}
