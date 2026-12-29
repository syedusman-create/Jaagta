'use client'

import Link from 'next/link'
import { useState } from 'react'

import { ImportErrorDownload } from '@/components/imports/import-error-download'
import { ImportUploader } from '@/components/imports/import-uploader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { importRows, recordImport, type ImportPart } from '@/lib/crm/imports/actions'
import { IMPORT_FIELDS, matchColumns, prepareRow } from '@/lib/crm/imports/prepare'
import type { ImportPreview, ImportType } from '@/lib/crm/imports/types'
import { validateImport } from '@/lib/crm/imports/validation'

const PART = 50
const text = {
  leads: { title: 'Import buyers', one: 'buyer', many: 'buyers', href: '/dashboard/leads', example: 'Name, Phone, Budget, BHK, Area, Source' },
  properties: { title: 'Import homes', one: 'home', many: 'homes', href: '/dashboard/inventory', example: 'Project, Unit, BHK, Price, Area, Status, City' },
}

export function ImportWizard({ type, people = [], me = '' }: { type: ImportType; people?: { id: string; full_name: string }[]; me?: string }) {
  const [file, setFile] = useState<{ name: string; preview: ImportPreview } | null>(null)
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [owner, setOwner] = useState(me)
  const [done, setDone] = useState<number | null>(null)
  const [result, setResult] = useState<ImportPart | null>(null)
  const words = text[type]
  const fields = IMPORT_FIELDS[type]
  const count = (n: number) => `${n.toLocaleString('en-IN')} ${n === 1 ? words.one : words.many}`

  const rows = file ? file.preview.rows.map((row) => prepareRow(type, row, mapping)) : []
  const check = validateImport(type, rows)
  const problems = check.issues.filter((issue) => issue.severity === 'error')
  const bad = new Set(problems.map((issue) => issue.rowNumber))
  const good = rows.filter((row) => !bad.has(row.rowNumber))
  const shown = fields.filter((field) => mapping[field.key] || rows.some((row) => row.values[field.key]))

  async function run() {
    if (!file) return
    const total: ImportPart = { importedRows: 0, skippedRows: 0, failedRows: bad.size, issues: [...problems] }
    setDone(0)
    try {
      for (let i = 0; i < good.length && !total.error; i += PART) {
        const part = await importRows(type, good.slice(i, i + PART), owner || null)
        total.importedRows += part.importedRows
        total.skippedRows += part.skippedRows
        total.failedRows += part.failedRows
        total.issues.push(...part.issues)
        total.error = part.error
        setDone(Math.min(i + PART, good.length))
      }
    } catch {
      total.error = 'The connection was lost. Import the same file again: what is already in will be skipped.'
    }
    await recordImport(type, file.name, mapping, rows.length, total).catch(() => undefined)
    setResult(total)
    setDone(null)
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{words.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Save your Excel or Google sheet as CSV and choose it here. The first row should name the columns, for example: {words.example}.
        </p>
      </div>

      {result ? (
        <Card>
          <CardHeader>
            <CardTitle>{result.error ? 'The import stopped' : `${count(result.importedRows)} added`}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {result.error ? (
              <p role="alert" className="text-sm text-destructive">
                {result.error} {count(result.importedRows)} added before that.
              </p>
            ) : null}
            {result.skippedRows ? <p className="text-sm">{count(result.skippedRows)} skipped, because you already have them.</p> : null}
            {result.failedRows ? <p className="text-sm">{count(result.failedRows)} not added. The list below says why.</p> : null}
            <Issues issues={result.issues} />
            <div className="flex flex-wrap gap-2">
              <Link href={words.href} className="inline-flex h-9 items-center rounded-lg bg-action px-3 text-sm font-medium text-action-foreground hover:bg-action-hover">
                Open {type === 'leads' ? 'leads' : 'inventory'}
              </Link>
              <ImportErrorDownload issues={result.issues} />
              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  setResult(null)
                  setFile(null)
                }}
              >
                Import another file
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>1. Choose the file</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <ImportUploader
              onParsed={(name, preview) => {
                setFile({ name, preview })
                setMapping(matchColumns(type, preview.headers))
              }}
            />
            {file ? (
              <p className="text-sm">
                {file.name}: {file.preview.totalRows.toLocaleString('en-IN')} rows
              </p>
            ) : null}
          </CardContent>
        </Card>
      )}

      {file && !result ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>2. Check the columns</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-muted-foreground">We matched your columns by their names. Change any that are wrong.</p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {fields.map((field) => (
                  <label key={field.key} className="space-y-1.5">
                    <span className="text-sm font-medium">{field.label}</span>
                    <select
                      value={mapping[field.key] ?? ''}
                      onChange={(event) => {
                        const { [field.key]: _old, ...rest } = mapping
                        setMapping(event.target.value ? { ...rest, [field.key]: event.target.value } : rest)
                      }}
                      className={`h-10 w-full rounded-md border bg-background px-3 text-sm ${mapping[field.key] ? '' : 'text-muted-foreground'}`}
                    >
                      <option value="">Not in my file</option>
                      {file.preview.headers.filter(Boolean).map((header) => (
                        <option key={header}>{header}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>3. Check and import</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-left">
                    <tr>
                      {shown.map((field) => (
                        <th key={field.key} className="px-3 py-2 font-medium whitespace-nowrap">
                          {field.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 5).map((row) => (
                      <tr key={row.rowNumber} className="border-t">
                        {shown.map((field) => (
                          <td key={field.key} className="max-w-60 truncate px-3 py-2 whitespace-nowrap">
                            {/price|budget/.test(field.key) && Number(row.values[field.key])
                              ? `₹${Number(row.values[field.key]).toLocaleString('en-IN')}`
                              : (row.values[field.key] ?? '').replaceAll('_', ' ')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {bad.size ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium">{count(bad.size)} can&apos;t be added:</p>
                  <Issues issues={problems} />
                </div>
              ) : null}

              {type === 'leads' ? (
                <label className="block max-w-xs space-y-1.5">
                  <span className="text-sm font-medium">Give these buyers to</span>
                  <select value={owner} onChange={(event) => setOwner(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                    <option value="">Nobody yet</option>
                    {people.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.full_name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <Button size="lg" disabled={!good.length || done !== null} onClick={run}>
                {done !== null ? `Importing… ${done} of ${good.length}` : `Import ${count(good.length)}`}
              </Button>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  )
}

function Issues({ issues }: { issues: ImportPart['issues'] }) {
  if (!issues.length) return null
  return (
    <ul className="space-y-1 text-sm text-muted-foreground">
      {issues.slice(0, 8).map((issue, index) => (
        <li key={index}>
          Row {issue.rowNumber}: {issue.message}
        </li>
      ))}
      {issues.length > 8 ? <li>And {issues.length - 8} more.</li> : null}
    </ul>
  )
}
