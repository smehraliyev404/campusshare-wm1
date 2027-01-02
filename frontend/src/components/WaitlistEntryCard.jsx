import { Link } from 'react-router-dom'
import { formatAZN } from '../utils/money.js'
import { formatDate, rentalDays } from '../utils/dates.js'
import './WaitlistEntryCard.css'

// First matching state wins: requested -> left -> expired -> closed -> ready -> waiting
function getEntryStatusInfo(entry) {
  if (entry.status === 'requested') {
    return { label: 'Requested', tone: 'requested' }
  }
  if (entry.status === 'left') {
    return { label: 'Left', tone: 'muted' }
  }
  if (entry.expired) {
    return { label: 'Expired', tone: 'muted' }
  }
  if (entry.closed) {
    return { label: 'Closed', tone: 'danger' }
  }
  if (entry.ready) {
    return { label: 'Your turn', tone: 'ready' }
  }
  return {
    label: entry.position ? 'Waiting (position ' + entry.position + ')' : 'Waiting',
    tone: 'waiting',
  }
}

function formatDateRange(startDate, endDate) {
  const days = rentalDays(startDate, endDate)
  const dayLabel = days === 1 ? '1 day' : days + ' days'
  if (startDate === endDate) {
    return formatDate(startDate) + ' (' + dayLabel + ')'
  }
  return formatDate(startDate) + ' - ' + formatDate(endDate) + ' (' + dayLabel + ')'
}

export default function WaitlistEntryCard({
  entry,
  actions = null,
  actionError = null,
}) {
  const statusInfo = getEntryStatusInfo(entry)
  const isTurn = Boolean(
    entry.status === 'waiting' && !entry.expired && !entry.closed && entry.ready
  )
  const quantityLabel = entry.quantity === 1 ? '1 unit' : entry.quantity + ' units'
  const totalLabel =
    entry.estimatedTotal === 0 ? 'Free' : formatAZN(entry.estimatedTotal)

  return (
    <article
      className={
        isTurn
          ? 'waitlist-card waitlist-card--ready'
          : 'waitlist-card'
      }
    >
      <div className="waitlist-card__header">
        <div className="waitlist-card__title-group">
          <h3 className="waitlist-card__title">
            <Link
              to={'/listings/' + entry.listingId}
              className="waitlist-card__title-link"
            >
              {entry.listingTitle || 'Untitled resource'}
            </Link>
          </h3>
          <p className="waitlist-card__dates">
            {formatDateRange(entry.startDate, entry.endDate)}
          </p>
        </div>

        <span
          className={
            'waitlist-card__badge waitlist-card__badge--' + statusInfo.tone
          }
        >
          {statusInfo.label}
        </span>
      </div>

      {isTurn && (
        <div className="waitlist-card__notice" role="status">
          <p className="waitlist-card__notice-text">
            Your turn: {entry.availableQuantity}{' '}
            {entry.availableQuantity === 1 ? 'unit is' : 'units are'} free for these
            dates now. Units are not reserved until a request is approved.
          </p>
        </div>
      )}

      {entry.expired && entry.status === 'waiting' && (
        <p className="waitlist-card__subnote">
          The start date for this entry has passed, so it is no longer in the queue.
        </p>
      )}

      {entry.closed && entry.status === 'waiting' && (
        <p className="waitlist-card__subnote">
          This listing is currently inactive or archived, so this entry cannot be
          requested.
        </p>
      )}

      <dl className="waitlist-card__meta">
        <div className="waitlist-card__meta-item">
          <dt>Quantity</dt>
          <dd>{quantityLabel}</dd>
        </div>
        <div className="waitlist-card__meta-item">
          <dt>Queue position</dt>
          <dd>{entry.position ? 'Position ' + entry.position : 'Not in queue'}</dd>
        </div>
        <div className="waitlist-card__meta-item">
          <dt>Estimated total</dt>
          <dd className="waitlist-card__price">{totalLabel}</dd>
        </div>
        <div className="waitlist-card__meta-item">
          <dt>Joined on</dt>
          <dd>{formatDate(entry.createdAt)}</dd>
        </div>
      </dl>

      {actionError && (
        <div className="waitlist-card__error" role="alert">
          <p className="waitlist-card__error-text">{actionError}</p>
        </div>
      )}

      <div className="waitlist-card__footer">
        <div className="waitlist-card__links">
          <Link
            to={'/listings/' + entry.listingId}
            className="waitlist-card__link"
          >
            View listing
          </Link>
          {entry.status === 'requested' && entry.transactionId && (
            <Link
              to={'/transactions/' + entry.transactionId}
              className="waitlist-card__link waitlist-card__link--primary"
            >
              View rental request
            </Link>
          )}
        </div>

        {actions && <div className="waitlist-card__actions">{actions}</div>}
      </div>
    </article>
  )
}
