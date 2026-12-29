import type {
  ImportRow,
  ImportType,
  ImportValidationIssue,
  ImportValidationResult,
} from './types'

/**
 * These values match the database's enums.
 *
 * Keep these values aligned with the database.
 */
const PROPERTY_CATEGORIES = [
  'primary_sale',
  'resale',
  'rental',
] as const

const PROPERTY_TYPES = [
  'apartment',
  'villa',
  'plot',
  'independent_house',
  'row_house',
  'commercial',
  'office',
  'retail',
  'other',
] as const

const PROJECT_STATUSES = [
  'upcoming',
  'pre_launch',
  'launched',
  'under_construction',
  'ready_to_move',
  'completed',
  'sold_out',
  'inactive',
] as const

const UNIT_STATUSES = [
  'available',
  'reserved',
  'sold',
  'leased',
  'under_maintenance',
  'off_market',
] as const

function value(row: ImportRow, field: string): string {
  return row.values[field] ?? ''
}

function validEmail(
  email: string,
): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function validNumber(
  valueToCheck: string,
): boolean {
  const number = Number(valueToCheck)

  return (
    valueToCheck !== '' &&
    Number.isFinite(number)
  )
}

function validDate(
  valueToCheck: string,
): boolean {
  if (!valueToCheck) {
    return true
  }

  /**
   * Import dates are expected in ISO format:
   * YYYY-MM-DD
   */
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(
      valueToCheck,
    )
  ) {
    return false
  }

  const date = new Date(
    `${valueToCheck}T00:00:00Z`,
  )

  if (Number.isNaN(date.getTime())) {
    return false
  }

  return (
    date.toISOString().slice(0, 10) ===
    valueToCheck
  )
}

function oneOf(
  valueToCheck: string,
  values: readonly string[],
): boolean {
  return values.includes(valueToCheck)
}

function addEnumIssue(
  issues: ImportValidationIssue[],
  row: ImportRow,
  field: string,
  valueToCheck: string,
  allowedValues: readonly string[],
  label: string,
): void {
  if (!valueToCheck) {
    return
  }

  if (
    !oneOf(
      valueToCheck,
      allowedValues,
    )
  ) {
    issues.push({
      rowNumber: row.rowNumber,
      field,
      severity: 'error',
      message: `${label} "${valueToCheck}" is not one of: ${allowedValues.join(', ').replaceAll('_', ' ')}.`,
    })
  }
}

function validateLeadRow(
  row: ImportRow,
): ImportValidationIssue[] {
  const issues: ImportValidationIssue[] = []

  const displayName = value(
    row,
    'display_name',
  )

  const firstName = value(
    row,
    'first_name',
  )

  const lastName = value(
    row,
    'last_name',
  )

  const phone = value(
    row,
    'phone',
  )

  const email = value(
    row,
    'email',
  )

  if (
    !displayName &&
    !firstName &&
    !lastName
  ) {
    issues.push({
      rowNumber: row.rowNumber,
      field: 'display_name',
      severity: 'error',
      message:
        'There is no name.',
    })
  }

  if (!phone && !email) {
    issues.push({
      rowNumber: row.rowNumber,
      field: 'phone',
      severity: 'error',
      message:
        'There is no phone number or email.',
    })
  }

  if (
    email &&
    !validEmail(email)
  ) {
    issues.push({
      rowNumber: row.rowNumber,
      field: 'email',
      severity: 'error',
      message: 'Invalid email address.',
    })
  }

  const score = value(
    row,
    'lead_score',
  )

  if (
    score &&
    (
      !validNumber(score) ||
      Number(score) < 0 ||
      Number(score) > 100
    )
  ) {
    issues.push({
      rowNumber: row.rowNumber,
      field: 'lead_score',
      severity: 'error',
      message:
        'The score is not a number between 0 and 100.',
    })
  }

  for (const field of ['budget_min', 'budget_max', 'bedrooms']) {
    const amount = value(row, field)
    if (amount && !validNumber(amount)) {
      issues.push({ rowNumber: row.rowNumber, field, severity: 'error', message: `"${amount}" is not a number.` })
    }
  }
  addEnumIssue(issues, row, 'temperature', value(row, 'temperature'), ['hot', 'warm', 'cold'], 'Temperature')
  addEnumIssue(issues, row, 'priority', value(row, 'priority'), ['low', 'normal', 'high', 'urgent'], 'Priority')

  return issues
}

function validatePropertyRow(
  row: ImportRow,
): ImportValidationIssue[] {
  const issues: ImportValidationIssue[] = []

  const projectName = value(
    row,
    'project_name',
  )

  if (!projectName) {
    issues.push({
      rowNumber: row.rowNumber,
      field: 'project_name',
      severity: 'error',
      message: 'Project name is required.',
    })
  }

  const propertyType = value(
    row,
    'property_type',
  )

  if (!propertyType) {
    issues.push({
      rowNumber: row.rowNumber,
      field: 'property_type',
      severity: 'error',
      message: 'Property type is required.',
    })
  } else {
    addEnumIssue(
      issues,
      row,
      'property_type',
      propertyType,
      PROPERTY_TYPES,
      'Property type',
    )
  }

  const propertyCategory = value(
    row,
    'property_category',
  )

  if (propertyCategory) {
    addEnumIssue(
      issues,
      row,
      'property_category',
      propertyCategory,
      PROPERTY_CATEGORIES,
      'Property category',
    )
  }

  const projectStatus = value(
    row,
    'project_status',
  )

  if (projectStatus) {
    addEnumIssue(
      issues,
      row,
      'project_status',
      projectStatus,
      PROJECT_STATUSES,
      'Project status',
    )
  }

  const unitStatus = value(
    row,
    'unit_status',
  )

  if (unitStatus) {
    addEnumIssue(
      issues,
      row,
      'unit_status',
      unitStatus,
      UNIT_STATUSES,
      'Unit status',
    )
  }

  const configurationName = value(
    row,
    'configuration_name',
  )

  const unitNumber = value(
    row,
    'unit_number',
  )

  if (
    !configurationName &&
    !unitNumber
  ) {
    issues.push({
      rowNumber: row.rowNumber,
      field: 'configuration_name',
      severity: 'warning',
      message:
        'No configuration or unit information was provided.',
    })
  }

  const numericFields = [
    'bedrooms',
    'bathrooms',
    'floor_number',
    'carpet_area_sqft',
    'builtup_area_sqft',
    'super_builtup_area_sqft',
    'parking_count',
    'asking_price',
  ]

  for (const field of numericFields) {
    const fieldValue = value(
      row,
        field,
    )

    if (
      fieldValue &&
      (
        !validNumber(fieldValue) ||
        Number(fieldValue) < 0
      )
    ) {
      issues.push({
        rowNumber: row.rowNumber,
        field,
        severity: 'error',
        message: `"${fieldValue}" is not a number.`,
      })
    }
  }

  const possessionDate = value(
    row,
    'possession_date',
  )

  if (
    possessionDate &&
    !validDate(possessionDate)
  ) {
    issues.push({
      rowNumber: row.rowNumber,
      field: 'possession_date',
      severity: 'error',
      message:
        'The possession date should look like 31/12/2027.',
    })
  }


  return issues
}

export function validateImport(
  type: ImportType,
  rows: ImportRow[],
): ImportValidationResult {
  const issues: ImportValidationIssue[] = []

  for (const row of rows) {
    const rowIssues =
      type === 'leads'
        ? validateLeadRow(
            row,
                  )
        : validatePropertyRow(
            row,
                  )

    issues.push(...rowIssues)
  }

  const invalidRowNumbers = new Set(
    issues
      .filter(
        (issue) =>
          issue.severity === 'error',
      )
      .map(
        (issue) => issue.rowNumber,
      ),
  )

  return {
    validRows:
      rows.length -
      invalidRowNumbers.size,
    invalidRows:
      invalidRowNumbers.size,
    issues,
  }
}