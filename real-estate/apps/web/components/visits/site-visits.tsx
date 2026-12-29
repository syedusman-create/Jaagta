import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { BookVisit } from '@/components/visits/book-visit'
import type { Visit, VisitHome } from '@/components/visits/visit-form'
import { VisitItem } from '@/components/visits/visit-item'

/** The visits of one buyer, on the buyer's page. */
export function SiteVisits({ leadId, visits, homes, closed }: { leadId: string; visits: Visit[]; homes: VisitHome[]; closed: boolean }) {
  const now = Date.now()
  return (
    <Card>
      <CardHeader>
        <CardTitle>Site visits</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {visits.length ? (
          <ul className="space-y-3">
            {visits.map((visit) => (
              <VisitItem key={visit.id} visit={visit} homes={homes} now={now} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No visits yet.</p>
        )}
        {closed ? null : <BookVisit leadId={leadId} homes={homes} />}
      </CardContent>
    </Card>
  )
}
