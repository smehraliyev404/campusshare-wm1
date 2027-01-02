import { useState } from 'react'
import { Link } from 'react-router-dom'
import { joinWaitlist } from '../api/waitlist.js'
import { useAvailabilityCheck } from '../hooks/useAvailabilityCheck.js'
import ErrorMessage from './ErrorMessage.jsx'
import { calculateRentalEstimate, validateRentalRequest } from '../utils/pricing.js'
import { formatDate, todayISO } from '../utils/dates.js'
import { formatAZN } from '../utils/money.js'
import './JoinWaitlistForm.css'

function findCoveringPeriod(activePeriods, startDate, endDate) {
  if (!startDate || !endDate) return null
  return (
    activePeriods.find(
      (period) => period.startDate <= startDate && endDate <= period.endDate
    ) || null
  )
}

function validateWaitlistInputs({
  startDate,
  endDate,
  quantity,
  activePeriods,
  maxRentalDays,
  today,
}) {
  const coveringPeriod = findCoveringPeriod(activePeriods, startDate, endDate)
  const fallbackPeriod = coveringPeriod || activePeriods[0] || null

  const base = validateRentalRequest({
    startDate,
    endDate,
    quantity,
    period: fallbackPeriod,
    maxRentalDays,
    today,
  })

  const errors = { ...base.errors }

  // If both dates are individually valid and ordered, require them to lie in one active period
  if (
    startDate &&
    endDate &&
    startDate >= today &&
    endDate >= startDate &&
    !coveringPeriod
  ) {
    errors.startDate = 'Both dates must be inside one active availability period.'
    if (errors.endDate && errors.endDate.startsWith('End date must be within')) {
      delete errors.endDate
    }
  }

  return {
    errors,
    period: coveringPeriod,
    isValid: Object.keys(errors).length === 0,
  }
}

export default function JoinWaitlistForm({ listing, periods, currentUserId }) {
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState(null)
  const [joinedEntry, setJoinedEntry] = useState(null)

  const today = todayISO()
  const activePeriods = (periods || []).filter(
    (period) => period.status === 'active' && !period.expired
  )
  const attributes = listing.attributes || {}
  const maxRentalDays = attributes.maxRentalDays

  const validation = validateWaitlistInputs({
    startDate,
    endDate,
    quantity,
    activePeriods,
    maxRentalDays,
    today,
  })

  const availability = useAvailabilityCheck({
    listingId: listing.id,
    startDate,
    endDate,
    quantity,
    enabled: activePeriods.length > 0 && validation.isValid,
  })

  const estimate = calculateRentalEstimate({
    dailyPrice: listing.price,
    startDate,
    endDate,
    quantity,
  })

  const serverDetails =
    serverError && serverError.details ? serverError.details : {}
  const showClientErrors = submitted
  const startDateError =
    (showClientErrors ? validation.errors.startDate : '') ||
    serverDetails.startDate ||
    ''
  const endDateError =
    (showClientErrors ? validation.errors.endDate : '') ||
    serverDetails.endDate ||
    ''
  const quantityError =
    (showClientErrors ? validation.errors.quantity : '') ||
    serverDetails.quantity ||
    ''

  const isAvailableNow = Boolean(
    availability.available ||
      (serverError && serverError.code === 'AVAILABLE_NOW')
  )
  const isDuplicate = Boolean(
    serverError && serverError.code === 'DUPLICATE_WAITLIST'
  )
  const isShortOnCapacity = Boolean(
    !availability.loading &&
      !availability.error &&
      availability.result &&
      !availability.available &&
      availability.reason === 'INSUFFICIENT_CAPACITY'
  )

  function clearFeedback() {
    if (serverError) setServerError(null)
    if (joinedEntry) setJoinedEntry(null)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting || availability.loading) return

    setSubmitted(true)
    setServerError(null)
    setJoinedEntry(null)

    if (!validation.isValid) return

    setSubmitting(true)
    try {
      const entry = await joinWaitlist(currentUserId, {
        listingId: listing.id,
        startDate,
        endDate,
        quantity: Number(quantity),
      })
      setJoinedEntry(entry)
    } catch (error) {
      setServerError(error)
    } finally {
      setSubmitting(false)
    }
  }

  if (activePeriods.length === 0) {
    return (
      <p className="join-waitlist__note">
        There are no active availability periods for this resource right now, so a
        waiting list cannot be joined.
      </p>
    )
  }

  const startId = 'waitlist-start-' + listing.id
  const endId = 'waitlist-end-' + listing.id
  const qtyId = 'waitlist-qty-' + listing.id

  return (
    <form className="join-waitlist" onSubmit={handleSubmit} noValidate>
      <p className="join-waitlist__intro">
        Need dates that are fully booked? Pick your rental dates and quantity to
        check capacity and join the waiting list.
      </p>

      <div className="join-waitlist__grid">
        <div className="join-waitlist__field">
          <label htmlFor={startId} className="join-waitlist__label">
            Start date
          </label>
          <input
            id={startId}
            type="date"
            className="join-waitlist__input"
            value={startDate}
            min={today}
            disabled={submitting}
            onChange={(event) => {
              setStartDate(event.target.value)
              clearFeedback()
            }}
          />
          {startDateError && (
            <p className="join-waitlist__error" role="alert">
              {startDateError}
            </p>
          )}
        </div>

        <div className="join-waitlist__field">
          <label htmlFor={endId} className="join-waitlist__label">
            End date
          </label>
          <input
            id={endId}
            type="date"
            className="join-waitlist__input"
            value={endDate}
            min={startDate || today}
            disabled={submitting}
            onChange={(event) => {
              setEndDate(event.target.value)
              clearFeedback()
            }}
          />
          {endDateError && (
            <p className="join-waitlist__error" role="alert">
              {endDateError}
            </p>
          )}
        </div>

        <div className="join-waitlist__field">
          <label htmlFor={qtyId} className="join-waitlist__label">
            Quantity
          </label>
          <input
            id={qtyId}
            type="number"
            min="1"
            step="1"
            className="join-waitlist__input"
            value={quantity}
            disabled={submitting}
            onChange={(event) => {
              setQuantity(event.target.value)
              clearFeedback()
            }}
          />
          {quantityError && (
            <p className="join-waitlist__error" role="alert">
              {quantityError}
            </p>
          )}
        </div>
      </div>

      {estimate && (
        <p className="join-waitlist__estimate">
          Estimated total: <strong>{estimate.isFree ? 'Free' : formatAZN(estimate.totalQepik)}</strong>{' '}
          <span className="join-waitlist__estimate-formula">({estimate.formula})</span>
        </p>
      )}

      {availability.loading && (
        <p className="join-waitlist__status">Checking availability for selected dates...</p>
      )}

      {availability.error && (
        <ErrorMessage error={availability.error} onRetry={availability.reload} />
      )}

      {isAvailableNow && !joinedEntry && (
        <div
          className="join-waitlist__banner join-waitlist__banner--available"
          role="status"
        >
          <p className="join-waitlist__banner-title">
            This resource is available for these dates, you can request it directly.
          </p>
          <p className="join-waitlist__banner-text">
            {availability.result && availability.result.availableQuantity !== null
              ? availability.result.availableQuantity +
                (availability.result.availableQuantity === 1 ? ' unit is' : ' units are') +
                ' free right now.'
              : 'Enough units are free right now.'}
          </p>
          <Link
            to={'/listings/' + listing.id + '/request'}
            className="join-waitlist__link-btn"
          >
            Request directly
          </Link>
        </div>
      )}

      {isShortOnCapacity && !joinedEntry && (
        <div className="join-waitlist__banner join-waitlist__banner--wait" role="status">
          <p className="join-waitlist__banner-title">Not enough units available</p>
          <p className="join-waitlist__banner-text">{availability.message}</p>
        </div>
      )}

      {!availability.loading &&
        !availability.error &&
        availability.result &&
        !availability.available &&
        !isShortOnCapacity && (
          <div className="join-waitlist__banner" role="status">
            <p className="join-waitlist__banner-text">{availability.message}</p>
          </div>
        )}

      {serverError && serverError.code !== 'AVAILABLE_NOW' && (
        <div className="join-waitlist__server-error">
          <ErrorMessage error={serverError} />
          {isDuplicate && (
            <Link to="/waitlist" className="join-waitlist__inline-link">
              View My waiting lists
            </Link>
          )}
        </div>
      )}

      {joinedEntry && (
        <div
          className="join-waitlist__banner join-waitlist__banner--success"
          role="status"
        >
          <p className="join-waitlist__banner-title">
            Added to the waiting list (position {joinedEntry.position})
          </p>
          <p className="join-waitlist__banner-text">
            {formatDate(joinedEntry.startDate)} - {formatDate(joinedEntry.endDate)} for{' '}
            {joinedEntry.quantity} {joinedEntry.quantity === 1 ? 'unit' : 'units'}.
            Check your waiting lists page for updates.
          </p>
          <Link to="/waitlist" className="join-waitlist__link-btn">
            View My waiting lists
          </Link>
        </div>
      )}

      {!isAvailableNow && (
        <div className="join-waitlist__actions">
          <button
            type="submit"
            className="join-waitlist__submit"
            disabled={submitting || availability.loading}
          >
            {submitting ? 'Joining...' : 'Join waiting list'}
          </button>
        </div>
      )}
    </form>
  )
}
