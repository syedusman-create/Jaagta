import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export function DealFilters({ query, status }: { query: string; status: string }) {
  return (
    <form method="get" className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
      <label className="min-w-48 flex-1 space-y-1.5">
        <span className="text-sm font-medium">Search</span>
        <Input name="q" defaultValue={query} placeholder="Buyer's name" className="h-10" />
      </label>
      <label className="space-y-1.5">
        <span className="block text-sm font-medium">Show</span>
        <select key={status} name="status" defaultValue={status} className="h-10 rounded-md border bg-background px-3 text-sm">
          <option value="all">All</option>
          <option value="open">Open</option>
          <option value="paused">On hold</option>
          <option value="won">Won</option>
          <option value="lost">Lost</option>
        </select>
      </label>
      <Button type="submit" size="lg">
        Search
      </Button>
    </form>
  )
}
