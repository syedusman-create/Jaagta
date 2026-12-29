import type {
  Tables,
} from '@realestate-crm/database'

export type ImportType =
  | 'leads'
  | 'properties'

export type ImportJobStatus =
  | 'uploaded'
  | 'validating'
  | 'ready'
  | 'processing'
  | 'completed'
  | 'completed_with_errors'
  | 'failed'

export type ImportJob = Tables<'crm_import_jobs'>

export type ImportRow = {
  rowNumber: number
  values: Record<string, string>
}

export type ImportValidationSeverity =
  | 'error'
  | 'warning'

export type ImportValidationIssue = {
  rowNumber: number
  field?: string
  severity: ImportValidationSeverity
  message: string
}

export type ImportPreview = {
  headers: string[]
  rows: ImportRow[]
  totalRows: number
}

export type ImportValidationResult = {
  validRows: number
  invalidRows: number
  issues: ImportValidationIssue[]
}

export type ImportExecutionResult = {
  importedRows: number
  skippedRows: number
  failedRows: number
  issues: ImportValidationIssue[]

  projectsCreated?: number
  configurationsCreated?: number
  unitsCreated?: number
}

