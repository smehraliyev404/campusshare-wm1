import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  createAvailability,
  getAvailability,
  updateAvailability,
} from '../api/availability.js'
import { getListing } from '../api/listings.js'
import { useAsync } from '../hooks/useAsync.js'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import { formatAZN } from '../utils/money.js'
import AvailabilityForm from '../components/AvailabilityForm.jsx'
import AvailabilityList from '../components/AvailabilityList.jsx'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import './AvailabilityPage.css'

function formatStatus(status) {
  if (!status) return ''
  return status.charAt(0).toUpperCase() + status.slice(1)
}

export default function AvailabilityPage() {
  const { id } = useParams()
  const { currentUser, currentUserId } = useCurrentUser()

  const listingRequest = useAsync(() => getListing(id), [id])
  const availabilityRequest = useAsync(() => getAvailability(id), [id])

  const [editingPeriod, setEditingPeriod] = useState(null)
  const [formResetCount, setFormResetCount] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState(null)
  const [successMessage, setSuccessMessage] = useState('')

  function handleRetry() {
    if (listingRequest.error || !listingRequest.data) {
      listingRequest.reload()
    }
    if (availabilityRequest.error || !availabilityRequest.data) {
      availabilityRequest.reload()
    }
  }

  function handleStartEdit(period) {
    setEditingPeriod(period)
    setFormError(null)
    setSuccessMessage('')
    window.scrollTo(0, 0)
  }

  function handleCancelEdit() {
    setEditingPeriod(null)
    setFormError(null)
  }

  async function handleFormSubmit(body) {
    setSubmitting(true)
    setFormError(null)
    setSuccessMessage('')

    try {
      if (editingPeriod) {
        await updateAvailability(currentUserId, editingPeriod.id, body)
        setEditingPeriod(null)
        setSuccessMessage('Availability period updated.')
      } else {
        await createAvailability(currentUserId, id, body)
        setFormResetCount((count) => count + 1)
        setSuccessMessage('Availability period added.')
      }
      availabilityRequest.reload()
      listingRequest.reload()
    } catch (error) {
      setFormError(error)
    } finally {
      setSubmitting(false)
    }
  }

  if (listingRequest.error && listingRequest.error.status === 404) {
    return <NotFoundPage message="This listing does not exist." />
  }

  const pageError = listingRequest.error || availabilityRequest.error
  if (pageError) {
    return (
      <section className="availability-page">
        <h1 className="availability-page__title">Manage availability</h1>
        <ErrorMessage error={pageError} onRetry={handleRetry} />
      </section>
    )
  }

  if (listingRequest.loading || availabilityRequest.loading || !listingRequest.data) {
    return (
      <section className="availability-page">
        <h1 className="availability-page__title">Manage availability</h1>
        <Loading text="Loading availability periods..." />
      </section>
    )
  }

  const listing = listingRequest.data
  const periods = availabilityRequest.data || []
  const isOwner = listing.providerId === currentUser.id
  const isProvider = currentUser.roles.includes('provider')

  if (!isOwner) {
    return (
      <section className="availability-page">
        <h1 className="availability-page__title">Manage availability</h1>
        <div className="availability-page__notice availability-page__notice--danger" role="alert">
          <p>You can only manage availability for your own listings.</p>
          <div className="availability-page__links">
            <Link to={'/listings/' + listing.id}>View listing details</Link>
            {isProvider && <Link to="/my-listings">Back to My listings</Link>}
          </div>
        </div>
      </section>
    )
  }

  const isArchived = listing.status === 'archived'
  const isInactive = listing.status === 'inactive'
  const attributes = listing.attributes || {}
  const priceLabel = listing.price === 0 ? 'Free' : formatAZN(listing.price) + ' / day'
  const maxDays = attributes.maxRentalDays

  return (
    <section className="availability-page">
      <nav className="availability-page__breadcrumbs" aria-label="Listing navigation">
        <Link to="/my-listings">Back to My listings</Link>
        <Link to={'/listings/' + listing.id}>View listing details</Link>
      </nav>

      <header className="availability-page__header">
        <div className="availability-page__heading-row">
          <h1 className="availability-page__title">Manage availability</h1>
          <span
            className={
              listing.status === 'active'
                ? 'availability-page__status availability-page__status--active'
                : 'availability-page__status'
            }
          >
            {formatStatus(listing.status)}
          </span>
        </div>
        <p className="availability-page__listing-title">{listing.title}</p>
        <p className="availability-page__summary">
          {priceLabel} - Listing quantity: {listing.quantity}
          {maxDays ? ' - Max rental: ' + maxDays + (maxDays === 1 ? ' day' : ' days') : ''}
        </p>
      </header>

      {isArchived && (
        <p className="availability-page__notice">
          This listing is archived. Availability periods are read-only.
        </p>
      )}

      {isInactive && (
        <p className="availability-page__notice">
          This listing is inactive. Periods cannot be requested until you reactivate the listing.
        </p>
      )}

      {(listing.overdue || listing.commitmentConflict) && (
        <p className="availability-page__notice availability-page__notice--danger" role="alert">
          {listing.overdue
            ? 'This listing has an overdue unreturned rental that reduces current availability.'
            : 'This listing has a capacity conflict across its committed rentals.'}
        </p>
      )}

      {successMessage && (
        <p className="availability-page__notice availability-page__notice--success" role="status">
          {successMessage}
        </p>
      )}

      {!isArchived && (
        <AvailabilityForm
          key={editingPeriod ? editingPeriod.id : 'new-' + formResetCount}
          initialPeriod={editingPeriod}
          maxCapacity={listing.quantity}
          submitting={submitting}
          serverError={formError}
          onSubmit={handleFormSubmit}
          onCancel={editingPeriod ? handleCancelEdit : null}
        />
      )}

      <section className="availability-page__section" aria-label="Availability periods">
        <h2 className="availability-page__section-title">
          Availability periods ({periods.length})
        </h2>
        <AvailabilityList
          periods={periods}
          readOnly={isArchived}
          onEdit={isArchived ? undefined : handleStartEdit}
        />
      </section>
    </section>
  )
}
