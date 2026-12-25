import { useNavigate, useParams } from 'react-router-dom'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import { useAsync } from '../hooks/useAsync.js'
import { getCategories } from '../api/categories.js'
import { createListing } from '../api/listings.js'
import Loading from '../components/Loading.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ListingForm from '../components/ListingForm.jsx'
import './ListingFormPage.css'

export default function ListingFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { currentUser, currentUserId } = useCurrentUser()
  const { data: categories, error, reload } = useAsync(getCategories, [])

  // the details page shows the owner the new listing and the link to add availability
  async function handleCreate(body) {
    const listing = await createListing(currentUserId, body)
    navigate('/listings/' + listing.id)
  }

  // /my-listings/:id/edit uses this page too
  if (id) {
    return <h1>Edit listing</h1>
  }

  let content
  if (!currentUser.roles.includes('provider')) {
    content = (
      <EmptyState title="This account is not a provider">
        Only users with the provider role can offer resources. Pick another user in the header.
      </EmptyState>
    )
  } else if (error) {
    content = <ErrorMessage error={error} onRetry={reload} />
  } else if (!categories) {
    content = <Loading text="Loading categories..." />
  } else {
    content = (
      <>
        <p className="listing-form-page__intro">
          After creating the listing, add an availability period so people can request it.
        </p>
        <ListingForm categories={categories} onSave={handleCreate} />
      </>
    )
  }

  return (
    <section className="listing-form-page">
      <h1>Add listing</h1>
      {content}
    </section>
  )
}
