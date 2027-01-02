import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getWaitlist } from '../api/waitlist.js'
import { useAsync } from '../hooks/useAsync.js'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import WaitlistEntryCard from '../components/WaitlistEntryCard.jsx'
import ProviderWaitlist from '../components/ProviderWaitlist.jsx'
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

export default function WaitlistPage() {
  const { currentUser, currentUserId } = useCurrentUser()
  const isProvider = currentUser ? currentUser.roles.includes('provider') : false

  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [refreshCount, setRefreshCount] = useState(0)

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

  // reloads my entries here and the provider section below
  function handleRefresh() {
    reload()
    setRefreshCount((count) => count + 1)
  }

  function handleStatusChange(event) {
    setStatusFilter(event.target.value)
    setPage(1)
  }

  function handleClearFilter() {
    setStatusFilter('')
    setPage(1)
  }

  function handlePageChange(nextPage) {
    setPage(nextPage)
    window.scrollTo(0, 0)
  }

  const entries = data ? data.data : []
  const pagination = data ? data.pagination : null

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
              <WaitlistEntryCard entry={entry} />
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
          onClick={handleRefresh}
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

        {consumerContent}
      </section>

      {isProvider && (
        <div className="waitlist-page__provider-slot">
          <ProviderWaitlist refreshCount={refreshCount} />
        </div>
      )}
    </div>
  )
}
