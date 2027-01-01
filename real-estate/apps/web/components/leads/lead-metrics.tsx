import { Stats } from '@/components/ui/stats'

const date = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' })

export default function LeadMetrics({ score, calls, lastContact, nextFollowup }: { score: number | null; calls: number; lastContact: string | null; nextFollowup: string | null }) {
  return (
    <Stats
      label="This buyer in numbers"
      items={[
        { label: 'Next follow-up', value: nextFollowup ? date.format(new Date(nextFollowup)) : 'Not planned', alert: !nextFollowup },
        { label: 'Last contact', value: lastContact ? date.format(new Date(lastContact)) : 'None yet' },
        { label: calls === 1 ? 'Call' : 'Calls', value: calls },
        ...(score ? [{ label: 'Score out of 100', value: score }] : []),
      ]}
    />
  )
}
