import { useState } from 'react'
import { formatDate, rentalDays, todayISO } from '../utils/dates.js'
import ErrorMessage from './ErrorMessage.jsx'
import './AvailabilityForm.css'

export default function AvailabilityForm({
  initialPeriod = null,
  existingPeriods = [],
  maxCapacity,
  submitting = false,
  disabled = false,
  serverError = null,
  onSubmit,
  onCancel,
}) {
  const isEditing = Boolean(initialPeriod)
  const isFormDisabled = submitting || disabled
  const [startDate, setStartDate] = useState(initialPeriod ? initialPeriod.startDate : '')
  const [endDate, setEndDate] = useState(initialPeriod ? initialPeriod.endDate : '')
  const [capacity, setCapacity] = useState(
    initialPeriod ? String(initialPeriod.capacity) : String(maxCapacity)
  )
  const [status, setStatus] = useState(initialPeriod ? initialPeriod.status : 'active')
  const [fieldErrors, setFieldErrors] = useState({})

  const today = todayISO()
  const serverDetails = serverError && serverError.details ? serverError.details : {}

  // Derived during render: inclusive duration preview when both dates form a valid range
  const durationDays =
    startDate && endDate && endDate >= startDate ? rentalDays(startDate, endDate) : null

  // Derived during render: warn if an active period overlaps another active period
  const overlappingPeriod =
    status === 'active' && startDate && endDate && endDate >= startDate
      ? existingPeriods.find(
          (other) =>
            other.status === 'active' &&
            (!initialPeriod || other.id !== initialPeriod.id) &&
            other.startDate <= endDate &&
            startDate <= other.endDate
        )
      : null

  function clearFieldError(name) {
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }))
    }
  }

  function validate() {
    const errors = {}

    if (!startDate) {
      errors.startDate = 'Select a start date.'
    } else if (!isEditing && startDate < today) {
      errors.startDate = 'Start date cannot be in the past.'
    }

    if (!endDate) {
      errors.endDate = 'Select an end date.'
    } else if (startDate && endDate < startDate) {
      errors.endDate = 'End date must be on or after the start date.'
    }

    const trimmedCapacity = capacity.trim()
    const parsedCapacity = Number(trimmedCapacity)
    if (trimmedCapacity === '') {
      errors.capacity = 'Enter a capacity of at least 1.'
    } else if (!Number.isSafeInteger(parsedCapacity) || parsedCapacity < 1) {
      errors.capacity = 'Capacity must be a whole number of at least 1.'
    } else if (parsedCapacity > maxCapacity) {
      errors.capacity =
        'Capacity cannot exceed listing quantity (' + maxCapacity + ').'
    }

    if (status !== 'active' && status !== 'inactive') {
      errors.status = 'Select active or inactive.'
    }

    return errors
  }

  function handleSubmit(event) {
    event.preventDefault()
    const errors = validate()
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    onSubmit({
      startDate,
      endDate,
      capacity: Number(capacity.trim()),
      status,
    })
  }

  const startError = fieldErrors.startDate || serverDetails.startDate
  const endError = fieldErrors.endDate || serverDetails.endDate
  const capacityError = fieldErrors.capacity || serverDetails.capacity
  const statusError = fieldErrors.status || serverDetails.status

  return (
    <form className="availability-form" onSubmit={handleSubmit} noValidate>
      <h2 className="availability-form__title">
        {isEditing ? 'Edit availability period' : 'Add availability period'}
      </h2>

      {serverError && <ErrorMessage error={serverError} />}

      <div className="availability-form__grid">
        <div className="availability-form__field">
          <label htmlFor="availability-start-date" className="availability-form__label">
            Start date
          </label>
          <input
            id="availability-start-date"
            type="date"
            className="availability-form__input"
            min={isEditing ? undefined : today}
            value={startDate}
            onChange={(event) => {
              setStartDate(event.target.value)
              clearFieldError('startDate')
              clearFieldError('endDate')
            }}
            disabled={isFormDisabled}
          />
          {startError && (
            <p className="availability-form__error" role="alert">
              {startError}
            </p>
          )}
        </div>

        <div className="availability-form__field">
          <label htmlFor="availability-end-date" className="availability-form__label">
            End date
          </label>
          <input
            id="availability-end-date"
            type="date"
            className="availability-form__input"
            min={startDate || (isEditing ? undefined : today)}
            value={endDate}
            onChange={(event) => {
              setEndDate(event.target.value)
              clearFieldError('endDate')
            }}
            disabled={isFormDisabled}
          />
          {endError && (
            <p className="availability-form__error" role="alert">
              {endError}
            </p>
          )}
        </div>

        <div className="availability-form__field">
          <label htmlFor="availability-capacity" className="availability-form__label">
            Capacity (1 to {maxCapacity})
          </label>
          <input
            id="availability-capacity"
            type="number"
            min="1"
            max={maxCapacity}
            step="1"
            className="availability-form__input"
            value={capacity}
            onChange={(event) => {
              setCapacity(event.target.value)
              clearFieldError('capacity')
            }}
            disabled={isFormDisabled}
          />
          {capacityError && (
            <p className="availability-form__error" role="alert">
              {capacityError}
            </p>
          )}
        </div>

        <div className="availability-form__field">
          <label htmlFor="availability-status" className="availability-form__label">
            Status
          </label>
          <select
            id="availability-status"
            className="availability-form__input"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value)
              clearFieldError('status')
            }}
            disabled={isFormDisabled}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          {statusError && (
            <p className="availability-form__error" role="alert">
              {statusError}
            </p>
          )}
        </div>
      </div>

      {durationDays && (
        <p className="availability-form__hint">
          Inclusive period length: {durationDays} {durationDays === 1 ? 'day' : 'days'}.
        </p>
      )}

      {overlappingPeriod && (
        <p className="availability-form__warning" role="alert">
          Overlaps active period {formatDate(overlappingPeriod.startDate)} to{' '}
          {formatDate(overlappingPeriod.endDate)}. Active periods cannot overlap; choose
          different dates or save as inactive.
        </p>
      )}

      <div className="availability-form__actions">
        <button type="submit" className="availability-form__submit" disabled={isFormDisabled}>
          {submitting
            ? 'Saving...'
            : isEditing
              ? 'Save changes'
              : 'Add period'}
        </button>
        {onCancel && (
          <button
            type="button"
            className="availability-form__cancel"
            onClick={onCancel}
            disabled={isFormDisabled}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
