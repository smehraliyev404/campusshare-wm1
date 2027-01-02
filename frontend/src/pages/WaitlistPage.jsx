import { useState } from 'react'
import { Link } from 'react-router-dom'
import { createTransaction } from '../api/transactions.js'
import { getWaitlist, updateWaitlistStatus } from '../api/waitlist.js'
import { useAsync } from '../hooks/useAsync.js'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import WaitlistEntryActions from '../components/WaitlistEntryActions.jsx'
import WaitlistEntryCard from '../components/WaitlistEntryCard.jsx'
import Pagination from '../components/Pagination.jsx'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import './WaitlistPage.css'

const PAGE_LIMIT = 10

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'requested', label: 'Requested' },
  { value: 'left', label: 'Left' },
]

function formatRequestNowError(error) {
  if (!error) {
    return 'Could not create the rental request.'
  }

  if (error.code === 'INSUFFICIENT_CAPACITY') {
    const details = error.details || {}
    if (
      typeof details.requestedQuantity === 'number' &&
      typeof details.availableQuantity === 'number'
    ) {
      return (
        'Not enough units are free for these dates right now (requested ' +
        details.requestedQuantity +
        ', only ' +
        details.availableQuantity +
        ' available). Your waiting list entry is still waiting.'
      )
    }
    return (
      error.message ||
      'Not enough units are free for these dates right now. Your waiting list entry is still waiting.'
    )
  }

  if (error.code === 'AVAILABILITY_EXPIRED') {
    return 'The availability period for these dates has expired, so this request could not be created.'
  }

  if (error.code === 'AVAILABILITY_INACTIVE') {
    return 'The availability period for these dates is no longer active.'
  }

  if (error.code === 'LISTING_INACTIVE') {
    return 'This listing is no longer active, so a rental request cannot be created.'
  }

  return error.message || 'Could not create the rental request.'
}

export default function WaitlistPage() {
  const { currentUser, currentUserId } = useCurrentUser()
  const isProvider = currentUser ? currentUser.roles.includes('provider') : false

  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [busyAction, setBusyAction] = useState(null)
  const [pageNotice, setPageNotice] = useState(null)
  const [entryError, setEntryError] = useState(null)

  const { data, loading, error, reload } = useAsync(
    () =>
      getWaitlist(currentUserId, {
        role: 'consumer',
        status: statusFilter,
        page,
        limit: PAGE_LIMIT,
      }),
    [currentUserId, statusFilter, page]
  )

  function handleStatusChange(event) {
    setStatusFilter(event.target.value)
    setPage(1)
    setPageNotice(null)
    setEntryError(null)
  }

  function handleClearFilter() {
    setStatusFilter('')
    setPage(1)
    setPageNotice(null)
    setEntryError(null)
  }

  function handlePageChange(nextPage) {
    setPage(nextPage)
    setPageNotice(null)
    setEntryError(null)
    window.scrollTo(0, 0)
  }

  async function handleRequestNow(entry) {
    if (busyAction || !entry.availabilityId) return

    setBusyAction({ entryId: entry.id, type: 'request' })
    setPageNotice(null)
    setEntryError(null)

    let created = null
    try {
      created = await createTransaction(currentUserId, {
        listingId: entry.listingId,
        availabilityId: entry.availabilityId,
        quantity: entry.quantity,
        requestDetails: {
          startDate: entry.startDate,
          endDate: entry.endDate,
        },
      })
    } catch (err) {
      setEntryError({
        entryId: entry.id,
        message: formatRequestNowError(err),
      })
      if (err.status === 409) {
        reload()
      }
      setBusyAction(null)
      return
    }

    try {
      await updateWaitlistStatus(currentUserId, entry.id, {
        status: 'requested',
        transactionId: created.id,
      })
      setPageNotice({
        tone: 'success',
        text:
          'Rental request created for "' +
          (entry.listingTitle || 'this resource') +
          '". Your waiting list entry is now marked as requested.',
        transactionId: created.id,
      })
      reload()
    } catch (err) {
      setPageNotice({
        tone: 'warning',
        text:
          'Your rental request was created, but the waiting list entry could not be updated: ' +
          (err.message || 'Unknown error.') +
          ' You can leave the waiting list entry manually if it is still waiting.',
        transactionId: created.id,
      })
      reload()
    } finally {
      setBusyAction(null)
    }
  }

  async function handleLeave(entry) {
    if (busyAction) return

    setBusyAction({ entryId: entry.id, type: 'leave' })
    setPageNotice(null)
    setEntryError(null)

    try {
      await updateWaitlistStatus(currentUserId, entry.id, {
        status: 'left',
      })
      setPageNotice({
        tone: 'success',
        text:
          'You left the waiting list for "' +
          (entry.listingTitle || 'this resource') +
          '".',
        transactionId: null,
      })
      reload()
    } catch (err) {
      setEntryError({
        entryId: entry.id,
        message: err.message || 'Could not leave this waiting list.',
      })
      if (err.status === 409) {
        reload()
      }
    } finally {
      setBusyAction(null)
    }
  }

  const entries = data ? data.data : []
  const pagination = data ? data.pagination : null
  const isEntryErrorVisible = Boolean(
    entryError && entries.some((entry) => entry.id === entryError.entryId)
  )

  let consumerContent = null
  if (error) {
    consumerContent = <ErrorMessage error={error} onRetry={reload} />
  } else if (loading && !data) {
    consumerContent = <Loading text="Loading your waiting lists..." />
  } else if (entries.length === 0) {
    if (statusFilter !== '') {
      consumerContent = (
        <EmptyState title="No matching entries">
          <p>You have no waiting list entries with status &quot;{statusFilter}&quot;.</p>
          <button
            type="button"
            className="waitlist-page__empty-btn"
            onClick={handleClearFilter}
          >
            Show all statuses
          </button>
        </EmptyState>
      )
    } else if (page > 1) {
      consumerContent = (
        <EmptyState title="No entries on this page">
          <p>Return to the first page to see your waiting list entries.</p>
          <button
            type="button"
            className="waitlist-page__empty-btn"
            onClick={() => handlePageChange(1)}
          >
            Go to page 1
          </button>
        </EmptyState>
      )
    } else {
      consumerContent = (
        <EmptyState title="No waiting list entries yet">
          <p>
            When a campus resource is fully booked on the dates you need, you can
            join its waiting list from the listing details page.
          </p>
          <Link to="/" className="waitlist-page__empty-link">
            Browse resources
          </Link>
        </EmptyState>
      )
    }
  } else {
    const totalItems = pagination ? pagination.totalItems : entries.length
    const totalPages = pagination ? pagination.totalPages : 1
    const currentPage = pagination ? pagination.page : page
    const pageLimit = pagination ? pagination.limit : entries.length
    const rangeStart = (currentPage - 1) * pageLimit + 1
    const rangeEnd = rangeStart + entries.length - 1

    consumerContent = (
      <>
        <p className="waitlist-page__summary">
          Showing {rangeStart}-{rangeEnd} of {totalItems}{' '}
          {totalItems === 1 ? 'entry' : 'entries'}
          {totalPages > 1 ? ' (Page ' + currentPage + ' of ' + totalPages + ')' : ''}
        </p>

        <ul className="waitlist-page__list">
          {entries.map((entry) => (
            <li key={entry.id} className="waitlist-page__item">
              <WaitlistEntryCard
                entry={entry}
                actionError={
                  entryError && entryError.entryId === entry.id
                    ? entryError.message
                    : null
                }
                actions={
                  <WaitlistEntryActions
                    entry={entry}
                    disabled={busyAction !== null}
                    busyType={
                      busyAction && busyAction.entryId === entry.id
                        ? busyAction.type
                        : null
                    }
                    onRequestNow={handleRequestNow}
                    onLeave={handleLeave}
                  />
                }
              />
            </li>
          ))}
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
    <div className="waitlist-page">
      <header className="waitlist-page__header">
        <div className="waitlist-page__header-text">
          <h1 className="waitlist-page__title">Waiting lists</h1>
          <p className="waitlist-page__subtitle">
            Track your place in line for fully booked resources and see when it is
            your turn.
          </p>
        </div>
        <button
          type="button"
          className="waitlist-page__refresh-btn"
          onClick={reload}
          disabled={loading}
        >
          {loading && data ? 'Refreshing...' : 'Refresh'}
        </button>
      </header>

      <section
        className="waitlist-page__section"
        aria-labelledby="my-waiting-lists-heading"
      >
        <div className="waitlist-page__section-header">
          <h2
            id="my-waiting-lists-heading"
            className="waitlist-page__section-title"
          >
            My waiting lists
          </h2>

          <div className="waitlist-page__filter">
            <label
              htmlFor="waitlist-status-filter"
              className="waitlist-page__filter-label"
            >
              Status
            </label>
            <select
              id="waitlist-status-filter"
              className="waitlist-page__select"
              value={statusFilter}
              onChange={handleStatusChange}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value || 'all'} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {statusFilter !== '' && (
              <button
                type="button"
                className="waitlist-page__clear-btn"
                onClick={handleClearFilter}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {pageNotice && (
          <div
            className={
              'waitlist-page__notice waitlist-page__notice--' + pageNotice.tone
            }
            role={pageNotice.tone === 'success' ? 'status' : 'alert'}
          >
            <div className="waitlist-page__notice-body">
              <p className="waitlist-page__notice-text">{pageNotice.text}</p>
              {pageNotice.transactionId && (
                <Link
                  to={'/transactions/' + pageNotice.transactionId}
                  className="waitlist-page__notice-link"
                >
                  View rental request
                </Link>
              )}
            </div>
            <button
              type="button"
              className="waitlist-page__notice-dismiss"
              onClick={() => setPageNotice(null)}
            >
              Dismiss
            </button>
          </div>
        )}

        {entryError && !isEntryErrorVisible && (
          <div
            className="waitlist-page__notice waitlist-page__notice--error"
            role="alert"
          >
            <div className="waitlist-page__notice-body">
              <p className="waitlist-page__notice-text">{entryError.message}</p>
            </div>
            <button
              type="button"
              className="waitlist-page__notice-dismiss"
              onClick={() => setEntryError(null)}
            >
              Dismiss
            </button>
          </div>
        )}

        {consumerContent}
      </section>

      {isProvider && (
        <div className="waitlist-page__provider-slot">
          {/* Provider waiting list section renders here */}
        </div>
      )}
    </div>
  )
}
