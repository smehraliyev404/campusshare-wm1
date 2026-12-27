import { useState } from 'react'
import './ProfileForm.css'

// user from the API -> form values. Inputs need strings, so a missing value becomes ''
function toValues(user) {
  const attributes = user.attributes || {}
  return {
    name: user.name || '',
    location: user.location || '',
    bio: user.bio || '',
    avatarUrl: user.avatarUrl || '',
    universityAffiliation: attributes.universityAffiliation || '',
    communityMembership: attributes.communityMembership || '',
    collectionLocation: attributes.collectionLocation || '',
  }
}

// an empty box means "no value", so we send null and the field is cleared
function emptyToNull(text) {
  const trimmed = text.trim()
  return trimmed === '' ? null : trimmed
}

// form values -> PATCH /users/me body (same shape as the user object)
function toBody(values) {
  return {
    name: values.name.trim(),
    location: emptyToNull(values.location),
    bio: emptyToNull(values.bio),
    avatarUrl: emptyToNull(values.avatarUrl),
    attributes: {
      universityAffiliation: emptyToNull(values.universityAffiliation),
      communityMembership: emptyToNull(values.communityMembership),
      collectionLocation: emptyToNull(values.collectionLocation),
    },
  }
}

// same rules as the backend, so most mistakes are caught before sending
function validate(values) {
  const errors = {}
  const name = values.name.trim()
  if (name === '') {
    errors.name = 'Name is required.'
  } else if (name.length > 120) {
    errors.name = 'Name can be at most 120 characters.'
  }

  const avatarUrl = values.avatarUrl.trim()
  const validStart =
    avatarUrl.startsWith('http://') || avatarUrl.startsWith('https://') || avatarUrl.startsWith('/images/')
  if (avatarUrl !== '' && !validStart) {
    errors.avatarUrl = 'Use a full link starting with http:// or https://.'
  }

  if (values.bio.length > 2000) {
    errors.bio = 'Bio can be at most 2000 characters.'
  }
  return errors
}

// one labelled text input with its error underneath
function TextField({ id, label, value, error, onChange, hint }) {
  return (
    <div className="profile-form__field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} type="text" value={value} onChange={onChange} />
      {hint && <p className="profile-form__hint">{hint}</p>}
      {error && <p className="profile-form__error">{error}</p>}
    </div>
  )
}

// user: the profile to edit. onSave(body): saves it and returns the updated user
export default function ProfileForm({ user, onSave }) {
  const [values, setValues] = useState(() => toValues(user))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [saved, setSaved] = useState(false)

  // one handler for every input: the input's name says which value changes
  function handleChange(event) {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    setSaved(false)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaved(false)
    setSaveError(null)

    const newErrors = validate(values)
    setErrors(newErrors)
    if (Object.keys(newErrors).length > 0) return

    setSaving(true)
    try {
      const updatedUser = await onSave(toBody(values))
      setValues(toValues(updatedUser))
      setSaved(true)
    } catch (error) {
      // 422 VALIDATION_ERROR: details says which field the backend rejected, e.g. { avatarUrl: 'Invalid value.' }
      if (error.status === 422 && error.details) {
        setErrors(error.details)
        setSaveError(new Error('Some fields were not accepted. Check the messages above.'))
      } else {
        setSaveError(error)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="profile-form" onSubmit={handleSubmit} noValidate>
      <fieldset className="profile-form__group">
        <legend>About you</legend>
        <TextField id="name" label="Name" value={values.name} error={errors.name} onChange={handleChange} />
        <TextField id="location" label="Location" value={values.location} error={errors.location} onChange={handleChange} />
        <div className="profile-form__field">
          <label htmlFor="bio">Bio</label>
          <textarea id="bio" name="bio" rows="4" value={values.bio} onChange={handleChange} />
          <p className="profile-form__hint">{values.bio.length} / 2000</p>
          {errors.bio && <p className="profile-form__error">{errors.bio}</p>}
        </div>
        <TextField
          id="avatarUrl"
          label="Avatar image link"
          value={values.avatarUrl}
          error={errors.avatarUrl}
          onChange={handleChange}
          hint="Optional. A link to a picture, e.g. https://.../me.jpg"
        />
      </fieldset>

      <fieldset className="profile-form__group">
        <legend>Campus details</legend>
        <TextField
          id="universityAffiliation"
          label="University"
          value={values.universityAffiliation}
          error={errors.universityAffiliation}
          onChange={handleChange}
        />
        <TextField
          id="communityMembership"
          label="Community or club"
          value={values.communityMembership}
          error={errors.communityMembership}
          onChange={handleChange}
        />
        <TextField
          id="collectionLocation"
          label="Usual collection place"
          value={values.collectionLocation}
          error={errors.collectionLocation}
          onChange={handleChange}
          hint="Where borrowers usually pick up your items, e.g. Student Center."
        />
      </fieldset>

      {saveError && (
        <p className="profile-form__error" role="alert">
          {saveError.message}
        </p>
      )}
      {saved && (
        <p className="profile-form__success" role="status">
          Profile saved.
        </p>
      )}

      <button type="submit" className="profile-form__submit" disabled={saving}>
        {saving ? 'Saving...' : 'Save profile'}
      </button>
    </form>
  )
}
