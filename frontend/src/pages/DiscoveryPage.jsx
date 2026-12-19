import { getListings } from '../api/listings.js'
import { getCategories } from '../api/categories.js'
import { useAsync } from '../hooks/useAsync.js'
import ListingCard from '../components/ListingCard.jsx'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import './DiscoveryPage.css'

const PAGE_LIMIT = 12

export default function DiscoveryPage() {
  const listingsRequest = useAsync(() => getListings({ page: 1, limit: PAGE_LIMIT }), [])
  const categoriesRequest = useAsync(getCategories, [])

  const listings = listingsRequest.data ? listingsRequest.data.data : []
  const pagination = listingsRequest.data ? listingsRequest.data.pagination : null
  const categories = categoriesRequest.data || []

  // Derived during render: quick lookup from categoryId to category name for each card
  const categoryNames = {}
  for (const category of categories) {
    categoryNames[category.id] = category.name
  }

  let content
  if (listingsRequest.error) {
    content = <ErrorMessage error={listingsRequest.error} onRetry={listingsRequest.reload} />
  } else if (listingsRequest.loading) {
    content = <Loading text="Loading resources…" />
  } else if (listings.length === 0) {
    content = (
      <EmptyState title="No resources found">
        <p>There are no active resources available right now.</p>
      </EmptyState>
    )
  } else {
    const totalItems = pagination ? pagination.totalItems : listings.length
    content = (
      <>
        <p className="discovery-page__summary">
          Showing {listings.length} of {totalItems} resources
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

      {content}
    </section>
  )
}
