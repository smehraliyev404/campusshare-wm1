import { formatAZN } from '../utils/money.js'
import './DashboardStats.css'

function formatUnits(count) {
  return count === 1 ? '1 unit total' : count + ' units total'
}

export default function DashboardStats({ stats, isProvider }) {
  const showProviderMetrics =
    isProvider ||
    stats.lentCount > 0 ||
    stats.earningsQepik > 0 ||
    stats.pendingActionCount > 0

  const cards = []

  if (showProviderMetrics) {
    cards.push({
      id: 'pending-action',
      label: 'Pending needing action',
      value: String(stats.pendingActionCount),
      note:
        stats.pendingActionCount === 0
          ? 'No incoming requests waiting'
          : 'Incoming requests awaiting decision',
      tone: stats.pendingActionCount > 0 ? 'accent' : 'default',
    })
  } else {
    cards.push({
      id: 'outgoing-pending',
      label: 'Pending requests sent',
      value: String(stats.outgoingPendingCount),
      note:
        stats.outgoingPendingCount === 0
          ? 'No requests waiting for approval'
          : 'Waiting for provider response',
      tone: stats.outgoingPendingCount > 0 ? 'accent' : 'default',
    })
  }

  cards.push(
    {
      id: 'overdue',
      label: 'Overdue rentals',
      value: String(stats.overdueCount),
      note:
        stats.overdueCount === 0
          ? 'All collected items on schedule'
          : 'Collected past return date',
      tone: stats.overdueCount > 0 ? 'danger' : 'default',
    },
    {
      id: 'upcoming-returns',
      label: 'Upcoming returns',
      value: String(stats.upcomingReturnsCount),
      note: 'Currently collected and on time',
      tone: 'default',
    },
    {
      id: 'borrowed',
      label: 'Items borrowed',
      value: String(stats.borrowedCount),
      note: formatUnits(stats.borrowedUnits),
      tone: 'default',
    }
  )

  if (showProviderMetrics) {
    cards.push(
      {
        id: 'lent',
        label: 'Items lent',
        value: String(stats.lentCount),
        note: formatUnits(stats.lentUnits),
        tone: 'default',
      },
      {
        id: 'earnings',
        label: 'Simulated earnings',
        value: formatAZN(stats.earningsQepik),
        note: 'Completed rentals as provider',
        tone: stats.earningsQepik > 0 ? 'accent' : 'default',
      }
    )
  }

  cards.push({
    id: 'spending',
    label: 'Total spending',
    value: formatAZN(stats.spendingQepik),
    note: 'Completed rentals as consumer',
    tone: 'default',
  })

  return (
    <section className="dashboard-stats" aria-label="Activity summary">
      <div className="dashboard-stats__grid">
        {cards.map((card) => (
          <article
            key={card.id}
            className={'dashboard-stats__card dashboard-stats__card--' + card.tone}
          >
            <p className="dashboard-stats__label">{card.label}</p>
            <p className="dashboard-stats__value">{card.value}</p>
            <p className="dashboard-stats__note">{card.note}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
