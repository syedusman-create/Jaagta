import Link from 'next/link'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { TaskRow } from '@/lib/crm/leads/types'

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export default function LeadNextActions({
  leadId,
  tasks,
}: {
  leadId: string
  tasks: TaskRow[]
}) {
  const pending = tasks
    .filter((task) => ['pending', 'in_progress'].includes(task.status))
    .sort(
      (a, b) =>
        new Date(a.scheduled_at).getTime() -
        new Date(b.scheduled_at).getTime(),
    )
    .slice(0, 5)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Next actions</CardTitle>
      </CardHeader>

      <CardContent>
        {!pending.length ? (
          <p className="text-sm text-muted-foreground">
            Nothing planned. Add a task so this buyer isn’t forgotten.
          </p>
        ) : (
          <div className="space-y-3">
            {pending.map((task) => (
              <div
                key={task.id}
                className="rounded-lg border p-3"
              >
                <div className="font-medium">
                  {task.title}
                </div>

                <div className="mt-1 text-xs text-muted-foreground">
                  {formatDate(task.scheduled_at)}
                  {' · '}
                  {task.status.replace('_', ' ')}
                </div>

                {task.description && (
                  <div className="mt-2 text-sm text-muted-foreground">
                    {task.description}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <Link
          href={`/dashboard/tasks?create=1&lead=${leadId}`}
          className="mt-4 inline-block text-sm font-medium text-primary hover:underline"
        >
          Add a task
        </Link>
      </CardContent>
    </Card>
  )
}