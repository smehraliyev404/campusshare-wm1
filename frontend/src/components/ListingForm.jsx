import { useState } from 'react'
import { Link } from 'react-router-dom'
import ErrorMessage from './ErrorMessage.jsx'
import './ListingForm.css'

const CONDITIONS = [
  { value: 'new', label: 'New' },
  { value: 'excellent', label: 'Excellent' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'poor', label: 'Poor' },
]

// inputs work with text, so numbers are text here too and are converted in toBody
const EMPTY_VALUES = {
  title: '',
  description: '',
  categoryId: '',
  isFree: false,
  price: '',
  quantity: '1',
  condition: '',
  maxRentalDays: '',
  collectionLocation: '',
  restrictions: '',
  images: '',
}

// listing from the API -> form values, the opposite of toBody
function toValues(listing) {
  return {
    title: listing.title,
    description: listing.description,
    categoryId: listing.categoryId,
    isFree: listing.price === 0,
    price: listing.price === 0 ? '' : (listing.price / 100).toFixed(2),
    quantity: String(listing.quantity),
    condition: listing.attributes.condition,
    maxRentalDays: String(listing.attributes.maxRentalDays),
    collectionLocation: listing.attributes.collectionLocation,
    restrictions: listing.attributes.restrictions || '',
    images: listing.images.join('\n'),
  }
}

// the textarea has one link per line
function toImageList(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
}

// "12.50" or "12,50" -> 1250. The API stores money as whole qəpik
function toQepik(text) {
  return Math.round(Number(text.trim().replace(',', '.')) * 100)
}

// form values -> request body (same shape as a listing in the API)
function toBody(values) {
  const restrictions = values.restrictions.trim()
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    categoryId: values.categoryId,
    price: values.isFree ? 0 : toQepik(values.price),
    quantity: Number(values.quantity),
    images: toImageList(values.images),
    attributes: {
      condition: values.condition,
      maxRentalDays: Number(values.maxRentalDays),
      collectionLocation: values.collectionLocation.trim(),
      restrictions: restrictions === '' ? null : restrictions,
    },
  }
}

function isWholeNumberFromOne(text) {
  // isSafeInteger: JavaScript can't store longer numbers exactly, and the backend rejects them
  return /^\d+$/.test(text.trim()) && Number(text) >= 1 && Number.isSafeInteger(Number(text))
}

// same rules as the backend, so most mistakes are caught before sending
function validate(values) {
  const errors = {}

  const title = values.title.trim()
  if (title.length < 3 || title.length > 120) {
    errors.title = 'Title must be 3 to 120 characters.'
  }

  const description = values.description.trim()
  if (description === '') {
    errors.description = 'Description is required.'
  } else if (description.length > 2000) {
    errors.description = 'Description can be at most 2000 characters.'
  }

  if (values.categoryId === '') errors.categoryId = 'Choose a category.'
  if (values.condition === '') errors.condition = 'Choose the condition.'

  if (!values.isFree) {
    // digits, then optionally a dot or comma and 1-2 more digits
    if (!/^\d+([.,]\d{1,2})?$/.test(values.price.trim())) {
      errors.price = 'Enter a price like 5 or 12.50.'
    } else if (toQepik(values.price) === 0) {
      errors.price = 'For a price of 0, tick "Free to borrow".'
    } else if (!Number.isSafeInteger(toQepik(values.price))) {
      errors.price = 'This price is too high.'
    }
  }

  if (!isWholeNumberFromOne(values.quantity)) {
    errors.quantity = 'Enter a valid whole number, 1 or more.'
  }
  if (!isWholeNumberFromOne(values.maxRentalDays)) {
    errors.maxRentalDays = 'Enter a valid whole number, 1 or more.'
  }

  const collectionLocation = values.collectionLocation.trim()
  if (collectionLocation === '') {
    errors.collectionLocation = 'Say where people collect it.'
  } else if (collectionLocation.length > 2000) {
    errors.collectionLocation = 'Collection place can be at most 2000 characters.'
  }

  if (values.restrictions.trim().length > 2000) {
    errors.restrictions = 'Restrictions can be at most 2000 characters.'
  }

  const images = toImageList(values.images)
  const allValid = images.every(
    (link) => link.startsWith('http://') || link.startsWith('https://') || link.startsWith('/images/')
  )
  if (!allValid) {
    errors.images = 'Every link must start with http:// or https://.'
  } else if (images.some((link, index) => images.indexOf(link) !== index)) {
    errors.images = 'The same link is there twice.'
  }

  return errors
}

// Error from the API -> messages under the fields, or null if it is not about one field
function toFieldErrors(error) {
  // 422: details says which field the backend rejected, e.g. { price: 'Invalid value.' }
  if (error.status === 422 && error.details) return error.details

  // these two can only happen when editing
  if (error.code === 'AVAILABILITY_CAPACITY') {
    return {
      quantity: 'An availability period offers more units than this. Lower its capacity first.',
    }
  }
  if (error.code === 'ACTIVE_TRANSACTIONS_EXIST') {
    return { maxRentalDays: 'An open request or rental is longer than this.' }
  }
  return null
}

// label + input + hint + error. The input itself comes in as children
function Field({ id, label, hint, error, children }) {
  return (
    <div className="listing-form__field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <p className="listing-form__hint">{hint}</p>}
      {error && <p className="listing-form__error">{error}</p>}
    </div>
  )
}

// listing: the one to edit, without it the form starts empty.
// onSave(body): sends the listing to the API. The page decides what happens after that
export default function ListingForm({ categories, listing, onSave }) {
  const [values, setValues] = useState(listing ? toValues(listing) : EMPTY_VALUES)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)

  // one handler for every input: the input's name says which value changes
  function handleChange(event) {
    const { name, type, value, checked } = event.target
    setValues((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
    // the old message is about the old value. The free checkbox decides if a price is needed
    const field = name === 'isFree' ? 'price' : name
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaveError(null)

    const newErrors = validate(values)
    setErrors(newErrors)
    if (Object.keys(newErrors).length > 0) {
      setSaveError(new Error('Some fields need fixing. Check the messages above.'))
      return
    }

    setSaving(true)
    try {
      await onSave(toBody(values))
    } catch (error) {
      const fieldErrors = toFieldErrors(error)
      if (fieldErrors) {
        setErrors(fieldErrors)
        setSaveError(new Error('Some fields were not accepted. Check the messages above.'))
      } else {
        setSaveError(error)
      }
      setSaving(false)
    }
  }

  const submitText = listing ? 'Save changes' : 'Create listing'

  return (
    <form className="listing-form" onSubmit={handleSubmit} noValidate>
      <fieldset className="listing-form__group">
        <legend>The resource</legend>
        <Field id="title" label="Title" error={errors.title}>
          <input id="title" name="title" type="text" value={values.title} onChange={handleChange} />
        </Field>
        <Field
          id="description"
          label="Description"
          hint={values.description.length + ' / 2000'}
          error={errors.description}
        >
          <textarea
            id="description"
            name="description"
            rows="4"
            value={values.description}
            onChange={handleChange}
          />
        </Field>
        <div className="listing-form__row">
          <Field id="categoryId" label="Category" error={errors.categoryId}>
            <select id="categoryId" name="categoryId" value={values.categoryId} onChange={handleChange}>
              <option value="">Choose...</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="condition" label="Condition" error={errors.condition}>
            <select id="condition" name="condition" value={values.condition} onChange={handleChange}>
              <option value="">Choose...</option>
              {CONDITIONS.map((condition) => (
                <option key={condition.value} value={condition.value}>
                  {condition.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field
          id="images"
          label="Image links"
          hint="Optional. One link per line, starting with http:// or https://."
          error={errors.images}
        >
          <textarea id="images" name="images" rows="2" value={values.images} onChange={handleChange} />
        </Field>
      </fieldset>

      <fieldset className="listing-form__group">
        <legend>Price and units</legend>
        <div className="listing-form__checkbox">
          <input id="isFree" name="isFree" type="checkbox" checked={values.isFree} onChange={handleChange} />
          <label htmlFor="isFree">Free to borrow</label>
        </div>
        <div className="listing-form__row">
          <Field id="price" label="Price per day (AZN)" error={errors.price}>
            <input
              id="price"
              name="price"
              type="text"
              inputMode="decimal"
              value={values.isFree ? '' : values.price}
              onChange={handleChange}
              disabled={values.isFree}
            />
          </Field>
          <Field id="quantity" label="Number of units" error={errors.quantity}>
            <input
              id="quantity"
              name="quantity"
              type="text"
              inputMode="numeric"
              value={values.quantity}
              onChange={handleChange}
            />
          </Field>
        </div>
      </fieldset>

      <fieldset className="listing-form__group">
        <legend>Rental rules</legend>
        <div className="listing-form__row">
          <Field id="maxRentalDays" label="Maximum rental days" error={errors.maxRentalDays}>
            <input
              id="maxRentalDays"
              name="maxRentalDays"
              type="text"
              inputMode="numeric"
              value={values.maxRentalDays}
              onChange={handleChange}
            />
          </Field>
          <Field id="collectionLocation" label="Collection place" error={errors.collectionLocation}>
            <input
              id="collectionLocation"
              name="collectionLocation"
              type="text"
              value={values.collectionLocation}
              onChange={handleChange}
            />
          </Field>
        </div>
        <Field
          id="restrictions"
          label="Restrictions"
          hint="Optional, e.g. indoor use only."
          error={errors.restrictions}
        >
          <textarea
            id="restrictions"
            name="restrictions"
            rows="2"
            value={values.restrictions}
            onChange={handleChange}
          />
        </Field>
      </fieldset>

      {saveError && <ErrorMessage error={saveError} />}

      <div className="listing-form__actions">
        <button type="submit" className="listing-form__submit" disabled={saving}>
          {saving ? 'Saving...' : submitText}
        </button>
        <Link to="/my-listings">Cancel</Link>
      </div>
    </form>
  )
}
