import { Link } from 'react-router-dom'
import { getTransactions } from '../api/transactions.js'
import { useAllPages } from '../hooks/useAllPages.js'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import {
  calculateDashboardStats,
  groupDashboardActivity,
} from '../utils/dashboard.js'
import DashboardStats from '../components/DashboardStats.jsx'
import DashboardActivity from '../components/DashboardActivity.jsx'
import DashboardHistory from '../components/DashboardHistory.jsx'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import './DashboardPage.css'

const PAGE_LIMIT = 100

export default function DashboardPage() {
  const { currentUser, currentUserId, users } = useCurrentUser()
  const isProvider = currentUser ? currentUser.roles.includes('provider') : false

  const { data: transactions, loading, error, reload } = useAllPages(
    (page) =>
      getTransactions(currentUserId, {
        role: 'all',
        page,
        limit: PAGE_LIMIT,
      }),
    [currentUserId]
  )

  const userNames = {}
  for (const person of users) {
    userNames[person.id] = person.name
  }

  const stats = transactions
    ? calculateDashboardStats(transactions, currentUserId)
    : null
  const activity = transactions
    ? groupDashboardActivity(transactions, currentUserId)
    : null

  let content = null
  if (error) {
    content = <ErrorMessage error={error} onRetry={reload} />
  } else if (!transactions && loading) {
    content = <Loading text="Loading dashboard..." />
  } else if (!transactions || transactions.length === 0) {
    content = (
      <EmptyState title="No rental activity yet">
        <p>
          You do not have any incoming or outgoing rentals yet. Browse campus resources
          to submit your first request.
        </p>
        <div className="dashboard-page__empty-actions">
          <Link to="/" className="dashboard-page__btn-primary">
            Browse resources
          </Link>
          {isProvider && (
            <Link to="/my-listings" className="dashboard-page__btn-secondary">
              Manage my listings
            </Link>
          )}
        </div>
      </EmptyState>
    )
  } else {
    content = (
      <>
        <DashboardStats stats={stats} isProvider={isProvider} />
        <DashboardActivity
          needsAttention={activity.needsAttention}
          activeAndUpcoming={activity.activeAndUpcoming}
          currentUserId={currentUserId}
          userNames={userNames}
        />
        <DashboardHistory
          transactions={transactions}
          currentUserId={currentUserId}
          userNames={userNames}
        />
        <p className="dashboard-page__footnote">
          Calculated across all {stats.totalTransactions}{' '}
          {stats.totalTransactions === 1 ? 'rental record' : 'rental records'} for{' '}
          {currentUser.name}.
        </p>
      </>
    )
  }

  return (
    <section className="dashboard-page">
      <header className="dashboard-page__header">
        <div>
          <h1 className="dashboard-page__title">Dashboard</h1>
          <p className="dashboard-page__subtitle">
            Activity overview for {currentUser.name} ({currentUser.roles.join(', ')})
          </p>
        </div>

        <nav className="dashboard-page__actions" aria-label="Dashboard shortcuts">
          <Link to="/transactions" className="dashboard-page__btn-secondary">
            All rentals
          </Link>
          {isProvider && (
            <Link to="/my-listings" className="dashboard-page__btn-secondary">
              My listings
            </Link>
          )}
          <Link to="/" className="dashboard-page__btn-primary">
            Browse resources
          </Link>
        </nav>
      </header>

      {content}
    </section>
  )
}
