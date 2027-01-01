import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getListing } from '../api/listings.js'
import { getUser } from '../api/users.js'
import { getCategories } from '../api/categories.js'
import { getAvailability } from '../api/availability.js'
import { getAllReviews } from '../api/reviews.js'
import { startConversation } from '../api/messages.js'
import { useAsync } from '../hooks/useAsync.js'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import FavouriteButton from '../components/FavouriteButton.jsx'
import RatingSummary from '../components/RatingSummary.jsx'
import ReviewList from '../components/ReviewList.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import { formatAZN } from '../utils/money.js'
import { formatDate } from '../utils/dates.js'
import './ListingDetailsPage.css'

const API_ORIGIN = import.meta.env.VITE_API_URL || 'http://127.0.0.1:3001'

// Seeded images come from Express at /images/... on the backend port
function resolveImageUrl(path) {
  if (!path) return null
  return path.startsWith('/') ? API_ORIGIN + path : path
}

function formatCondition(condition) {
  if (!condition) return 'Not specified'
  return condition.charAt(0).toUpperCase() + condition.slice(1)
}

function getPeriodStatus(period, listingStatus) {
  if (period.status === 'inactive') {
    return { label: 'Inactive', tone: 'muted' }
  }
  if (period.expired) {
    return { label: 'Expired', tone: 'muted' }
  }
  if (listingStatus === 'archived') {
    return { label: 'Archived', tone: 'muted' }
  }
  if (listingStatus === 'inactive') {
    return { label: 'Paused', tone: 'muted' }
  }
  if (period.availableQuantity <= 0) {
    return { label: 'Fully booked', tone: 'danger' }
  }
  return { label: 'Available', tone: 'available' }
}

function getStatusBanner(listing, periods, availabilityLoaded) {
  if (listing.status === 'archived') {
    return {
      tone: 'danger',
      title: 'This listing is archived',
      text: 'It is kept for historical reference only and can no longer be edited or requested.',
    }
  }
  if (listing.status === 'inactive') {
    return {
      tone: 'muted',
      title: 'This listing is currently inactive',
      text: 'The provider has paused this resource, so new rental requests cannot be submitted.',
    }
  }
  if (listing.status === 'active' && !listing.requestable) {
    let text = 'This resource is not currently available for new rental requests.'
    if (listing.expired) {
      text = 'All availability periods for this resource have expired.'
    } else if (
      availabilityLoaded &&
      (periods.length === 0 || periods.every((period) => period.status === 'inactive'))
    ) {
      text = 'There are no open availability periods for this resource right now.'
    } else if (availabilityLoaded && listing.availableQuantity <= 0) {
      text = 'All units are currently booked across open availability periods.'
    }
    return {
      tone: 'muted',
      title: 'Currently unavailable',
      text,
    }
  }
  return null
}

function getAvailabilitySummary(listing) {
  if (listing.status === 'archived') {
    return 'Archived — not available for rental'
  }
  if (listing.status === 'inactive') {
    return 'Inactive — paused by provider'
  }
  const unitLabel = listing.quantity === 1 ? 'unit' : 'units'
  return listing.availableQuantity + ' of ' + listing.quantity + ' ' + unitLabel + ' currently available'
}

function getActionNotice(listing, isOwner, isConsumer) {
  if (isOwner && listing.status === 'archived') {
    return 'This is your archived listing. Archived listings cannot be edited or requested.'
  }
  if (isOwner) {
    return 'This is your listing, so you cannot request it yourself.'
  }
  if (listing.status === 'archived') {
    return 'Requests are disabled because this listing is archived.'
  }
  if (listing.status === 'inactive') {
    return 'Requests are disabled while this listing is inactive.'
  }
  if (!listing.requestable) {
    return 'Requests are currently unavailable for this listing.'
  }
  if (!isConsumer) {
    return 'Your current account does not have the consumer role needed to request rentals.'
  }
  return null
}

export default function ListingDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { currentUser, currentUserId, users } = useCurrentUser()
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)
  const [startingMessage, setStartingMessage] = useState(false)
  const [messageError, setMessageError] = useState(null)

  const listingRequest = useAsync(() => getListing(id), [id])
  const listing = listingRequest.data
  const providerId = listing ? listing.providerId : null

  const providerRequest = useAsync(
    () => (providerId ? getUser(providerId) : Promise.resolve(null)),
    [providerId]
  )
  const categoriesRequest = useAsync(getCategories, [])
  const availabilityRequest = useAsync(
    () => (listing ? getAvailability(id) : Promise.resolve(null)),
    [id, Boolean(listing)]
  )
  const reviewsRequest = useAsync(
    () => (listing ? getAllReviews({ listingId: id }) : Promise.resolve(null)),
    [id, Boolean(listing)]
  )

  if (listingRequest.loading) {
    return <Loading text="Loading listing…" />
  }

  if (listingRequest.error) {
    if (listingRequest.error.status === 404) {
      return <NotFoundPage message="This listing does not exist." />
    }
    return <ErrorMessage error={listingRequest.error} onRetry={listingRequest.reload} />
  }

  if (!listing) {
    return <EmptyState title="Listing unavailable">No listing data was returned.</EmptyState>
  }

  const categories = categoriesRequest.data || []
  const category = categories.find((item) => item.id === listing.categoryId)
  const attributes = listing.attributes || {}
  const images = (listing.images || []).map(resolveImageUrl).filter(Boolean)
  const activeImageIndex = selectedImageIndex < images.length ? selectedImageIndex : 0
  const activeImage = images[activeImageIndex] || null

  const priceLabel = listing.price === 0 ? 'Free' : formatAZN(listing.price) + ' / day'
  const maxDaysLabel =
    attributes.maxRentalDays === 1 ? '1 day' : attributes.maxRentalDays + ' days'

  const isOwner = currentUserId === listing.providerId
  const isConsumer = currentUser ? currentUser.roles.includes('consumer') : false
  const canRequest =
    !isOwner && isConsumer && listing.status === 'active' && Boolean(listing.requestable)
  const canMessageProvider = !isOwner && isConsumer && listing.status === 'active'
  const activeMessageError =
    messageError && messageError.listingId === listing.id ? messageError.error : null

  async function handleMessageProvider() {
    if (startingMessage) return
    setStartingMessage(true)
    setMessageError(null)
    try {
      const conversation = await startConversation(currentUserId, {
        listingId: listing.id,
      })
      navigate('/messages/' + conversation.id)
    } catch (error) {
      setMessageError({ listingId: listing.id, error })
    } finally {
      setStartingMessage(false)
    }
  }

  const periods = availabilityRequest.data
    ? [...availabilityRequest.data].sort((a, b) => a.startDate.localeCompare(b.startDate))
    : []
  const availabilityLoaded = !availabilityRequest.loading && !availabilityRequest.error
  const statusBanner = getStatusBanner(listing, periods, availabilityLoaded)
  const availabilitySummary = getAvailabilitySummary(listing)
  const actionNotice = canRequest ? null : getActionNotice(listing, isOwner, isConsumer)
  const canManageAvailability = isOwner && listing.status !== 'archived'

  const reviews = reviewsRequest.data || []
  const authorNames = {}
  for (const user of users) {
    authorNames[user.id] = user.name
  }

  const provider = providerRequest.data

  return (
    <article className="listing-details">
      <nav className="listing-details__breadcrumb" aria-label="Breadcrumb">
        <Link to="/" className="listing-details__back-link">
          ← Back to Discover
        </Link>
      </nav>

      <header className="listing-details__header">
        <div className="listing-details__title-group">
          <div className="listing-details__badges">
            {category && <span className="listing-details__badge">{category.name}</span>}
            <span
              className={
                'listing-details__badge listing-details__badge--' + listing.status
              }
            >
              {formatCondition(listing.status)}
            </span>
          </div>
          <h1 className="listing-details__title">{listing.title}</h1>
        </div>
        <div className="listing-details__header-aside">
          <p className="listing-details__price">{priceLabel}</p>
          <FavouriteButton listingId={listing.id} />
        </div>
      </header>

      {statusBanner && (
        <div
          className={
            'listing-details__banner listing-details__banner--' + statusBanner.tone
          }
          role="status"
        >
          <p className="listing-details__banner-title">{statusBanner.title}</p>
          <p className="listing-details__banner-text">{statusBanner.text}</p>
        </div>
      )}

      <div className="listing-details__top">
        <div className="listing-details__media">
          {activeImage ? (
            <img
              src={activeImage}
              alt={listing.title}
              className="listing-details__image"
            />
          ) : (
            <div className="listing-details__image-fallback">No image available</div>
          )}

          {images.length > 1 && (
            <div className="listing-details__thumbs">
              {images.map((src, index) => (
                <button
                  key={src}
                  type="button"
                  className={
                    index === activeImageIndex
                      ? 'listing-details__thumb listing-details__thumb--active'
                      : 'listing-details__thumb'
                  }
                  onClick={() => setSelectedImageIndex(index)}
                  aria-label={'View photo ' + (index + 1)}
                >
                  <img
                    src={src}
                    alt={listing.title + ' thumbnail ' + (index + 1)}
                    className="listing-details__thumb-img"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <aside className="listing-details__sidebar">
          <section className="listing-details__card">
            <h2 className="listing-details__card-title">Rental summary</h2>
            <p className="listing-details__availability-line">{availabilitySummary}</p>
            <p className="listing-details__meta-note">
              Collection at <strong>{attributes.collectionLocation || 'Not specified'}</strong>
            </p>
            <div className="listing-details__actions">
              {canRequest ? (
                <Link
                  to={'/listings/' + listing.id + '/request'}
                  className="listing-details__request-btn"
                >
                  Request rental
                </Link>
              ) : (
                <>
                  {actionNotice && (
                    <p className="listing-details__action-note">{actionNotice}</p>
                  )}
                  {canManageAvailability && (
                    <Link
                      to={'/my-listings/' + listing.id + '/availability'}
                      className="listing-details__secondary-btn"
                    >
                      Manage availability
                    </Link>
                  )}
                </>
              )}
            </div>
          </section>

          <section className="listing-details__card">
            <h2 className="listing-details__card-title">Provider</h2>
            {providerRequest.loading && <Loading text="Loading provider…" />}
            {providerRequest.error && (
              <ErrorMessage
                error={providerRequest.error}
                onRetry={providerRequest.reload}
              />
            )}
            {provider && (
              <div className="listing-details__provider">
                <p className="listing-details__provider-name">
                  <Link
                    to={'/users/' + provider.id}
                    className="listing-details__provider-link"
                  >
                    {provider.name}
                  </Link>
                </p>
                {provider.attributes && provider.attributes.universityAffiliation && (
                  <p className="listing-details__provider-meta">
                    {provider.attributes.universityAffiliation}
                  </p>
                )}
                {provider.location && (
                  <p className="listing-details__provider-meta">{provider.location}</p>
                )}
              </div>
            )}
            {canMessageProvider && (
              <div className="listing-details__provider-actions">
                <button
                  type="button"
                  className="listing-details__message-btn"
                  onClick={handleMessageProvider}
                  disabled={startingMessage}
                >
                  {startingMessage ? 'Opening chat...' : 'Message provider'}
                </button>
                {activeMessageError && <ErrorMessage error={activeMessageError} />}
              </div>
            )}
          </section>
        </aside>
      </div>

      <section className="listing-details__section">
        <h2 className="listing-details__section-title">About this resource</h2>
        <p className="listing-details__description">{listing.description}</p>

        <dl className="listing-details__attributes">
          <div className="listing-details__attribute">
            <dt>Condition</dt>
            <dd>{formatCondition(attributes.condition)}</dd>
          </div>
          <div className="listing-details__attribute">
            <dt>Maximum rental duration</dt>
            <dd>{attributes.maxRentalDays ? maxDaysLabel : 'Not specified'}</dd>
          </div>
          <div className="listing-details__attribute">
            <dt>Collection location</dt>
            <dd>{attributes.collectionLocation || 'Not specified'}</dd>
          </div>
          <div className="listing-details__attribute">
            <dt>Total units</dt>
            <dd>{listing.quantity}</dd>
          </div>
          <div className="listing-details__attribute listing-details__attribute--wide">
            <dt>Restrictions</dt>
            <dd>{attributes.restrictions || 'None specified'}</dd>
          </div>
        </dl>
      </section>

      <section className="listing-details__section">
        <h2 className="listing-details__section-title">Availability periods</h2>

        {availabilityRequest.loading && <Loading text="Loading availability…" />}

        {availabilityRequest.error && (
          <ErrorMessage
            error={availabilityRequest.error}
            onRetry={availabilityRequest.reload}
          />
        )}

        {!availabilityRequest.loading &&
          !availabilityRequest.error &&
          periods.length === 0 && (
            <EmptyState title="No availability periods">
              The provider has not published any rental periods for this resource yet.
            </EmptyState>
          )}

        {!availabilityRequest.loading &&
          !availabilityRequest.error &&
          periods.length > 0 && (
            <ul className="listing-details__periods">
              {periods.map((period) => {
                const statusInfo = getPeriodStatus(period, listing.status)
                const unitLabel = period.capacity === 1 ? 'unit' : 'units'
                const capacityText =
                  statusInfo.label === 'Available'
                    ? period.availableQuantity +
                      ' of ' +
                      period.capacity +
                      ' ' +
                      unitLabel +
                      ' available'
                    : period.capacity + ' ' + unitLabel
                return (
                  <li key={period.id} className="listing-details__period">
                    <div className="listing-details__period-main">
                      <p className="listing-details__period-dates">
                        {formatDate(period.startDate)} – {formatDate(period.endDate)}
                      </p>
                      <p className="listing-details__period-capacity">{capacityText}</p>
                      {period.overdue && (
                        <p className="listing-details__period-warning">
                          Includes overdue unreturned items.
                        </p>
                      )}
                      {period.commitmentConflict && (
                        <p className="listing-details__period-warning">
                          Confirmed bookings exceed period capacity.
                        </p>
                      )}
                    </div>
                    <span
                      className={
                        'listing-details__period-status listing-details__period-status--' +
                        statusInfo.tone
                      }
                    >
                      {statusInfo.label}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
      </section>

      <section className="listing-details__section">
        <h2 className="listing-details__section-title">Reviews</h2>

        {reviewsRequest.loading && <Loading text="Loading reviews…" />}

        {reviewsRequest.error && (
          <ErrorMessage
            error={reviewsRequest.error}
            onRetry={reviewsRequest.reload}
          />
        )}

        {!reviewsRequest.loading && !reviewsRequest.error && (
          <div className="listing-details__reviews">
            <RatingSummary reviews={reviews} />
            <ReviewList reviews={reviews} authorNames={authorNames} />
          </div>
        )}
      </section>
    </article>
  )
}
