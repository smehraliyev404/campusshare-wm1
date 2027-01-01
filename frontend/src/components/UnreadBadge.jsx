import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { getUnreadCount } from '../api/messages.js'
import { useAsync } from '../hooks/useAsync.js'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import './UnreadBadge.css'

const MESSAGES_READ_EVENT = 'cs:messages-read'

export default function UnreadBadge() {
  const { currentUserId } = useCurrentUser()
  const { pathname } = useLocation()

  const { data, error, reload } = useAsync(
    () =>
      currentUserId
        ? getUnreadCount(currentUserId)
        : Promise.resolve({ unreadCount: 0 }),
    [currentUserId, pathname]
  )

  useEffect(() => {
    function handleMessagesRead() {
      reload()
    }

    window.addEventListener(MESSAGES_READ_EVENT, handleMessagesRead)
    return () => {
      window.removeEventListener(MESSAGES_READ_EVENT, handleMessagesRead)
    }
    // reload only increments a counter via functional state update
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (error || !data || !data.unreadCount || data.unreadCount <= 0) {
    return null
  }

  return (
    <span className="unread-badge" aria-label={data.unreadCount + ' unread'}>
      {data.unreadCount}
    </span>
  )
}
