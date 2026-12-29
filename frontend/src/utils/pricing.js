import { formatDate, rentalDays, todayISO } from './dates.js'
import { formatAZN } from './money.js'

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function isValidIsoDate(value) {
  return typeof value === 'string' && ISO_DATE_PATTERN.test(value)
}

// Calculates inclusive rental duration and estimated total in integer qepik.
// Example: 1000 qepik/day x 3 days x 2 units = 6000 qepik (60.00 AZN).
export function calculateRentalEstimate({ dailyPrice, startDate, endDate, quantity }) {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) return null
  if (endDate < startDate) return null

  const qty = Number(quantity)
  if (!Number.isSafeInteger(qty) || qty < 1) return null
  if (!Number.isSafeInteger(dailyPrice) || dailyPrice < 0) return null

  const days = rentalDays(startDate, endDate)
  if (!Number.isSafeInteger(days) || days < 1) return null

  const totalQepik = dailyPrice * days * qty
  if (!Number.isSafeInteger(totalQepik)) return null

  const isFree = dailyPrice === 0
  const dayUnit = days === 1 ? 'day' : 'days'
  const qtyUnit = qty === 1 ? 'unit' : 'units'
  const formula = isFree
    ? 'Free (' + days + ' ' + dayUnit + ' x ' + qty + ' ' + qtyUnit + ')'
    : formatAZN(dailyPrice) +
      '/day x ' +
      days +
      ' ' +
      dayUnit +
      ' x ' +
      qty +
      ' ' +
      qtyUnit +
      ' = ' +
      formatAZN(totalQepik)

  return {
    days,
    quantity: qty,
    dailyPrice,
    totalQepik,
    isFree,
    formula,
  }
}

// Validates CampusShare rental request inputs against business rules (M06.01, CS02, CS03, CS06).
export function validateRentalRequest({
  startDate,
  endDate,
  quantity,
  period,
  maxRentalDays,
  today = todayISO(),
}) {
  const errors = {}

  if (!period) {
    errors.period = 'Select an availability period.'
  } else if (period.status !== 'active') {
    errors.period = 'The selected availability period is inactive.'
  } else if (period.expired) {
    errors.period = 'The selected availability period has expired.'
  }

  if (!isValidIsoDate(startDate)) {
    errors.startDate = 'Select a start date.'
  } else if (startDate < today) {
    errors.startDate = 'Start date cannot be in the past.'
  } else if (period && (startDate < period.startDate || startDate > period.endDate)) {
    errors.startDate =
      'Start date must be within ' +
      formatDate(period.startDate) +
      ' to ' +
      formatDate(period.endDate) +
      '.'
  }

  if (!isValidIsoDate(endDate)) {
    errors.endDate = 'Select an end date.'
  } else if (endDate < today) {
    errors.endDate = 'End date cannot be in the past.'
  } else if (isValidIsoDate(startDate) && endDate < startDate) {
    errors.endDate = 'End date must be on or after the start date.'
  } else if (period && (endDate < period.startDate || endDate > period.endDate)) {
    errors.endDate =
      'End date must be within ' +
      formatDate(period.startDate) +
      ' to ' +
      formatDate(period.endDate) +
      '.'
  } else if (isValidIsoDate(startDate) && endDate >= startDate && maxRentalDays) {
    const days = rentalDays(startDate, endDate)
    if (days > maxRentalDays) {
      errors.endDate =
        'Maximum rental duration is ' +
        maxRentalDays +
        (maxRentalDays === 1 ? ' day.' : ' days.')
    }
  }

  const rawQty = typeof quantity === 'string' ? quantity.trim() : quantity
  const qty = Number(rawQty)
  if (rawQty === '' || rawQty === null || rawQty === undefined) {
    errors.quantity = 'Enter a quantity of at least 1.'
  } else if (!Number.isSafeInteger(qty) || qty < 1) {
    errors.quantity = 'Quantity must be a whole number of at least 1.'
  } else if (period && Number.isSafeInteger(period.capacity) && qty > period.capacity) {
    errors.quantity = 'Quantity cannot exceed period capacity (' + period.capacity + ').'
  }

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
  }
}
