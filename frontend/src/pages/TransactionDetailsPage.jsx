import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getTransaction } from '../api/transactions.js'
import { getAvailability } from '../api/availability.js'
import { useAsync } from '../hooks/useAsync.js'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import StatusBadge from '../components/StatusBadge.jsx'
import TransactionActions from '../components/TransactionActions.jsx'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import { getStatusLabel } from '../utils/status.js'
import { formatAZN } from '../utils/money.js'
import { formatDate, rentalDays } from '../utils/dates.js'
import './TransactionDetailsPage.css'

function formatRentalPeriod(requestDetails) {
  if (!requestDetails || !requestDetails.startDate || !requestDetails.endDate) {
    return 'Dates not specified'
  }
  const { startDate, endDate } = requestDetails
  const days = rentalDays(startDate, endDate)
  const dayLabel = days === 1 ? '1 day' : days + ' days'
  if (startDate === endDate) {
    return formatDate(startDate) + ' (' + dayLabel + ')'
  }
  return formatDate(startDate) + ' - ' + formatDate(endDate) + ' (' + dayLabel + ')'
}

function formatDateTime(isoString) {
  if (!isoString) return 'Unknown time'
  return new Date(isoString).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getPeriodStatusInfo(period) {
  if (period.status === 'inactive') {
    return { label: 'Inactive', tone: 'muted' }
  }
  if (period.expired) {
    return { label: 'Expired', tone: 'muted' }
  }
  if (period.availableQuantity <= 0) {
    return { label: 'Fully booked', tone: 'danger' }
  }
  if (!period.requestable) {
    return { label: 'Unavailable', tone: 'muted' }
  }
  return { label: 'Available', tone: 'available' }
}

export default function TransactionDetailsPage() {
  const { id } = useParams()
  const { currentUserId, users } = useCurrentUser()
  const [notice, setNotice] = useState(null)

  const transactionRequest = useAsync(
    () => getTransaction(currentUserId, id),
    [currentUserId, id]
  )
  const transaction = transactionRequest.data
  const listingId = transaction ? transaction.listingId : null

  // Fetch the listing's availability periods so capacity updates are visible after status changes
  const availabilityRequest = useAsync(
    () => (listingId ? getAvailability(listingId) : Promise.resolve(null)),
    [listingId]
  )

  function handleTransactionUpdated(updated) {
    setNotice({
      id: updated.id,
      text: 'Rental status updated to "' + getStatusLabel(updated.status) + '".',
    })
    transactionRequest.reload()
    availabilityRequest.reload()
  }

  function handleActionConflict() {
    setNotice(null)
    transactionRequest.reload()
    availabilityRequest.reload()
  }

  if (transactionRequest.loading && !transaction) {
    return <Loading text="Loading rental details..." />
  }

  if (transactionRequest.error) {
    if (transactionRequest.error.status === 404) {
      return <NotFoundPage message="This rental does not exist." />
    }
    if (transactionRequest.error.status === 403) {
      return (
        <section className="transaction-details">
          <nav className="transaction-details__breadcrumb" aria-label="Breadcrumb">
            <Link to="/transactions" className="transaction-details__back-link">
              &lt;- Back to Rentals
            </Link>
          </nav>
          <EmptyState title="Access restricted">
            <p>
              You can only view rentals where your current account is the provider or
              the requester.
            </p>
            <Link to="/transactions" className="transaction-details__empty-link">
              View your rentals
            </Link>
          </EmptyState>
        </section>
      )
    }
    return (
      <ErrorMessage
        error={transactionRequest.error}
        onRetry={transactionRequest.reload}
      />
    )
  }

  if (!transaction) {
    return (
      <EmptyState title="Rental unavailable">
        <p>No rental data was returned.</p>
      </EmptyState>
    )
  }

  // Derived during render: map loaded user IDs to display names
  const userNames = {}
  for (const person of users) {
    userNames[person.id] = person.name
  }

  const snapshot = transaction.listingSnapshot || {}
  const title = snapshot.title || 'Untitled resource'
  const isProvider = transaction.providerId === currentUserId
  const isConsumer = transaction.consumerId === currentUserId
  const roleLabel = isProvider
    ? 'Incoming request (Provider)'
    : 'Outgoing request (Requester)'

  const providerName = userNames[transaction.providerId] || transaction.providerId
  const consumerName = userNames[transaction.consumerId] || transaction.consumerId

  const requestDates = transaction.requestDetails || {}
  const days =
    requestDates.startDate && requestDates.endDate
      ? rentalDays(requestDates.startDate, requestDates.endDate)
      : null
  const quantityLabel =
    transaction.quantity === 1 ? '1 unit' : transaction.quantity + ' units'
  const dailyRateLabel =
    transaction.unitPrice === 0 ? 'Free' : formatAZN(transaction.unitPrice) + ' / day'
  const totalLabel =
    transaction.totalPrice === 0 ? 'Free' : formatAZN(transaction.totalPrice)
  const priceBreakdown =
    transaction.totalPrice > 0 && days !== null
      ? formatAZN(transaction.unitPrice) +
        ' x ' +
        days +
        (days === 1 ? ' day' : ' days') +
        ' x ' +
        quantityLabel
      : null

  const history = transaction.statusHistory || []
  const periods = availabilityRequest.data || []
  const matchingPeriod =
    periods.find((period) => period.id === transaction.availabilityId) || null
  const periodStatus = matchingPeriod ? getPeriodStatusInfo(matchingPeriod) : null
  const activeNotice = notice && notice.id === transaction.id ? notice.text : null

  return (
    <article className="transaction-details">
      <nav className="transaction-details__breadcrumb" aria-label="Breadcrumb">
        <Link to="/transactions" className="transaction-details__back-link">
          &lt;- Back to Rentals
        </Link>
      </nav>

      <header className="transaction-details__header">
        <div className="transaction-details__title-group">
          <p className="transaction-details__eyebrow">
            Rental {transaction.id} - {roleLabel}
          </p>
          <h1 className="transaction-details__title">{title}</h1>
        </div>

        <div className="transaction-details__badges">
          <StatusBadge status={transaction.status} />
          {transaction.overdue && (
            <span className="transaction-details__flag transaction-details__flag--overdue">
              Overdue
            </span>
          )}
          {transaction.expired && (
            <span className="transaction-details__flag transaction-details__flag--expired">
              Expired
            </span>
          )}
        </div>
      </header>

      {activeNotice && (
        <div
          className="transaction-details__banner transaction-details__banner--success"
          role="status"
        >
          <p className="transaction-details__banner-title">{activeNotice}</p>
        </div>
      )}

      {transaction.overdue && (
        <div
          className="transaction-details__banner transaction-details__banner--danger"
          role="alert"
        >
          <p className="transaction-details__banner-title">Overdue unreturned resource</p>
          <p className="transaction-details__banner-text">
            This resource was due back on{' '}
            {requestDates.endDate ? formatDate(requestDates.endDate) : 'the end date'}.
            Overdue collected items continue to occupy listing availability until marked
            returned.
          </p>
        </div>
      )}

      {transaction.expired && (
        <div
          className="transaction-details__banner transaction-details__banner--muted"
          role="status"
        >
          <p className="transaction-details__banner-title">
            {transaction.status === 'pending'
              ? 'Request dates passed'
              : 'Rental period passed'}
          </p>
          <p className="transaction-details__banner-text">
            {transaction.status === 'pending'
              ? 'The requested start date has passed, so this pending request can no longer be approved.'
              : 'The rental period ended without the resource being marked collected.'}
          </p>
        </div>
      )}

      <div className="transaction-details__layout">
        <div className="transaction-details__main">
          <section
            className="transaction-details__card"
            aria-labelledby="rental-details-heading"
          >
            <h2
              id="rental-details-heading"
              className="transaction-details__card-title"
            >
              Rental details
            </h2>

            <dl className="transaction-details__grid">
              <div className="transaction-details__field">
                <dt>Resource</dt>
                <dd>
                  <Link
                    to={'/listings/' + transaction.listingId}
                    className="transaction-details__link"
                  >
                    {title}
                  </Link>
                </dd>
              </div>

              <div className="transaction-details__field">
                <dt>Rental period</dt>
                <dd>{formatRentalPeriod(requestDates)}</dd>
              </div>

              <div className="transaction-details__field">
                <dt>Quantity</dt>
                <dd>{quantityLabel}</dd>
              </div>

              <div className="transaction-details__field">
                <dt>Locked daily rate</dt>
                <dd>{dailyRateLabel}</dd>
              </div>

              <div className="transaction-details__field">
                <dt>Locked total price</dt>
                <dd className="transaction-details__price">
                  <span>{totalLabel}</span>
                  {priceBreakdown && (
                    <span className="transaction-details__price-breakdown">
                      {priceBreakdown}
                    </span>
                  )}
                </dd>
              </div>

              <div className="transaction-details__field">
                <dt>Collection location</dt>
                <dd>{snapshot.collectionLocation || 'Not specified'}</dd>
              </div>

              <div className="transaction-details__field">
                <dt>Provider</dt>
                <dd>
                  <Link
                    to={'/users/' + transaction.providerId}
                    className="transaction-details__link"
                  >
                    {providerName}
                  </Link>
                  {isProvider && (
                    <span className="transaction-details__you"> (You)</span>
                  )}
                </dd>
              </div>

              <div className="transaction-details__field">
                <dt>Requester</dt>
                <dd>
                  <Link
                    to={'/users/' + transaction.consumerId}
                    className="transaction-details__link"
                  >
                    {consumerName}
                  </Link>
                  {isConsumer && (
                    <span className="transaction-details__you"> (You)</span>
                  )}
                </dd>
              </div>

              <div className="transaction-details__field">
                <dt>Requested on</dt>
                <dd>{formatDateTime(transaction.createdAt)}</dd>
              </div>

              <div className="transaction-details__field">
                <dt>Last updated</dt>
                <dd>{formatDateTime(transaction.updatedAt)}</dd>
              </div>
            </dl>

            {transaction.consumerNote && (
              <div className="transaction-details__note">
                <h3 className="transaction-details__note-title">Requester note</h3>
                <p className="transaction-details__note-text">
                  {transaction.consumerNote}
                </p>
              </div>
            )}

            <p className="transaction-details__lock-note">
              Resource details and prices are locked from when this rental request was
              submitted.
            </p>
          </section>

          <section
            className="transaction-details__card"
            aria-labelledby="status-history-heading"
          >
            <h2
              id="status-history-heading"
              className="transaction-details__card-title"
            >
              Status history
            </h2>

            {history.length === 0 ? (
              <p className="transaction-details__muted">
                No status updates recorded yet.
              </p>
            ) : (
              <ol className="transaction-details__timeline">
                {history.map((entry) => {
                  const actorName = userNames[entry.changedBy] || entry.changedBy
                  const actorIsYou = entry.changedBy === currentUserId
                  return (
                    <li
                      key={entry.status + '-' + entry.changedAt}
                      className="transaction-details__timeline-item"
                    >
                      <div className="transaction-details__timeline-top">
                        <StatusBadge status={entry.status} />
                        <span className="transaction-details__timeline-time">
                          {formatDateTime(entry.changedAt)}
                        </span>
                      </div>
                      <p className="transaction-details__timeline-actor">
                        By{' '}
                        <Link
                          to={'/users/' + entry.changedBy}
                          className="transaction-details__link"
                        >
                          {actorName}
                        </Link>
                        {actorIsYou && (
                          <span className="transaction-details__you"> (You)</span>
                        )}
                      </p>
                      {entry.reason && (
                        <p className="transaction-details__timeline-reason">
                          Reason: {entry.reason}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </div>

        <aside className="transaction-details__sidebar">
          <TransactionActions
            key={transaction.id}
            transaction={transaction}
            currentUserId={currentUserId}
            refreshing={transactionRequest.loading}
            onUpdated={handleTransactionUpdated}
            onConflict={handleActionConflict}
          />

          <section
            className="transaction-details__card"
            aria-labelledby="availability-heading"
          >
            <h2
              id="availability-heading"
              className="transaction-details__card-title"
            >
              Listing availability
            </h2>

            {availabilityRequest.loading && !availabilityRequest.data && (
              <Loading text="Checking availability..." />
            )}

            {availabilityRequest.error && (
              <ErrorMessage
                error={availabilityRequest.error}
                onRetry={availabilityRequest.reload}
              />
            )}

            {!availabilityRequest.loading &&
              !availabilityRequest.error &&
              !matchingPeriod && (
                <p className="transaction-details__muted">
                  The availability period for this rental is no longer listed.
                </p>
              )}

            {matchingPeriod && periodStatus && (
              <div className="transaction-details__availability">
                <div className="transaction-details__availability-header">
                  <p className="transaction-details__availability-dates">
                    {formatDate(matchingPeriod.startDate)} -{' '}
                    {formatDate(matchingPeriod.endDate)}
                  </p>
                  <span
                    className={
                      'transaction-details__period-badge transaction-details__period-badge--' +
                      periodStatus.tone
                    }
                  >
                    {periodStatus.label}
                  </span>
                </div>
                <p className="transaction-details__availability-capacity">
                  {matchingPeriod.availableQuantity} of {matchingPeriod.capacity}{' '}
                  {matchingPeriod.capacity === 1 ? 'unit' : 'units'} (best daily
                  availability)
                </p>
                {matchingPeriod.overdue && (
                  <p className="transaction-details__availability-warning">
                    Includes overdue unreturned items.
                  </p>
                )}
                {matchingPeriod.commitmentConflict && (
                  <p className="transaction-details__availability-warning">
                    Confirmed rentals exceed this period&apos;s capacity.
                  </p>
                )}
              </div>
            )}

            <Link
              to={'/listings/' + transaction.listingId}
              className="transaction-details__listing-link"
            >
              View listing details
            </Link>
          </section>
        </aside>
      </div>
    </article>
  )
}
