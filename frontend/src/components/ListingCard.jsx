import { Link } from 'react-router-dom'
import { formatAZN } from '../utils/money.js'
import FavouriteButton from './FavouriteButton.jsx'
import './ListingCard.css'

const API_ORIGIN = import.meta.env.VITE_API_URL || 'http://127.0.0.1:3001'

// Seeded images come from the backend as relative "/images/..." paths.
// Full http(s) URLs are kept as-is.
function resolveImageUrl(path) {
  if (!path) return null
  if (path.startsWith('/')) return API_ORIGIN + path
  return path
}

function formatCondition(condition) {
  if (!condition) return ''
  return condition.charAt(0).toUpperCase() + condition.slice(1)
}

export default function ListingCard({ listing, categoryName, actions }) {
  const detailsPath = '/listings/' + listing.id
  const firstImage = listing.images && listing.images.length > 0 ? listing.images[0] : null
  const imageUrl = resolveImageUrl(firstImage)

  const attributes = listing.attributes || {}
  const priceLabel = listing.price === 0 ? 'Free' : formatAZN(listing.price) + ' / day'
  const isAvailable = Boolean(listing.requestable && listing.availableQuantity > 0)
  const maxDays = attributes.maxRentalDays
  const maxDaysLabel = maxDays ? 'Up to ' + maxDays + (maxDays === 1 ? ' day' : ' days') : null
  const cardActions =
    actions !== undefined ? actions : <FavouriteButton listingId={listing.id} />

  return (
    <article className="listing-card">
      <Link to={detailsPath} className="listing-card__media">
        {imageUrl ? (
          <img src={imageUrl} alt={listing.title} className="listing-card__image" />
        ) : (
          <div className="listing-card__placeholder" aria-hidden="true">
            No image
          </div>
        )}
      </Link>

      <div className="listing-card__body">
        <div className="listing-card__top">
          <div className="listing-card__badges">
            {categoryName && <span className="listing-card__category">{categoryName}</span>}
            <span
              className={
                isAvailable
                  ? 'listing-card__availability listing-card__availability--available'
                  : 'listing-card__availability listing-card__availability--unavailable'
              }
            >
              {isAvailable ? 'Available (' + listing.availableQuantity + ')' : 'Unavailable'}
            </span>
          </div>
          {cardActions && <div className="listing-card__actions">{cardActions}</div>}
        </div>

        <h2 className="listing-card__title">
          <Link to={detailsPath}>{listing.title}</Link>
        </h2>

        {listing.description && (
          <p className="listing-card__description">{listing.description}</p>
        )}

        <dl className="listing-card__meta">
          {attributes.condition && (
            <div className="listing-card__meta-item">
              <dt>Condition</dt>
              <dd>{formatCondition(attributes.condition)}</dd>
            </div>
          )}
          {maxDaysLabel && (
            <div className="listing-card__meta-item">
              <dt>Max rental</dt>
              <dd>{maxDaysLabel}</dd>
            </div>
          )}
          {attributes.collectionLocation && (
            <div className="listing-card__meta-item">
              <dt>Collection</dt>
              <dd>{attributes.collectionLocation}</dd>
            </div>
          )}
        </dl>

        <div className="listing-card__footer">
          <span
            className={
              listing.price === 0
                ? 'listing-card__price listing-card__price--free'
                : 'listing-card__price'
            }
          >
            {priceLabel}
          </span>
          <Link to={detailsPath} className="listing-card__link">
            View details
          </Link>
        </div>
      </div>
    </article>
  )
}
