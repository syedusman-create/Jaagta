'use server'

import { revalidatePath } from 'next/cache'

import { can } from '@/lib/auth/access'
import { createClient } from '@/lib/backend/server'

import { executePropertyImport } from './properties'
import type { ImportExecutionResult, ImportRow, ImportType } from './types'

export type ImportPart = Omit<ImportExecutionResult, 'projectsCreated' | 'configurationsCreated' | 'unitsCreated'> & { error?: string }

const nothing = { importedRows: 0, skippedRows: 0, failedRows: 0, issues: [] }

/** Adds one part of a file. The page sends a long file in parts, so that no request takes too long. */
export async function importRows(type: ImportType, rows: ImportRow[], ownerId: string | null): Promise<ImportPart> {
  if (!(await can('imports.leads'))) return { ...nothing, error: 'Only managers can import files.' }
  if (!Array.isArray(rows) || rows.length > 200) return { ...nothing, error: 'That is too many rows at once.' }
  const backend = await createClient()

  if (type === 'properties') return executePropertyImport(backend, rows)

  const { data, error } = await backend.rpc('bulk_ingest_leads', {
    p_rows: rows.map(({ values: { bedrooms, ...values } }) => ({
      ...values,
      ...(bedrooms ? { bedrooms_min: bedrooms, bedrooms_max: bedrooms } : {}),
      source_name: values.source_name || 'Imported list',
      assigned_user_id: ownerId,
    })),
  })
  if (error) return { ...nothing, error: error.message }

  const result: ImportPart = { ...nothing, issues: [] }
  for (const item of data as { row: number; ok: boolean; error?: string; owner_preserved?: boolean }[]) {
    const rowNumber = rows[item.row - 1]?.rowNumber ?? item.row
    if (!item.ok) {
      result.failedRows += 1
      result.issues.push({ rowNumber, severity: 'error', message: item.error ?? 'Not added.' })
    } else if (item.owner_preserved) {
      result.skippedRows += 1
      result.issues.push({ rowNumber, severity: 'warning', message: 'You already have an open lead for this buyer.' })
    } else result.importedRows += 1
  }
  return result
}

/** Keeps a line about the import for the list of past imports. */
export async function recordImport(type: ImportType, fileName: string, mapping: Record<string, string>, total: number, result: ImportPart) {
  const backend = await createClient()
  const now = new Date().toISOString()
  await backend.from('crm_import_jobs').insert({
    import_type: type,
    file_name: fileName.slice(0, 200),
    column_mapping: mapping,
    status: result.error ? 'failed' : result.failedRows ? 'completed_with_errors' : 'completed',
    total_rows: total,
    valid_rows: total - result.failedRows,
    invalid_rows: result.failedRows,
    imported_rows: result.importedRows,
    skipped_rows: result.skippedRows,
    error_summary: result.issues.slice(0, 200),
    started_at: now,
    completed_at: now,
  })
  revalidatePath('/dashboard', 'layout')
}
