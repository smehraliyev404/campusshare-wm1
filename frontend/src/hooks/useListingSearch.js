import { useState } from 'react'
import { getListings } from '../api/listings.js'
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

  return { value: Math.round(amount * 100), error: null }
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
    if (!Number.isInteger(days) || days < 1) {
      return {
        query: null,
        validationError: 'Minimum rental days must be a whole number of at least 1.',
      }
    }
    rentalDaysValue = days
  }

  const hasStart = filters.startDate !== ''
  const hasEnd = filters.endDate !== ''
  if (hasStart !== hasEnd) {
    return {
      query: null,
      validationError: 'Select both a start date and an end date to filter by rental dates.',
    }
  }
  if (hasStart && hasEnd && filters.startDate > filters.endDate) {
    return {
      query: null,
      validationError: 'End date must be on or after the start date.',
    }
  }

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
    startDate: hasStart ? filters.startDate : undefined,
    endDate: hasEnd ? filters.endDate : undefined,
    sort: filters.sort,
    order: filters.order,
  }

  return { query, validationError: null }
}

export function useListingSearch() {
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [page, setPage] = useState(1)

  const { query, validationError } = buildSearchRequest(filters, page)

  const request = useAsync(
    () => (validationError ? Promise.resolve(null) : getListings(query)),
    [query, validationError]
  )

  function updateFilter(name, value) {
    setFilters((prev) => ({ ...prev, [name]: value }))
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
    loading: validationError ? false : request.loading,
    error: validationError ? null : request.error,
    validationError,
    reload: request.reload,
  }
}
