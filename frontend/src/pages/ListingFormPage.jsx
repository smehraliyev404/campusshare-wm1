import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import { useAsync } from '../hooks/useAsync.js'
import { getCategories } from '../api/categories.js'
import { createListing, getListing, updateListing } from '../api/listings.js'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ListingForm from '../components/ListingForm.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import './ListingFormPage.css'

// Two routes use this page: /my-listings/new (no id) and /my-listings/:id/edit
export default function ListingFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { currentUser, currentUserId } = useCurrentUser()

  const categoriesRequest = useAsync(getCategories, [])
  // a new listing has nothing to load
  const listingRequest = useAsync(() => (id ? getListing(id) : Promise.resolve(null)), [id])

  const categories = categoriesRequest.data
  const listing = listingRequest.data
  const error = categoriesRequest.error || listingRequest.error

  function handleRetry() {
    if (categoriesRequest.error) categoriesRequest.reload()
    if (listingRequest.error) listingRequest.reload()
  }

  // the details page shows the owner the saved listing and the link to manage availability
  async function handleSave(body) {
    const saved = id
      ? await updateListing(currentUserId, id, body)
      : await createListing(currentUserId, body)
    navigate('/listings/' + saved.id)
  }

  if (listingRequest.error && listingRequest.error.status === 404) {
    return <NotFoundPage message="This listing does not exist." />
  }

  let content
  if (!currentUser.roles.includes('provider')) {
    content = (
      <EmptyState title="This account is not a provider">
        Only users with the provider role can offer resources. Pick another user in the header.
      </EmptyState>
    )
  } else if (error) {
    content = <ErrorMessage error={error} onRetry={handleRetry} />
  } else if (categoriesRequest.loading || listingRequest.loading) {
    content = <Loading text="Loading the form..." />
  } else if (listing && listing.providerId !== currentUserId) {
    content = (
      <EmptyState title="This is not your listing">
        You can only edit your own listings. <Link to="/my-listings">Go to My listings</Link>
      </EmptyState>
    )
  } else if (listing && listing.status === 'archived') {
    content = (
      <EmptyState title="This listing is archived">
        Archived listings can't be edited. <Link to="/my-listings">Go to My listings</Link>
      </EmptyState>
    )
  } else {
    content = (
      <>
        {!listing && (
          <p className="listing-form-page__intro">
            After creating the listing, add an availability period so people can request it.
          </p>
        )}
        <ListingForm categories={categories} listing={listing} onSave={handleSave} />
      </>
    )
  }

  return (
    <section className="listing-form-page">
      <h1>{id ? 'Edit listing' : 'Add listing'}</h1>
      {content}
    </section>
  )
}
