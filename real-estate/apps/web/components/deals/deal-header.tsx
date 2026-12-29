import Link from 'next/link'

export function DealHeader() {
  return (
    <div className="page-header">
      <div>
        <div className="eyebrow">SALES PIPELINE</div>

        <h1>Opportunities</h1>

        <p className="muted">
          Every buyer with a stage. Open a buyer to change the stage, home or price.
        </p>
      </div>

      <Link
        href="/dashboard/leads"
        className="button primary"
      >
        View leads
      </Link>
    </div>
  )
}