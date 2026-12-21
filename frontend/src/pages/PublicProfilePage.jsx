import { Link, useParams } from 'react-router-dom'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import { useAsync } from '../hooks/useAsync.js'
import { getUser } from '../api/users.js'
import { getListings } from '../api/listings.js'
import { formatAZN } from '../utils/money.js'
import { formatDate } from '../utils/dates.js'
import { resolveImageUrl } from '../utils/images.js'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import './PublicProfilePage.css'

// "Aylin Mammadova" -> "AM", shown when the user has no avatar
function initials(name) {
  return name
    .split(' ')
    .filter((part) => part !== '')
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

export default function PublicProfilePage() {
  const { id } = useParams()
  const { currentUserId } = useCurrentUser()

  const userRequest = useAsync(() => getUser(id), [id])
  // only active listings: inactive and archived ones can't be requested (the backend's default status filter)
  const listingsRequest = useAsync(() => getListings({ providerId: id, limit: 100 }), [id])

  if (userRequest.error && userRequest.error.status === 404) {
    return <NotFoundPage message="This user does not exist." />
  }
  if (userRequest.error) {
    return <ErrorMessage error={userRequest.error} onRetry={userRequest.reload} />
  }
  if (userRequest.loading || !userRequest.data) {
    return <Loading text="Loading profile..." />
  }

  const user = userRequest.data
  const attributes = user.attributes || {}
  const avatarUrl = resolveImageUrl(user.avatarUrl)
  const isProvider = user.roles.includes('provider')
  const isMe = user.id === currentUserId

  let listingsContent
  if (listingsRequest.error) {
    listingsContent = <ErrorMessage error={listingsRequest.error} onRetry={listingsRequest.reload} />
  } else if (listingsRequest.loading || !listingsRequest.data) {
    listingsContent = <Loading text="Loading listings..." />
  } else if (listingsRequest.data.data.length === 0) {
    listingsContent = (
      <EmptyState title="No active listings">
        {isProvider ? user.name + " isn't offering anything right now." : user.name + ' only borrows, they have no listings.'}
      </EmptyState>
    )
  } else {
    listingsContent = (
      <ul className="public-profile__listings">
        {listingsRequest.data.data.map((listing) => (
          <li key={listing.id} className="public-profile__listing">
            <Link to={'/listings/' + listing.id} className="public-profile__listing-title">
              {listing.title}
            </Link>
            <span className="public-profile__listing-price">
              {listing.price === 0 ? 'Free' : formatAZN(listing.price) + ' / day'}
            </span>
            <span className="public-profile__listing-meta">
              {listing.attributes.condition}, collect at {listing.attributes.collectionLocation}
            </span>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section className="public-profile">
      <header className="public-profile__header">
        {avatarUrl ? (
          <img src={avatarUrl} alt={user.name} className="public-profile__avatar" />
        ) : (
          <div className="public-profile__avatar public-profile__avatar--initials" aria-hidden="true">
            {initials(user.name)}
          </div>
        )}
        <div>
          <h1 className="public-profile__name">{user.name}</h1>
          <p className="public-profile__roles">{user.roles.join(', ')}</p>
          {isMe && (
            <p className="public-profile__me">
              This is how others see you. <Link to="/profile">Edit your profile</Link>
            </p>
          )}
        </div>
      </header>

      {user.bio && <p className="public-profile__bio">{user.bio}</p>}

      <dl className="public-profile__details">
        {user.location && (
          <div>
            <dt>Location</dt>
            <dd>{user.location}</dd>
          </div>
        )}
        {attributes.universityAffiliation && (
          <div>
            <dt>University</dt>
            <dd>{attributes.universityAffiliation}</dd>
          </div>
        )}
        {attributes.communityMembership && (
          <div>
            <dt>Community or club</dt>
            <dd>{attributes.communityMembership}</dd>
          </div>
        )}
        {attributes.collectionLocation && (
          <div>
            <dt>Usual collection place</dt>
            <dd>{attributes.collectionLocation}</dd>
          </div>
        )}
        <div>
          <dt>Member since</dt>
          <dd>{formatDate(user.createdAt)}</dd>
        </div>
      </dl>

      <h2>Listings</h2>
      {listingsContent}
    </section>
  )
}
