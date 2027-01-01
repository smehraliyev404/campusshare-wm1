import { Link } from 'react-router-dom'
import StatusBadge from './StatusBadge.jsx'
import { formatAZN } from '../utils/money.js'
import { formatRentalRange } from '../utils/dashboard.js'
import './DashboardActivity.css'

function getAttentionHint(txn, isProvider) {
  if (txn.overdue) {
    return isProvider
      ? 'Overdue - coordinate return and mark returned'
      : 'Overdue - return item to the provider'
  }
  if (txn.status === 'pending' && isProvider) {
    if (txn.expired) {
      return 'Dates have passed - this request can only be rejected'
    }
    return 'Incoming request - review to approve or reject'
  }
  return ''
}

function getActionLabel(txn, isProvider) {
  if (txn.overdue) {
    return isProvider ? 'Mark returned' : 'View overdue rental'
  }
  if (txn.status === 'pending' && isProvider) {
    return txn.expired ? 'Open to reject' : 'Review request'
  }
  return 'View details'
}

function ActivityRow({ txn, currentUserId, userNames, urgent }) {
  const isProvider = txn.providerId === currentUserId
  const roleLabel = isProvider ? 'Lending' : 'Borrowing'
  const counterpartyId = isProvider ? txn.consumerId : txn.providerId
  const counterpartyRole = isProvider ? 'Borrower' : 'Provider'
  const counterpartyName = userNames[counterpartyId] || counterpartyId
  const title = (txn.listingSnapshot && txn.listingSnapshot.title) || 'Untitled resource'
  const quantityLabel = txn.quantity === 1 ? '1 unit' : txn.quantity + ' units'
  const priceLabel = txn.totalPrice === 0 ? 'Free' : formatAZN(txn.totalPrice)
  const hint = urgent ? getAttentionHint(txn, isProvider) : ''
  const actionLabel = getActionLabel(txn, isProvider)

  return (
    <li className="dashboard-activity__item">
      <article
        className={
          txn.overdue
            ? 'dashboard-activity__card dashboard-activity__card--overdue'
            : urgent
              ? 'dashboard-activity__card dashboard-activity__card--attention'
              : 'dashboard-activity__card'
        }
      >
        <div className="dashboard-activity__top">
          <div className="dashboard-activity__heading">
            <h3 className="dashboard-activity__item-title">
              <Link to={'/transactions/' + txn.id} className="dashboard-activity__link">
                {title}
              </Link>
            </h3>
            <span className="dashboard-activity__role">{roleLabel}</span>
          </div>

          <div className="dashboard-activity__badges">
            <StatusBadge status={txn.status} />
            {txn.overdue && <span className="dashboard-activity__overdue-tag">Overdue</span>}
            {txn.expired && <span className="dashboard-activity__expired-tag">Expired</span>}
          </div>
        </div>

        {hint && (
          <p
            className={
              txn.overdue
                ? 'dashboard-activity__hint dashboard-activity__hint--danger'
                : txn.expired
                  ? 'dashboard-activity__hint dashboard-activity__hint--muted'
                  : 'dashboard-activity__hint'
            }
          >
            {hint}
          </p>
        )}

        <dl className="dashboard-activity__meta">
          <div>
            <dt>{counterpartyRole}</dt>
            <dd>{counterpartyName}</dd>
          </div>
          <div>
            <dt>Dates</dt>
            <dd>{formatRentalRange(txn.requestDetails)}</dd>
          </div>
          <div>
            <dt>Quantity</dt>
            <dd>{quantityLabel}</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{priceLabel}</dd>
          </div>
        </dl>

        <div className="dashboard-activity__footer">
          <Link
            to={'/transactions/' + txn.id}
            className={
              urgent
                ? 'dashboard-activity__action dashboard-activity__action--primary'
                : 'dashboard-activity__action'
            }
          >
            {actionLabel}
          </Link>
        </div>
      </article>
    </li>
  )
}

export default function DashboardActivity({
  needsAttention,
  activeAndUpcoming,
  currentUserId,
  userNames,
}) {
  return (
    <div className="dashboard-activity">
      <section className="dashboard-activity__section" aria-label="Needs your attention">
        <div className="dashboard-activity__section-header">
          <h2 className="dashboard-activity__section-title">Needs your attention</h2>
          <span
            className={
              needsAttention.length > 0
                ? 'dashboard-activity__count dashboard-activity__count--alert'
                : 'dashboard-activity__count'
            }
          >
            {needsAttention.length}
          </span>
        </div>

        {needsAttention.length === 0 ? (
          <p className="dashboard-activity__empty">
            Nothing needs your attention right now. No overdue rentals or pending incoming
            requests.
          </p>
        ) : (
          <ul className="dashboard-activity__list">
            {needsAttention.map((txn) => (
              <ActivityRow
                key={txn.id}
                txn={txn}
                currentUserId={currentUserId}
                userNames={userNames}
                urgent
              />
            ))}
          </ul>
        )}
      </section>

      <section
        className="dashboard-activity__section"
        aria-label="Active and upcoming rentals"
      >
        <div className="dashboard-activity__section-header">
          <h2 className="dashboard-activity__section-title">
            Active and upcoming rentals
          </h2>
          <span className="dashboard-activity__count">{activeAndUpcoming.length}</span>
        </div>

        {activeAndUpcoming.length === 0 ? (
          <p className="dashboard-activity__empty">
            No active or upcoming rentals right now.{' '}
            <Link to="/" className="dashboard-activity__inline-link">
              Browse resources
            </Link>
          </p>
        ) : (
          <ul className="dashboard-activity__list">
            {activeAndUpcoming.map((txn) => (
              <ActivityRow
                key={txn.id}
                txn={txn}
                currentUserId={currentUserId}
                userNames={userNames}
                urgent={false}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
