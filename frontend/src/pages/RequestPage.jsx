import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getAvailability } from '../api/availability.js'
import { getListing } from '../api/listings.js'
import { createTransaction } from '../api/transactions.js'
import { useAsync } from '../hooks/useAsync.js'
import { useAvailabilityCheck } from '../hooks/useAvailabilityCheck.js'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import { formatDate, rentalDays, todayISO } from '../utils/dates.js'
import { formatAZN } from '../utils/money.js'
import { calculateRentalEstimate, validateRentalRequest } from '../utils/pricing.js'
import RequestSummary from '../components/RequestSummary.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import './RequestPage.css'

function formatCondition(condition) {
  if (!condition) return ''
  return condition.charAt(0).toUpperCase() + condition.slice(1)
}

function getDefaultDateForPeriod(period, today) {
  if (!period) return ''
  return period.startDate > today ? period.startDate : today
}

function formatSubmitError(error) {
  if (!error) return null
  if (error.code === 'INSUFFICIENT_CAPACITY') {
    const details = error.details || {}
    if (
      typeof details.requestedQuantity === 'number' &&
      typeof details.availableQuantity === 'number'
    ) {
      return {
        ...error,
        message:
          'Not enough units available for these dates (requested ' +
          details.requestedQuantity +
          ', only ' +
          details.availableQuantity +
          ' available). Go back to adjust dates or quantity.',
      }
    }
  }
  if (error.code === 'AVAILABILITY_EXPIRED') {
    return {
      ...error,
      message: 'Selected rental dates are no longer available because the period expired.',
    }
  }
  if (error.code === 'AVAILABILITY_INACTIVE') {
    return {
      ...error,
      message: 'This availability period is no longer active.',
    }
  }
  if (error.code === 'LISTING_INACTIVE') {
    return {
      ...error,
      message: 'This listing is no longer active and cannot receive new requests.',
    }
  }
  return error
}

function RequestFormView({ listing, activePeriods, currentUserId }) {
  const today = todayISO()
  const firstPeriod = activePeriods[0]
  const initialDate = getDefaultDateForPeriod(firstPeriod, today)

  const [periodId, setPeriodId] = useState(firstPeriod.id)
  const [startDate, setStartDate] = useState(initialDate)
  const [endDate, setEndDate] = useState(initialDate)
  const [quantity, setQuantity] = useState('1')
  const [consumerNote, setConsumerNote] = useState('')
  const [step, setStep] = useState('form')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [submittedTransaction, setSubmittedTransaction] = useState(null)

  const attributes = listing.attributes || {}
  const selectedPeriod =
    activePeriods.find((period) => period.id === periodId) || firstPeriod

  const minStartDate =
    selectedPeriod.startDate > today ? selectedPeriod.startDate : today
  const minEndDate =
    startDate && startDate > minStartDate ? startDate : minStartDate

  const validation = validateRentalRequest({
    startDate,
    endDate,
    quantity,
    period: selectedPeriod,
    maxRentalDays: attributes.maxRentalDays,
    today,
  })

  const estimate = validation.isValid
    ? calculateRentalEstimate({
        dailyPrice: listing.price,
        startDate,
        endDate,
        quantity,
      })
    : null

  const availabilityCheck = useAvailabilityCheck({
    listingId: listing.id,
    startDate,
    endDate,
    quantity,
    enabled: validation.isValid,
  })

  const canReview = Boolean(
    validation.isValid &&
      estimate &&
      !availabilityCheck.loading &&
      !availabilityCheck.error &&
      availabilityCheck.available
  )

  function handlePeriodChange(nextPeriodId) {
    const nextPeriod = activePeriods.find((period) => period.id === nextPeriodId)
    setPeriodId(nextPeriodId)
    if (nextPeriod) {
      const nextDate = getDefaultDateForPeriod(nextPeriod, today)
      setStartDate(nextDate)
      setEndDate(nextDate)
    }
  }

  function handleReviewSubmit(event) {
    event.preventDefault()
    if (!canReview) return
    setSubmitError(null)
    setStep('summary')
    window.scrollTo(0, 0)
  }

  function handleBackToEdit() {
    if (submitting) return
    setSubmitError(null)
    setStep('form')
  }

  async function handleConfirmSubmit() {
    if (submitting || !selectedPeriod) return
    setSubmitting(true)
    setSubmitError(null)

    const trimmedNote = consumerNote.trim()
    try {
      const created = await createTransaction(currentUserId, {
        listingId: listing.id,
        availabilityId: selectedPeriod.id,
        quantity: Number(quantity),
        requestDetails: {
          startDate,
          endDate,
        },
        consumerNote: trimmedNote === '' ? null : trimmedNote,
      })
      setSubmittedTransaction(created)
      setStep('success')
      window.scrollTo(0, 0)
    } catch (error) {
      setSubmitError(formatSubmitError(error))
      availabilityCheck.reload()
    } finally {
      setSubmitting(false)
    }
  }

  if (step === 'success' && submittedTransaction) {
    const reqDates = submittedTransaction.requestDetails || { startDate, endDate }
    const days =
      reqDates.startDate && reqDates.endDate
        ? rentalDays(reqDates.startDate, reqDates.endDate)
        : null
    const qty = submittedTransaction.quantity
    const lockedTotal =
      submittedTransaction.totalPrice === 0
        ? 'Free'
        : formatAZN(submittedTransaction.totalPrice)

    return (
      <section className="request-success" role="status" aria-label="Request confirmation">
        <div className="request-success__header">
          <h2 className="request-success__title">Rental request submitted</h2>
          <StatusBadge status={submittedTransaction.status} />
        </div>
        <p className="request-success__intro">
          Your request has been sent to the provider. Pending requests do not reserve units
          until the provider approves the rental.
        </p>

        <dl className="request-success__details">
          <div className="request-success__row">
            <dt>Request ID</dt>
            <dd>{submittedTransaction.id}</dd>
          </div>
          <div className="request-success__row">
            <dt>Resource</dt>
            <dd>
              {(submittedTransaction.listingSnapshot &&
                submittedTransaction.listingSnapshot.title) ||
                listing.title}
            </dd>
          </div>
          <div className="request-success__row">
            <dt>Rental dates</dt>
            <dd>
              {formatDate(reqDates.startDate)} to {formatDate(reqDates.endDate)}
              {days ? ' (' + days + (days === 1 ? ' day' : ' days') + ')' : ''}
            </dd>
          </div>
          <div className="request-success__row">
            <dt>Quantity</dt>
            <dd>{qty + (qty === 1 ? ' unit' : ' units')}</dd>
          </div>
          <div className="request-success__row">
            <dt>Locked total price</dt>
            <dd className="request-success__total">{lockedTotal}</dd>
          </div>
        </dl>

        <div className="request-success__actions">
          <Link
            to={'/transactions/' + submittedTransaction.id}
            className="request-success__primary"
          >
            View rental details
          </Link>
          <Link to="/transactions" className="request-success__secondary">
            View all rentals
          </Link>
          <Link to="/" className="request-success__secondary">
            Back to Discover
          </Link>
        </div>
      </section>
    )
  }

  if (step === 'summary') {
    return (
      <RequestSummary
        listing={listing}
        startDate={startDate}
        endDate={endDate}
        quantity={Number(quantity)}
        consumerNote={consumerNote}
        estimate={estimate}
        submitting={submitting}
        error={submitError}
        onBack={handleBackToEdit}
        onConfirm={handleConfirmSubmit}
      />
    )
  }

  return (
    <form className="request-form" onSubmit={handleReviewSubmit} noValidate>
      <h2 className="request-form__title">Configure your rental</h2>

      {attributes.restrictions && (
        <p className="request-form__restrictions">
          <strong>Restrictions:</strong> {attributes.restrictions}
        </p>
      )}

      <div className="request-form__field">
        <label htmlFor="request-period" className="request-form__label">
          Availability period
        </label>
        <select
          id="request-period"
          className="request-form__input"
          value={selectedPeriod.id}
          onChange={(event) => handlePeriodChange(event.target.value)}
        >
          {activePeriods.map((period) => {
            const days = rentalDays(period.startDate, period.endDate)
            return (
              <option key={period.id} value={period.id}>
                {formatDate(period.startDate)} to {formatDate(period.endDate)} ({days}{' '}
                {days === 1 ? 'day' : 'days'}, up to {period.capacity}{' '}
                {period.capacity === 1 ? 'unit' : 'units'})
              </option>
            )
          })}
        </select>
        {validation.errors.period && (
          <p className="request-form__error" role="alert">
            {validation.errors.period}
          </p>
        )}
      </div>

      <fieldset className="request-form__dates">
        <legend className="request-form__legend">
          Rental dates (inclusive, max {attributes.maxRentalDays || 1}{' '}
          {attributes.maxRentalDays === 1 ? 'day' : 'days'})
        </legend>
        <div className="request-form__dates-grid">
          <div className="request-form__field">
            <label htmlFor="request-start-date" className="request-form__label">
              Start date
            </label>
            <input
              id="request-start-date"
              type="date"
              className="request-form__input"
              min={minStartDate}
              max={selectedPeriod.endDate}
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
            {validation.errors.startDate && (
              <p className="request-form__error" role="alert">
                {validation.errors.startDate}
              </p>
            )}
          </div>

          <div className="request-form__field">
            <label htmlFor="request-end-date" className="request-form__label">
              End date
            </label>
            <input
              id="request-end-date"
              type="date"
              className="request-form__input"
              min={minEndDate}
              max={selectedPeriod.endDate}
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
            {validation.errors.endDate && (
              <p className="request-form__error" role="alert">
                {validation.errors.endDate}
              </p>
            )}
          </div>
        </div>
      </fieldset>

      <div className="request-form__field">
        <label htmlFor="request-quantity" className="request-form__label">
          Quantity (1 to {selectedPeriod.capacity})
        </label>
        <input
          id="request-quantity"
          type="number"
          min="1"
          max={selectedPeriod.capacity}
          step="1"
          className="request-form__input"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
        />
        {validation.errors.quantity && (
          <p className="request-form__error" role="alert">
            {validation.errors.quantity}
          </p>
        )}
      </div>

      <div className="request-form__field">
        <label htmlFor="request-note" className="request-form__label">
          Note to provider (optional)
        </label>
        <textarea
          id="request-note"
          className="request-form__input request-form__textarea"
          rows={3}
          maxLength={500}
          placeholder="Add collection time or usage details..."
          value={consumerNote}
          onChange={(event) => setConsumerNote(event.target.value)}
        />
        <p className="request-form__hint">{consumerNote.length} / 500</p>
      </div>

      <div className="request-form__status-box">
        <h3 className="request-form__box-title">Live availability</h3>
        {!validation.isValid ? (
          <p className="request-form__muted">
            Fix the highlighted fields above to check live availability.
          </p>
        ) : availabilityCheck.loading ? (
          <Loading text="Checking availability..." />
        ) : availabilityCheck.error ? (
          <ErrorMessage
            error={availabilityCheck.error}
            onRetry={availabilityCheck.reload}
          />
        ) : availabilityCheck.available ? (
          <p
            className="request-form__availability request-form__availability--ok"
            role="status"
          >
            {availabilityCheck.message}
          </p>
        ) : (
          <p
            className="request-form__availability request-form__availability--blocked"
            role="alert"
          >
            {availabilityCheck.message}
          </p>
        )}
      </div>

      {estimate && (
        <div className="request-form__estimate">
          <h3 className="request-form__box-title">Estimated total</h3>
          <p className="request-form__formula">{estimate.formula}</p>
          <p
            className={
              estimate.isFree
                ? 'request-form__total request-form__total--free'
                : 'request-form__total'
            }
          >
            {estimate.isFree ? 'Free' : formatAZN(estimate.totalQepik)}
          </p>
          <p className="request-form__hint">
            Estimated total only. The backend calculates and locks the final price on
            submission.
          </p>
        </div>
      )}

      <div className="request-form__actions">
        <button
          type="submit"
          className="request-form__submit"
          disabled={!canReview}
        >
          Review request
        </button>
        <Link to={'/listings/' + listing.id} className="request-form__cancel">
          Cancel
        </Link>
      </div>
    </form>
  )
}

export default function RequestPage() {
  const { id } = useParams()
  const { currentUser, currentUserId } = useCurrentUser()

  const listingRequest = useAsync(() => getListing(id), [id])
  const availabilityRequest = useAsync(() => getAvailability(id), [id])

  function handleRetry() {
    if (listingRequest.error || !listingRequest.data) {
      listingRequest.reload()
    }
    if (availabilityRequest.error || !availabilityRequest.data) {
      availabilityRequest.reload()
    }
  }

  if (listingRequest.error && listingRequest.error.status === 404) {
    return <NotFoundPage message="This listing does not exist." />
  }

  const pageError = listingRequest.error || availabilityRequest.error
  if (pageError) {
    return (
      <section className="request-page">
        <h1 className="request-page__title">Request a rental</h1>
        <ErrorMessage error={pageError} onRetry={handleRetry} />
      </section>
    )
  }

  if (!listingRequest.data || !availabilityRequest.data) {
    return (
      <section className="request-page">
        <h1 className="request-page__title">Request a rental</h1>
        <Loading text="Loading listing details..." />
      </section>
    )
  }

  const listing = listingRequest.data
  const periods = availabilityRequest.data
  const attributes = listing.attributes || {}
  const priceLabel =
    listing.price === 0 ? 'Free' : formatAZN(listing.price) + ' / day'

  const isOwnListing = listing.providerId === currentUser.id
  const isConsumer = currentUser.roles.includes('consumer')
  const isProvider = currentUser.roles.includes('provider')

  // Sort active unexpired periods chronologically on a copied array
  const activePeriods = [...periods]
    .filter((period) => period.status === 'active' && !period.expired)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))

  let content
  if (isOwnListing) {
    content = (
      <div className="request-page__notice request-page__notice--danger" role="alert">
        <p>You cannot request your own listing.</p>
        <div className="request-page__links">
          <Link to={'/listings/' + listing.id}>Back to listing details</Link>
          {isProvider && (
            <Link to={'/my-listings/' + listing.id + '/availability'}>
              Manage availability
            </Link>
          )}
        </div>
      </div>
    )
  } else if (!isConsumer) {
    content = (
      <div className="request-page__notice request-page__notice--danger" role="alert">
        <p>Your current account does not have the consumer role needed to request rentals.</p>
        <div className="request-page__links">
          <Link to={'/listings/' + listing.id}>Back to listing details</Link>
        </div>
      </div>
    )
  } else if (listing.status !== 'active') {
    content = (
      <div className="request-page__notice request-page__notice--danger" role="alert">
        <p>
          This listing is {listing.status} and cannot receive new rental requests.
        </p>
        <div className="request-page__links">
          <Link to={'/listings/' + listing.id}>Back to listing details</Link>
          <Link to="/">Browse active resources</Link>
        </div>
      </div>
    )
  } else if (activePeriods.length === 0) {
    content = (
      <div className="request-page__notice" role="status">
        <p>No active availability periods are currently open for booking.</p>
        <div className="request-page__links">
          <Link to={'/listings/' + listing.id}>Back to listing details</Link>
          <Link to="/">Browse other resources</Link>
        </div>
      </div>
    )
  } else {
    content = (
      <RequestFormView
        key={listing.id}
        listing={listing}
        activePeriods={activePeriods}
        currentUserId={currentUserId}
      />
    )
  }

  return (
    <section className="request-page">
      <nav className="request-page__breadcrumbs" aria-label="Listing navigation">
        <Link to={'/listings/' + listing.id}>Back to listing details</Link>
        <Link to="/">Back to Discover</Link>
      </nav>

      <header className="request-page__header">
        <h1 className="request-page__title">Request a rental</h1>
        <p className="request-page__listing-title">{listing.title}</p>
        <p className="request-page__summary">
          {priceLabel}
          {attributes.condition ? ' - Condition: ' + formatCondition(attributes.condition) : ''}
          {attributes.collectionLocation
            ? ' - Collection: ' + attributes.collectionLocation
            : ''}
        </p>
      </header>

      {content}
    </section>
  )
}
