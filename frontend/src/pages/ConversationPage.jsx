import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  getConversation,
  getMessages,
  markConversationRead,
} from '../api/messages.js'
import { useAsync } from '../hooks/useAsync.js'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import MessageForm from '../components/MessageForm.jsx'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import './ConversationPage.css'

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

export default function ConversationPage() {
  const { id } = useParams()
  const { currentUserId } = useCurrentUser()
  const [readError, setReadError] = useState(null)

  const conversationRequest = useAsync(
    () => getConversation(currentUserId, id),
    [currentUserId, id]
  )
  const conversation = conversationRequest.data
  const conversationId = conversation ? conversation.id : null
  const unreadCount = conversation ? conversation.unreadCount : 0

  // Load messages only after conversation access succeeds so 403/404 does not fire a second error
  const messagesRequest = useAsync(
    () => (conversation ? getMessages(currentUserId, id) : Promise.resolve(null)),
    [currentUserId, id, Boolean(conversation)]
  )

  // Mark unread messages from the other participant as read once the conversation loads
  useEffect(() => {
    if (!conversationId || unreadCount <= 0) return undefined

    let ignore = false

    markConversationRead(currentUserId, conversationId)
      .then(() => {
        if (ignore) return
        setReadError(null)
        window.dispatchEvent(new Event('cs:messages-read'))
        conversationRequest.reload()
        messagesRequest.reload()
      })
      .catch((error) => {
        if (!ignore) {
          setReadError({ id: conversationId, error })
        }
      })

    return () => {
      ignore = true
    }
    // Reload callbacks are recreated each render; only mark read when unreadCount > 0
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId, conversationId, unreadCount])

  function handleRefresh() {
    setReadError(null)
    conversationRequest.reload()
    messagesRequest.reload()
  }

  function handleMessageSent() {
    messagesRequest.reload()
    conversationRequest.reload()
  }

  if (conversationRequest.loading && !conversation) {
    return <Loading text="Loading conversation..." />
  }

  if (conversationRequest.error) {
    if (conversationRequest.error.status === 404) {
      return <NotFoundPage message="This conversation does not exist." />
    }
    if (conversationRequest.error.status === 403) {
      return (
        <section className="conversation-page">
          <nav className="conversation-page__breadcrumb" aria-label="Breadcrumb">
            <Link to="/messages" className="conversation-page__back-link">
              &lt;- Back to Messages
            </Link>
          </nav>
          <EmptyState title="Access restricted">
            <p>
              You can only view conversations where your current account is a
              participant.
            </p>
            <Link to="/messages" className="conversation-page__empty-link">
              Back to Messages
            </Link>
          </EmptyState>
        </section>
      )
    }
    return (
      <ErrorMessage
        error={conversationRequest.error}
        onRetry={conversationRequest.reload}
      />
    )
  }

  if (!conversation) {
    return (
      <EmptyState title="Conversation unavailable">
        <p>No conversation data was returned.</p>
      </EmptyState>
    )
  }

  const otherUser = conversation.otherUser || {}
  const otherName = otherUser.name || 'Unknown user'
  const isRentalTopic = Boolean(conversation.transactionId)
  const topicUrl = isRentalTopic
    ? '/transactions/' + conversation.transactionId
    : '/listings/' + conversation.listingId
  const topicLinkLabel = isRentalTopic ? 'View rental' : 'View listing'
  const messages = messagesRequest.data || []
  const isRefreshing = conversationRequest.loading || messagesRequest.loading
  const activeReadError =
    readError && readError.id === conversation.id ? readError.error : null

  return (
    <article className="conversation-page">
      <nav className="conversation-page__breadcrumb" aria-label="Breadcrumb">
        <Link to="/messages" className="conversation-page__back-link">
          &lt;- Back to Messages
        </Link>
      </nav>

      <header className="conversation-page__header">
        <div className="conversation-page__header-info">
          <p className="conversation-page__topic">
            <span
              className={
                isRentalTopic
                  ? 'conversation-page__topic-badge conversation-page__topic-badge--rental'
                  : 'conversation-page__topic-badge'
              }
            >
              {isRentalTopic ? 'Rental' : 'Listing'}
            </span>
            <span className="conversation-page__listing-title">
              {conversation.listingTitle}
            </span>
          </p>
          <h1 className="conversation-page__title">
            {otherUser.id ? (
              <Link
                to={'/users/' + otherUser.id}
                className="conversation-page__user-link"
              >
                {otherName}
              </Link>
            ) : (
              otherName
            )}
          </h1>
        </div>

        <div className="conversation-page__header-actions">
          <Link to={topicUrl} className="conversation-page__topic-link">
            {topicLinkLabel}
          </Link>
          <button
            type="button"
            className="conversation-page__refresh-btn"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            {isRefreshing && messagesRequest.data ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </header>

      {activeReadError && (
        <ErrorMessage error={activeReadError} onRetry={handleRefresh} />
      )}

      <section
        className="conversation-page__thread-card"
        aria-labelledby="conversation-messages-heading"
      >
        <h2
          id="conversation-messages-heading"
          className="conversation-page__section-title"
        >
          Messages
        </h2>

        {messagesRequest.loading && !messagesRequest.data && (
          <Loading text="Loading messages..." />
        )}

        {messagesRequest.error && (
          <ErrorMessage
            error={messagesRequest.error}
            onRetry={messagesRequest.reload}
          />
        )}

        {!messagesRequest.loading &&
          !messagesRequest.error &&
          messages.length === 0 && (
            <EmptyState title="No messages yet">
              <p>Send the first message below to start the conversation.</p>
            </EmptyState>
          )}

        {!messagesRequest.error && messages.length > 0 && (
          <ol className="conversation-page__messages">
            {messages.map((message) => {
              const isOwn = message.senderId === currentUserId
              const senderName = isOwn ? 'You' : otherName

              return (
                <li
                  key={message.id}
                  className={
                    isOwn
                      ? 'conversation-page__message conversation-page__message--own'
                      : 'conversation-page__message conversation-page__message--other'
                  }
                >
                  <div className="conversation-page__message-meta">
                    <span className="conversation-page__message-sender">
                      {senderName}
                    </span>
                    <span className="conversation-page__message-time">
                      {formatDateTime(message.createdAt)}
                    </span>
                  </div>
                  <p className="conversation-page__message-text">{message.text}</p>
                  {isOwn && (
                    <p className="conversation-page__read-status">
                      {message.readAt ? 'Read' : 'Sent'}
                    </p>
                  )}
                </li>
              )
            })}
          </ol>
        )}
      </section>

      <section
        className="conversation-page__composer-card"
        aria-labelledby="conversation-reply-heading"
      >
        <h2
          id="conversation-reply-heading"
          className="conversation-page__section-title"
        >
          Reply
        </h2>
        <MessageForm
          key={conversation.id}
          conversationId={conversation.id}
          currentUserId={currentUserId}
          onSent={handleMessageSent}
        />
      </section>
    </article>
  )
}
