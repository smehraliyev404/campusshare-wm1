import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getConversations } from '../api/messages.js'
import { useAsync } from '../hooks/useAsync.js'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import Pagination from '../components/Pagination.jsx'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import './MessagesPage.css'

const PAGE_LIMIT = 10
const PREVIEW_MAX_LENGTH = 140

function formatDateTime(isoString) {
  if (!isoString) return ''
  return new Date(isoString).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatPreview(text) {
  if (!text) return ''
  if (text.length <= PREVIEW_MAX_LENGTH) return text
  return text.slice(0, PREVIEW_MAX_LENGTH).trimEnd() + '...'
}

export default function MessagesPage() {
  const { currentUserId } = useCurrentUser()
  const [page, setPage] = useState(1)

  const { data, loading, error, reload } = useAsync(
    () => getConversations(currentUserId, { page, limit: PAGE_LIMIT }),
    [currentUserId, page]
  )

  function handlePageChange(nextPage) {
    setPage(nextPage)
    window.scrollTo(0, 0)
  }

  const conversations = data ? data.data : []
  const pagination = data ? data.pagination : null

  let content = null
  if (error) {
    content = <ErrorMessage error={error} onRetry={reload} />
  } else if (loading && !data) {
    content = <Loading text="Loading conversations..." />
  } else if (conversations.length === 0) {
    if (page > 1) {
      content = (
        <EmptyState title="No conversations on this page">
          <p>Return to the first page to see your latest conversations.</p>
          <button
            type="button"
            className="messages-page__empty-btn"
            onClick={() => handlePageChange(1)}
          >
            Go to page 1
          </button>
        </EmptyState>
      )
    } else {
      content = (
        <EmptyState title="No messages yet">
          <p>
            Conversations appear here once a message has been sent about a resource
            or a rental.
          </p>
          <div className="messages-page__empty-links">
            <Link to="/" className="messages-page__empty-link">
              Browse resources
            </Link>
            <Link
              to="/transactions"
              className="messages-page__empty-link messages-page__empty-link--secondary"
            >
              View rentals
            </Link>
          </div>
        </EmptyState>
      )
    }
  } else {
    const totalItems = pagination ? pagination.totalItems : conversations.length
    const totalPages = pagination ? pagination.totalPages : 1
    const currentPage = pagination ? pagination.page : page
    const pageLimit = pagination ? pagination.limit : conversations.length
    const rangeStart = (currentPage - 1) * pageLimit + 1
    const rangeEnd = rangeStart + conversations.length - 1

    content = (
      <>
        <p className="messages-page__summary">
          Showing {rangeStart}-{rangeEnd} of {totalItems}{' '}
          {totalItems === 1 ? 'conversation' : 'conversations'}
          {totalPages > 1 ? ' (Page ' + currentPage + ' of ' + totalPages + ')' : ''}
        </p>

        <ul className="messages-page__list">
          {conversations.map((conversation) => {
            const otherUser = conversation.otherUser || {}
            const otherName = otherUser.name || 'Unknown user'
            const hasUnread = conversation.unreadCount > 0
            const isRentalTopic = Boolean(conversation.transactionId)
            const lastMessage = conversation.lastMessage
            const lastSenderLabel = lastMessage
              ? lastMessage.senderId === currentUserId
                ? 'You'
                : otherName
              : null
            const topicUrl = isRentalTopic
              ? '/transactions/' + conversation.transactionId
              : '/listings/' + conversation.listingId
            const topicLinkLabel = isRentalTopic ? 'View rental' : 'View listing'

            return (
              <li key={conversation.id} className="messages-page__item">
                <article
                  className={
                    hasUnread
                      ? 'messages-page__card messages-page__card--unread'
                      : 'messages-page__card'
                  }
                >
                  <div className="messages-page__card-header">
                    <div className="messages-page__title-group">
                      <h2 className="messages-page__card-title">
                        <Link
                          to={'/messages/' + conversation.id}
                          className="messages-page__card-link"
                        >
                          {otherName}
                        </Link>
                      </h2>
                      <p className="messages-page__topic">
                        <span
                          className={
                            isRentalTopic
                              ? 'messages-page__topic-badge messages-page__topic-badge--rental'
                              : 'messages-page__topic-badge'
                          }
                        >
                          {isRentalTopic ? 'Rental' : 'Listing'}
                        </span>
                        <span className="messages-page__listing-title">
                          {conversation.listingTitle}
                        </span>
                      </p>
                    </div>

                    <div className="messages-page__status">
                      {hasUnread && (
                        <span className="messages-page__unread-badge">
                          {conversation.unreadCount} unread
                        </span>
                      )}
                      <span className="messages-page__time">
                        {formatDateTime(conversation.updatedAt)}
                      </span>
                    </div>
                  </div>

                  {lastMessage ? (
                    <p className="messages-page__preview">
                      <span className="messages-page__preview-sender">
                        {lastSenderLabel}:{' '}
                      </span>
                      {formatPreview(lastMessage.text)}
                    </p>
                  ) : (
                    <p className="messages-page__preview messages-page__preview--empty">
                      No messages yet.
                    </p>
                  )}

                  <div className="messages-page__card-footer">
                    <Link to={topicUrl} className="messages-page__topic-link">
                      {topicLinkLabel}
                    </Link>
                    <Link
                      to={'/messages/' + conversation.id}
                      className="messages-page__open-link"
                    >
                      Open conversation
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
    <section className="messages-page">
      <header className="messages-page__header">
        <div className="messages-page__header-text">
          <h1 className="messages-page__title">Messages</h1>
          <p className="messages-page__subtitle">
            Your conversations with other campus members about listings and rentals.
          </p>
        </div>
        <button
          type="button"
          className="messages-page__refresh-btn"
          onClick={reload}
          disabled={loading}
        >
          {loading && data ? 'Refreshing...' : 'Refresh'}
        </button>
      </header>

      {content}
    </section>
  )
}
