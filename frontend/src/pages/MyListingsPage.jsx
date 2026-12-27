import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import { useAsync } from '../hooks/useAsync.js'
import { getListings } from '../api/listings.js'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import MyListingRow from '../components/MyListingRow.jsx'
import './MyListingsPage.css'

const TABS = [
  { status: 'active', label: 'Active' },
  { status: 'inactive', label: 'Inactive' },
  { status: 'archived', label: 'Archived' },
]

export default function MyListingsPage() {
  const { currentUser, currentUserId } = useCurrentUser()
  const [status, setStatus] = useState('active')
  const [message, setMessage] = useState('')

  const isProvider = currentUser.roles.includes('provider')

  // the API returns one status at a time, so every tab is its own request.
  // a consumer has no listings, so nothing is requested for them
  const { data, error, reload } = useAsync(
    () =>
      isProvider
        ? getListings({ providerId: currentUserId, status, limit: 100 })
        : Promise.resolve(null),
    [currentUserId, status]
  )

  function handleTab(nextStatus) {
    setStatus(nextStatus)
    setMessage('')
  }

  function handleChanged(text) {
    setMessage(text)
    reload()
  }

  if (!isProvider) {
    return (
      <section>
        <h1>My listings</h1>
        <EmptyState title="This account is not a provider">
          Only users with the provider role can offer resources. Pick another user in the header.
        </EmptyState>
      </section>
    )
  }

  let content
  if (error) {
    content = <ErrorMessage error={error} onRetry={reload} />
  } else if (!data) {
    content = <Loading text="Loading your listings..." />
  } else if (data.data.length === 0) {
    content = <EmptyState title={'No ' + status + ' listings'} />
  } else {
    content = (
      <ul className="my-listings__list">
        {data.data.map((listing) => (
          <MyListingRow
            key={listing.id}
            listing={listing}
            userId={currentUserId}
            onChanged={handleChanged}
          />
        ))}
      </ul>
    )
  }

  return (
    <section className="my-listings">
      <header className="my-listings__header">
        <h1>My listings</h1>
        <Link to="/my-listings/new" className="my-listings__add">
          Add listing
        </Link>
      </header>

      <div className="my-listings__tabs">
        {TABS.map((tab) => (
          <button
            key={tab.status}
            type="button"
            className={
              tab.status === status ? 'my-listings__tab my-listings__tab--selected' : 'my-listings__tab'
            }
            aria-pressed={tab.status === status}
            onClick={() => handleTab(tab.status)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {message && (
        <p className="my-listings__message" role="status">
          {message}
        </p>
      )}
      {content}
    </section>
  )
}
