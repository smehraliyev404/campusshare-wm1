import { getCategories } from '../api/categories.js'
import { useAsync } from '../hooks/useAsync.js'
import { useListingSearch } from '../hooks/useListingSearch.js'
import FilterBar from '../components/FilterBar.jsx'
import ListingCard from '../components/ListingCard.jsx'
import Pagination from '../components/Pagination.jsx'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import './DiscoveryPage.css'

export default function DiscoveryPage() {
  const {
    filters,
    page,
    updateFilter,
    setPage,
    reset,
    result,
    loading,
    error,
    validationError,
    reload,
  } = useListingSearch()

  function handlePageChange(nextPage) {
    setPage(nextPage)
    window.scrollTo(0, 0)
  }

  const categoriesRequest = useAsync(getCategories, [])

  function handleRetry() {
    reload()
    if (categoriesRequest.error || !categoriesRequest.data) {
      categoriesRequest.reload()
    }
  }

  const listings = result ? result.data : []
  const pagination = result ? result.pagination : null
  const categories = categoriesRequest.data || []

  // Derived during render: quick lookup from categoryId to category name for each card
  const categoryNames = {}
  for (const category of categories) {
    categoryNames[category.id] = category.name
  }

  // Derived during render: true when any search/filter/sort differs from defaults
  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.categoryId !== '' ||
    filters.minPrice.trim() !== '' ||
    filters.maxPrice.trim() !== '' ||
    filters.availableOnly ||
    filters.condition !== '' ||
    filters.maxRentalDays.trim() !== '' ||
    filters.startDate !== '' ||
    filters.endDate !== '' ||
    filters.sort !== 'createdAt' ||
    filters.order !== 'desc'

  let content = null
  if (error) {
    content = <ErrorMessage error={error} onRetry={handleRetry} />
  } else if (loading) {
    content = <Loading text="Loading resources..." />
  } else if (validationError && !result) {
    content = null
  } else if (listings.length === 0) {
    content = (
      <EmptyState title="No resources found">
        <p>
          {hasActiveFilters
            ? 'No listings match your current search and filters.'
            : 'There are no active resources available right now.'}
        </p>
        {hasActiveFilters && (
          <button type="button" className="discovery-page__reset" onClick={reset}>
            Reset filters
          </button>
        )}
      </EmptyState>
    )
  } else {
    const totalItems = pagination ? pagination.totalItems : listings.length
    const totalPages = pagination ? pagination.totalPages : 1
    const currentPage = pagination ? pagination.page : page
    const pageLimit = pagination ? pagination.limit : listings.length
    const rangeStart = (currentPage - 1) * pageLimit + 1
    const rangeEnd = rangeStart + listings.length - 1

    content = (
      <>
        <p className="discovery-page__summary">
          Showing {rangeStart}-{rangeEnd} of {totalItems} resources
          {totalPages > 1 ? ' (Page ' + currentPage + ' of ' + totalPages + ')' : ''}
        </p>
        <div className="discovery-page__grid">
          {listings.map((listing) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              categoryName={categoryNames[listing.categoryId]}
            />
          ))}
        </div>
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          onChange={handlePageChange}
        />
      </>
    )
  }

  return (
    <section className="discovery-page">
      <header className="discovery-page__header">
        <h1 className="discovery-page__title">Discover resources</h1>
        <p className="discovery-page__subtitle">
          Browse campus items available to borrow or rent daily.
        </p>
      </header>

      <FilterBar
        filters={filters}
        categories={categories}
        validationError={validationError}
        onFilterChange={updateFilter}
        onReset={reset}
      />

      {content}
    </section>
  )
}
