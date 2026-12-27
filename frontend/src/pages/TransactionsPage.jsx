import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getTransactions } from '../api/transactions.js'
import { useAsync } from '../hooks/useAsync.js'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import StatusBadge from '../components/StatusBadge.jsx'
import Pagination from '../components/Pagination.jsx'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { TRANSACTION_STATUSES, getStatusLabel } from '../utils/status.js'
import { formatAZN } from '../utils/money.js'
import { formatDate, rentalDays } from '../utils/dates.js'
import './TransactionsPage.css'

const PAGE_LIMIT = 10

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

export default function TransactionsPage() {
  const { currentUser, currentUserId, users } = useCurrentUser()
  const isProvider = currentUser ? currentUser.roles.includes('provider') : false

  // Default to incoming requests for providers and outgoing requests for consumer-only users
  const [role, setRole] = useState(() => (isProvider ? 'provider' : 'consumer'))
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)

  const { data, loading, error, reload } = useAsync(
    () =>
      getTransactions(currentUserId, {
        role,
        status,
        page,
        limit: PAGE_LIMIT,
      }),
    [currentUserId, role, status, page]
  )

  function handleRoleChange(nextRole) {
    if (nextRole === role) return
    setRole(nextRole)
    setPage(1)
  }

  function handleStatusChange(event) {
    setStatus(event.target.value)
    setPage(1)
  }

  function handleClearStatus() {
    setStatus('')
    setPage(1)
  }

  function handlePageChange(nextPage) {
    setPage(nextPage)
    window.scrollTo(0, 0)
  }

  // Derived during render: map user IDs to display names using the already-loaded users list
  const userNames = {}
  for (const person of users) {
    userNames[person.id] = person.name
  }

  const transactions = data ? data.data : []
  const pagination = data ? data.pagination : null
  const isIncoming = role === 'provider'

  let content = null
  if (error) {
    content = <ErrorMessage error={error} onRetry={reload} />
  } else if (loading && !data) {
    content = <Loading text="Loading rentals..." />
  } else if (transactions.length === 0) {
    if (status !== '') {
      content = (
        <EmptyState title="No matching rentals">
          <p>
            No {isIncoming ? 'incoming' : 'outgoing'} rentals have status &quot;
            {getStatusLabel(status)}&quot;.
          </p>
          <button
            type="button"
            className="transactions-page__empty-btn"
            onClick={handleClearStatus}
          >
            Show all statuses
          </button>
        </EmptyState>
      )
    } else if (isIncoming) {
      content = (
        <EmptyState title="No incoming rental requests">
          <p>
            {isProvider
              ? 'Nobody has requested any of your resources yet.'
              : 'Your current account only has the consumer role, so you do not have incoming requests.'}
          </p>
        </EmptyState>
      )
    } else {
      content = (
        <EmptyState title="No outgoing rental requests">
          <p>You have not requested any campus resources yet.</p>
          <Link to="/" className="transactions-page__empty-link">
            Browse available resources
          </Link>
        </EmptyState>
      )
    }
  } else {
    const totalItems = pagination ? pagination.totalItems : transactions.length
    const totalPages = pagination ? pagination.totalPages : 1
    const currentPage = pagination ? pagination.page : page
    const pageLimit = pagination ? pagination.limit : transactions.length
    const rangeStart = (currentPage - 1) * pageLimit + 1
    const rangeEnd = rangeStart + transactions.length - 1

    content = (
      <>
        <p className="transactions-page__summary">
          Showing {rangeStart}-{rangeEnd} of {totalItems}{' '}
          {totalItems === 1 ? 'rental' : 'rentals'}
          {totalPages > 1 ? ' (Page ' + currentPage + ' of ' + totalPages + ')' : ''}
        </p>

        <ul className="transactions-page__list">
          {transactions.map((txn) => {
            const snapshot = txn.listingSnapshot || {}
            const title = snapshot.title || 'Untitled resource'
            const counterpartyId = isIncoming ? txn.consumerId : txn.providerId
            const counterpartyLabel = isIncoming ? 'Requester' : 'Provider'
            const counterpartyName = userNames[counterpartyId] || counterpartyId
            const quantityLabel =
              txn.quantity === 1 ? '1 unit' : txn.quantity + ' units'
            const totalLabel =
              txn.totalPrice === 0 ? 'Free' : formatAZN(txn.totalPrice)

            return (
              <li key={txn.id} className="transactions-page__item">
                <article className="transactions-page__card">
                  <div className="transactions-page__card-header">
                    <div className="transactions-page__title-group">
                      <h2 className="transactions-page__card-title">
                        <Link
                          to={'/transactions/' + txn.id}
                          className="transactions-page__card-link"
                        >
                          {title}
                        </Link>
                      </h2>
                      <p className="transactions-page__id">Rental {txn.id}</p>
                    </div>

                    <div className="transactions-page__badges">
                      <StatusBadge status={txn.status} />
                      {txn.overdue && (
                        <span className="transactions-page__flag transactions-page__flag--overdue">
                          Overdue
                        </span>
                      )}
                      {txn.expired && (
                        <span className="transactions-page__flag transactions-page__flag--expired">
                          Expired
                        </span>
                      )}
                    </div>
                  </div>

                  <dl className="transactions-page__meta">
                    <div className="transactions-page__meta-item">
                      <dt>{counterpartyLabel}</dt>
                      <dd>
                        <Link
                          to={'/users/' + counterpartyId}
                          className="transactions-page__user-link"
                        >
                          {counterpartyName}
                        </Link>
                      </dd>
                    </div>
                    <div className="transactions-page__meta-item">
                      <dt>Rental period</dt>
                      <dd>{formatRentalPeriod(txn.requestDetails)}</dd>
                    </div>
                    <div className="transactions-page__meta-item">
                      <dt>Quantity</dt>
                      <dd>{quantityLabel}</dd>
                    </div>
                    <div className="transactions-page__meta-item">
                      <dt>Total price</dt>
                      <dd className="transactions-page__price">{totalLabel}</dd>
                    </div>
                    <div className="transactions-page__meta-item">
                      <dt>Collection location</dt>
                      <dd>{snapshot.collectionLocation || 'Not specified'}</dd>
                    </div>
                  </dl>

                  <div className="transactions-page__card-footer">
                    <span className="transactions-page__created">
                      Requested {formatDate(txn.createdAt)}
                    </span>
                    <Link
                      to={'/transactions/' + txn.id}
                      className="transactions-page__details-link"
                    >
                      View details
                    </Link>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>

        <Pagination
          page={currentPage}
          totalPages={totalPages}
          onChange={handlePageChange}
        />
      </>
    )
  }

  return (
    <section className="transactions-page">
      <header className="transactions-page__header">
        <h1 className="transactions-page__title">Rentals</h1>
        <p className="transactions-page__subtitle">
          Track incoming requests for your resources and outgoing rentals you requested.
        </p>
      </header>

      <div className="transactions-page__controls">
        <div className="transactions-page__tabs" role="group" aria-label="Rental direction">
          <button
            type="button"
            className={
              isIncoming
                ? 'transactions-page__tab transactions-page__tab--active'
                : 'transactions-page__tab'
            }
            aria-pressed={isIncoming}
            onClick={() => handleRoleChange('provider')}
          >
            Incoming requests
          </button>
          <button
            type="button"
            className={
              !isIncoming
                ? 'transactions-page__tab transactions-page__tab--active'
                : 'transactions-page__tab'
            }
            aria-pressed={!isIncoming}
            onClick={() => handleRoleChange('consumer')}
          >
            Outgoing requests
          </button>
        </div>

        <div className="transactions-page__filter">
          <label
            htmlFor="transactions-status-filter"
            className="transactions-page__filter-label"
          >
            Status
          </label>
          <select
            id="transactions-status-filter"
            className="transactions-page__select"
            value={status}
            onChange={handleStatusChange}
          >
            <option value="">All statuses</option>
            {TRANSACTION_STATUSES.map((value) => (
              <option key={value} value={value}>
                {getStatusLabel(value)}
              </option>
            ))}
          </select>
          {status !== '' && (
            <button
              type="button"
              className="transactions-page__clear-btn"
              onClick={handleClearStatus}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {content}
    </section>
  )
}
