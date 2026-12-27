import { useState } from 'react'
import { Link } from 'react-router-dom'
import { updateListing, archiveListing } from '../api/listings.js'
import { formatAZN } from '../utils/money.js'
import ErrorMessage from './ErrorMessage.jsx'
import './MyListingRow.css'

function availabilityText(listing) {
  const units = listing.quantity === 1 ? '1 unit' : listing.quantity + ' units'
  if (listing.status !== 'active') return units
  if (listing.requestable) return listing.availableQuantity + ' of ' + units + ' available'
  if (listing.expired) return units + ', all availability periods have ended'
  return units + ', not available right now'
}

// The backend message is short, so for this one we also say what to do next
function toRowError(error) {
  if (error.code === 'ACTIVE_TRANSACTIONS_EXIST') {
    return new Error(
      'This listing still has open requests or rentals, so it cannot be archived yet. You can deactivate it to stop new requests.'
    )
  }
  return error
}

// One listing of the selected provider with its actions.
// onChanged(message) runs after the status was changed on the server.
export default function MyListingRow({ listing, userId, onChanged }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const isArchived = listing.status === 'archived'
  const toggleText = listing.status === 'active' ? 'Deactivate' : 'Activate'

  async function runAction(action, message) {
    setBusy(true)
    setError(null)
    try {
      await action()
      onChanged(message)
    } catch (err) {
      setError(toRowError(err))
      setBusy(false)
      setConfirming(false)
    }
  }

  function handleToggle() {
    const nextStatus = listing.status === 'active' ? 'inactive' : 'active'
    runAction(
      () => updateListing(userId, listing.id, { status: nextStatus }),
      '"' + listing.title + '" is now ' + nextStatus + '.'
    )
  }

  function handleArchive() {
    runAction(() => archiveListing(userId, listing.id), '"' + listing.title + '" was archived.')
  }

  return (
    <li className="my-listing">
      <div className="my-listing__info">
        <Link to={'/listings/' + listing.id} className="my-listing__title">
          {listing.title}
        </Link>
        <span className="my-listing__price">
          {listing.price === 0 ? 'Free' : formatAZN(listing.price) + ' / day'}
        </span>
        <span className="my-listing__meta">{availabilityText(listing)}</span>
      </div>

      {!isArchived && !confirming && (
        <div className="my-listing__actions">
          <Link to={'/my-listings/' + listing.id + '/edit'}>Edit</Link>
          <Link to={'/my-listings/' + listing.id + '/availability'}>Manage availability</Link>
          <button type="button" className="my-listing__button" onClick={handleToggle} disabled={busy}>
            {busy ? 'Saving...' : toggleText}
          </button>
          <button
            type="button"
            className="my-listing__button my-listing__button--danger"
            onClick={() => setConfirming(true)}
            disabled={busy}
          >
            Archive
          </button>
        </div>
      )}

      {confirming && (
        <div className="my-listing__confirm">
          <p>Archive this listing? You will not be able to edit it or activate it again.</p>
          <div className="my-listing__actions">
            <button
              type="button"
              className="my-listing__button my-listing__button--danger"
              onClick={handleArchive}
              disabled={busy}
            >
              {busy ? 'Archiving...' : 'Yes, archive'}
            </button>
            <button
              type="button"
              className="my-listing__button"
              onClick={() => setConfirming(false)}
              disabled={busy}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && <ErrorMessage error={error} />}
    </li>
  )
}
