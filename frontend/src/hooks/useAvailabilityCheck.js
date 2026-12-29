import { checkAvailability } from '../api/availability.js'
import { useAsync } from './useAsync.js'

export function formatAvailabilityReason(check) {
  if (!check) return null

  if (check.available) {
    const unitLabel = check.availableQuantity === 1 ? 'unit' : 'units'
    return 'Available for these dates (' + check.availableQuantity + ' ' + unitLabel + ' free).'
  }

  if (check.reason === 'INSUFFICIENT_CAPACITY') {
    return (
      'Not enough units available for these dates (requested ' +
      check.requestedQuantity +
      ', only ' +
      check.availableQuantity +
      ' available).'
    )
  }

  if (check.reason === 'OUTSIDE_AVAILABILITY') {
    return 'Selected dates fall outside an active availability period.'
  }

  if (check.reason === 'MAX_RENTAL_DAYS') {
    return 'Selected duration exceeds the maximum rental days allowed for this resource.'
  }

  if (check.reason === 'AVAILABILITY_EXPIRED') {
    return 'Selected dates are in the past or the availability period has expired.'
  }

  if (check.reason === 'AVAILABILITY_INACTIVE') {
    return 'The selected availability period is inactive.'
  }

  if (check.reason === 'LISTING_INACTIVE') {
    return 'This listing is not active and cannot receive new requests.'
  }

  return 'Not available for the selected dates and quantity.'
}

// Live availability check that re-runs whenever listing, dates, or quantity change.
// Relies on useAsync's ignore cleanup flag (no debounce/timers).
export function useAvailabilityCheck({ listingId, startDate, endDate, quantity, enabled }) {
  const parsedQuantity = Number(quantity)
  const canRun = Boolean(
    enabled &&
      listingId &&
      startDate &&
      endDate &&
      Number.isSafeInteger(parsedQuantity) &&
      parsedQuantity >= 1
  )

  const request = useAsync(
    () =>
      canRun
        ? checkAvailability(listingId, {
            quantity: parsedQuantity,
            startDate,
            endDate,
          })
        : Promise.resolve(null),
    [canRun, listingId, startDate, endDate, parsedQuantity]
  )

  const result = canRun ? request.data : null

  return {
    result,
    available: Boolean(result && result.available),
    availableQuantity: result ? result.availableQuantity : null,
    reason: result ? result.reason : null,
    message: result ? formatAvailabilityReason(result) : null,
    loading: canRun ? request.loading : false,
    error: canRun ? request.error : null,
    reload: request.reload,
  }
}
