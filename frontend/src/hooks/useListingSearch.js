import { useState } from 'react'
import { getListings } from '../api/listings.js'
import { todayISO } from '../utils/dates.js'
import { useAsync } from './useAsync.js'

const PAGE_LIMIT = 12

const INITIAL_FILTERS = {
  search: '',
  categoryId: '',
  minPrice: '',
  maxPrice: '',
  availableOnly: false,
  condition: '',
  maxRentalDays: '',
  startDate: '',
  endDate: '',
  sort: 'createdAt',
  order: 'desc',
}

function parsePriceToQepik(rawValue, label) {
  const trimmed = rawValue.trim()
  if (trimmed === '') return { value: undefined, error: null }

  const amount = Number(trimmed)
  if (!Number.isFinite(amount) || amount < 0) {
    return { value: undefined, error: label + ' must be 0 or greater.' }
  }

  const qepik = Math.round(amount * 100)
  if (!Number.isSafeInteger(qepik)) {
    return { value: undefined, error: label + ' is too large.' }
  }

  return { value: qepik, error: null }
}

function buildSearchRequest(filters, page) {
  const minParsed = parsePriceToQepik(filters.minPrice, 'Minimum price')
  if (minParsed.error) return { query: null, validationError: minParsed.error }

  const maxParsed = parsePriceToQepik(filters.maxPrice, 'Maximum price')
  if (maxParsed.error) return { query: null, validationError: maxParsed.error }

  if (
    minParsed.value !== undefined &&
    maxParsed.value !== undefined &&
    minParsed.value > maxParsed.value
  ) {
    return {
      query: null,
      validationError: 'Minimum price cannot be greater than maximum price.',
    }
  }

  let rentalDaysValue
  const trimmedDays = filters.maxRentalDays.trim()
  if (trimmedDays !== '') {
    const days = Number(trimmedDays)
    if (!Number.isSafeInteger(days) || days < 1) {
      return {
        query: null,
        validationError: 'Minimum rental days must be a valid whole number of at least 1.',
      }
    }
    rentalDaysValue = days
  }

  const today = todayISO()
  const hasStart = filters.startDate !== ''
  const hasEnd = filters.endDate !== ''
  if ((hasStart && filters.startDate < today) || (hasEnd && filters.endDate < today)) {
    return {
      query: null,
      validationError: 'Rental dates cannot be in the past.',
    }
  }
  if (hasStart && hasEnd && filters.startDate > filters.endDate) {
    return {
      query: null,
      validationError: 'End date must be on or after the start date.',
    }
  }

  // If only one date is picked, keep querying without dates so current results stay visible
  const hasCompleteDatePair = hasStart && hasEnd
  const dateHint =
    hasStart !== hasEnd
      ? 'Select both a start date and an end date to filter by rental dates.'
      : null

  const query = {
    page,
    limit: PAGE_LIMIT,
    search: filters.search.trim(),
    categoryId: filters.categoryId,
    minPrice: minParsed.value,
    maxPrice: maxParsed.value,
    available: filters.availableOnly ? 'true' : undefined,
    condition: filters.condition,
    maxRentalDays: rentalDaysValue,
    startDate: hasCompleteDatePair ? filters.startDate : undefined,
    endDate: hasCompleteDatePair ? filters.endDate : undefined,
    sort: filters.sort,
    order: filters.order,
  }

  return { query, validationError: dateHint }
}

export function useListingSearch() {
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [page, setPage] = useState(1)

  const { query, validationError } = buildSearchRequest(filters, page)

  const request = useAsync(
    () => (query ? getListings(query) : Promise.resolve(null)),
    [query]
  )

  function updateFilter(name, value) {
    const hadDatePair = Boolean(filters.startDate && filters.endDate)
    const hasNextDatePair =
      name === 'startDate'
        ? Boolean(value && filters.endDate)
        : name === 'endDate'
          ? Boolean(filters.startDate && value)
          : hadDatePair

    setFilters((prev) => ({ ...prev, [name]: value }))

    // Avoid resetting the current page while the user is halfway through picking a date pair
    if ((name === 'startDate' || name === 'endDate') && !hadDatePair && !hasNextDatePair) {
      return
    }
    setPage(1)
  }

  function reset() {
    setFilters(INITIAL_FILTERS)
    setPage(1)
  }

  return {
    filters,
    page,
    updateFilter,
    setPage,
    reset,
    result: request.data,
    loading: query ? request.loading : false,
    error: query ? request.error : null,
    validationError,
    reload: request.reload,
  }
}
