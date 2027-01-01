import Link from 'next/link'

import { Button } from '@/components/ui/button'
import { MoreFilters } from '@/components/ui/more-filters'
import {
    TASK_PRIORITIES,
    TASK_STATUSES,
    TASK_TYPES,
    taskPriorityLabel,
    taskStatusLabel,
    taskTypeLabel,
    type TaskListFilters,
} from '@/lib/crm/tasks/types'

type TaskFiltersProps = {
    filters: TaskListFilters
    users: Array<{
        id: string
        full_name: string
    }>
}

export function TaskFilters({
    filters,
    users,
}: TaskFiltersProps) {
    const buildUrl = (
        changes: Partial<TaskListFilters>,
    ) => {
        const next = {
            ...filters,
            ...changes,
        }

        const params = new URLSearchParams()

        if (next.q) {
            params.set('q', next.q)
        }

        if (next.status !== 'all') {
            params.set('status', next.status)
        }

        if (next.taskType !== 'all') {
            params.set('taskType', next.taskType)
        }

        if (next.priority !== 'all') {
            params.set('priority', next.priority)
        }

        if (next.assignedTo !== 'all') {
            params.set('assignedTo', next.assignedTo)
        }

        if (next.scope !== 'all') {
            params.set('scope', next.scope)
        }

        return `/dashboard/tasks?${params.toString()}`
    }

    const active = [filters.status, filters.taskType, filters.priority, filters.assignedTo].filter((value) => value !== 'all').length

    const scopes: Array<{
        value: TaskListFilters['scope']
        label: string
    }> = [
            {
                value: 'all',
                label: 'All',
            },
            {
                value: 'mine',
                label: 'Mine',
            },
            {
                value: 'unassigned',
                label: 'Unassigned',
            },
        ]

    return (
        <div className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex flex-wrap gap-2">
                {scopes.map((scope) => (
                    <Link
                        key={scope.value}
                        href={buildUrl({
                            scope: scope.value,
                        })}
                        className={[
                            'inline-flex h-10 items-center rounded-md border px-4 text-sm transition-colors',
                            filters.scope === scope.value
                                ? 'border-brand-gold bg-brand-gold text-brand-navy font-semibold shadow-sm hover:bg-brand-gold-dark'
                                : 'bg-background text-foreground hover:bg-muted',
                        ].join(' ')}
                    >
                        {scope.label}
                    </Link>
                ))}
            </div>

            <form method="get" className="grid gap-3">
                {filters.scope !== 'all' ? <input type="hidden" name="scope" value={filters.scope} /> : null}
                <div className="flex gap-2">
                    <input
                        type="search"
                        name="q"
                        aria-label="Search tasks"
                        defaultValue={filters.q}
                        placeholder="Search tasks"
                        className="h-10 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                    />
                    <Button type="submit" size="lg">Search</Button>
                </div>

                <MoreFilters active={active} className="grid-cols-2 lg:grid-cols-4">
                <select
                    name="status"
                    aria-label="Any status"
                    defaultValue={filters.status}
                    className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
                >
                    <option value="all">Any status</option>

                    {TASK_STATUSES.map((status) => (
                        <option
                            key={status}
                            value={status}
                        >
                            {taskStatusLabel(status)}
                        </option>
                    ))}
                </select>

                <select
                    name="taskType"
                    aria-label="Any kind"
                    defaultValue={filters.taskType}
                    className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
                >
                    <option value="all">Any kind</option>

                    {TASK_TYPES.map((type) => (
                        <option
                            key={type}
                            value={type}
                        >
                            {taskTypeLabel(type)}
                        </option>
                    ))}
                </select>

                <select
                    name="priority"
                    aria-label="Any priority"
                    defaultValue={filters.priority}
                    className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
                >
                    <option value="all">Any priority</option>

                    {TASK_PRIORITIES.map((priority) => (
                        <option
                            key={priority}
                            value={priority}
                        >
                            {taskPriorityLabel(priority)}
                        </option>
                    ))}
                </select>

                <select
                    name="assignedTo"
                    aria-label="Everyone"
                    defaultValue={filters.assignedTo}
                    className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
                >
                    <option value="all">
                        Everyone
                    </option>

                    {users.map((user) => (
                        <option
                            key={user.id}
                            value={user.id}
                        >
                            {user.full_name}
                        </option>
                    ))}
                </select>

                </MoreFilters>

                {active || filters.q ? (
                    <Link href="/dashboard/tasks" className="justify-self-start text-sm font-medium underline underline-offset-4">
                        Clear filters
                    </Link>
                ) : null}
            </form>
        </div>
    )
}