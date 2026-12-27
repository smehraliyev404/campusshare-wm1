import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getCategories } from '../api/categories.js'
import { getListing } from '../api/listings.js'
import { useAsync } from '../hooks/useAsync.js'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import { useFavourites } from '../hooks/useFavourites.js'
import ListingCard from '../components/ListingCard.jsx'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import './FavouritesPage.css'

// Fetch one saved listing by id. A 404 means the listing was deleted, so keep it
// as a missing entry instead of failing the rest of the favourites list.
async function fetchFavouriteItem(id) {
  try {
    const listing = await getListing(id)
    return { id, listing, missing: false }
  } catch (error) {
    if (error.status === 404) {
      return { id, listing: null, missing: true }
    }
    throw error
  }
}

function getListingWarning(listing) {
  if (listing.status === 'archived') {
    return {
      tone: 'danger',
      label: 'Archived',
      text: 'This listing has been archived and can no longer be requested.',
    }
  }
  if (listing.status === 'inactive') {
    return {
      tone: 'muted',
      label: 'Inactive',
      text: 'This listing is currently paused by the provider and cannot be requested.',
    }
  }
  if (!listing.requestable || listing.availableQuantity <= 0) {
    return {
      tone: 'muted',
      label: 'Currently unavailable',
      text: listing.expired
        ? 'All availability periods for this listing have expired.'
        : 'This listing is not currently available for new rental requests.',
    }
  }
  return null
}

export default function FavouritesPage() {
  const { currentUser } = useCurrentUser()
  const { favouriteIds, removeFavourite } = useFavourites()

  const favouritesRequest = useAsync(
    () =>
      favouriteIds.length === 0
        ? Promise.resolve([])
        : Promise.all(favouriteIds.map(fetchFavouriteItem)),
    [favouriteIds]
  )

  const categoriesRequest = useAsync(getCategories, [])

  const [cached, setCached] = useState({ userId: currentUser.id, items: [] })
  const nextCachedItems =
    cached.userId !== currentUser.id
      ? favouritesRequest.data || []
      : favouritesRequest.data || cached.items
  if (cached.userId !== currentUser.id || cached.items !== nextCachedItems) {
    setCached({ userId: currentUser.id, items: nextCachedItems })
  }

  function handleRetry() {
    favouritesRequest.reload()
    if (categoriesRequest.error || !categoriesRequest.data) {
      categoriesRequest.reload()
    }
  }

  const categories = categoriesRequest.data || []
  const categoryNames = {}
  for (const category of categories) {
    categoryNames[category.id] = category.name
  }

  const cachedItems = cached.userId === currentUser.id ? cached.items : []
  const items =
    favouritesRequest.data ||
    cachedItems.filter((item) => favouriteIds.includes(item.id))
  const warningCount = items.filter(
    (item) => item.missing || (item.listing && getListingWarning(item.listing) !== null)
  ).length

  let content = null
  if (favouriteIds.length === 0) {
    content = (
      <EmptyState title="No saved listings yet">
        <p>Save resources you are interested in to find them quickly here.</p>
        <Link to="/" className="favourites-page__browse-link">
          Browse resources
        </Link>
      </EmptyState>
    )
  } else if (favouritesRequest.error) {
    content = <ErrorMessage error={favouritesRequest.error} onRetry={handleRetry} />
  } else if (favouritesRequest.loading && items.length === 0) {
    content = <Loading text="Loading saved listings..." />
  } else {
    const countLabel =
      items.length === 1 ? '1 saved resource' : items.length + ' saved resources'

    content = (
      <>
        <p className="favourites-page__summary">
          {countLabel}
          {warningCount > 0
            ? ' (' + warningCount + ' currently unavailable, archived, or removed)'
            : ''}
        </p>

        <div className="favourites-page__grid">
          {items.map((item) => {
            if (item.missing || !item.listing) {
              return (
                <article key={item.id} className="favourites-page__missing">
                  <span className="favourites-page__missing-badge">Removed</span>
                  <h2 className="favourites-page__missing-title">Listing unavailable</h2>
                  <p className="favourites-page__missing-text">
                    Saved listing {item.id} could not be found. It may have been deleted.
                  </p>
                  <div className="favourites-page__missing-actions">
                    <button
                      type="button"
                      className="favourites-page__remove"
                      onClick={() => removeFavourite(item.id)}
                    >
                      Remove from favourites
                    </button>
                  </div>
                </article>
              )
            }

            const warning = getListingWarning(item.listing)

            return (
              <div
                key={item.id}
                className={
                  warning
                    ? 'favourites-page__item favourites-page__item--warning'
                    : 'favourites-page__item'
                }
              >
                {warning && (
                  <div
                    className={
                      'favourites-page__notice favourites-page__notice--' + warning.tone
                    }
                    role="status"
                  >
                    <div className="favourites-page__notice-body">
                      <p className="favourites-page__notice-title">{warning.label}</p>
                      <p className="favourites-page__notice-text">{warning.text}</p>
                    </div>
                    <button
                      type="button"
                      className="favourites-page__remove"
                      onClick={() => removeFavourite(item.id)}
                    >
                      Remove
                    </button>
                  </div>
                )}

                <ListingCard
                  listing={item.listing}
                  categoryName={categoryNames[item.listing.categoryId]}
                  actions={warning ? null : undefined}
                />
              </div>
            )
          })}
        </div>
      </>
    )
  }

  return (
    <section className="favourites-page">
      <header className="favourites-page__header">
        <h1 className="favourites-page__title">Favourites</h1>
        <p className="favourites-page__subtitle">
          Resources saved by {currentUser.name}.
        </p>
      </header>

      {content}
    </section>
  )
}
