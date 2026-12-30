import { useState } from 'react'
import { createReview, updateReview } from '../api/reviews.js'
import ErrorMessage from './ErrorMessage.jsx'
import './ReviewForm.css'

const RATINGS = [
  { value: 1, label: '1 - Poor' },
  { value: 2, label: '2 - Fair' },
  { value: 3, label: '3 - Good' },
  { value: 4, label: '4 - Very good' },
  { value: 5, label: '5 - Excellent' },
]

const MAX_COMMENT_LENGTH = 2000

// Keep backend error details while giving clear guidance for review business rules
function formatReviewError(error, isEditing) {
  if (!error) return null

  if (error.code === 'DUPLICATE_REVIEW') {
    return {
      ...error,
      message:
        error.message +
        ' Only one review is allowed per completed rental. Refreshing to show the existing review.',
    }
  }

  if (error.code === 'INVALID_STATUS_TRANSITION') {
    return {
      ...error,
      message:
        error.message + ' Reviews can only be submitted after the rental is marked returned.',
    }
  }

  if (error.code === 'FORBIDDEN') {
    return {
      ...error,
      message: isEditing
        ? 'You can only edit reviews written by your own account.'
        : 'Only the requester of this completed rental can submit a review.',
    }
  }

  return error
}

export default function ReviewForm({
  transactionId,
  existingReview = null,
  currentUserId,
  onSaved,
  onCancel,
  onDuplicate,
}) {
  const isEditing = Boolean(existingReview)
  const [rating, setRating] = useState(existingReview ? existingReview.rating : 0)
  const [comment, setComment] = useState(
    existingReview && existingReview.comment ? existingReview.comment : ''
  )
  const [fieldErrors, setFieldErrors] = useState({})
  const [serverError, setServerError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const idPrefix = isEditing
    ? 'review-edit-' + existingReview.id
    : 'review-new-' + (transactionId || 'form')
  const commentId = idPrefix + '-comment'
  const ratingGroupName = idPrefix + '-rating'

  const serverDetails = serverError && serverError.details ? serverError.details : {}
  const ratingError = fieldErrors.rating || serverDetails.rating
  const commentError = fieldErrors.comment || serverDetails.comment
  const commentLength = comment.length

  function clearFieldError(name) {
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }))
    }
    if (serverError) {
      setServerError(null)
    }
  }

  function validate() {
    const errors = {}

    if (!Number.isSafeInteger(rating) || rating < 1 || rating > 5) {
      errors.rating = 'Select a whole-number rating from 1 to 5.'
    }

    if (comment.trim().length > MAX_COMMENT_LENGTH) {
      errors.comment =
        'Comment must be at most ' + MAX_COMMENT_LENGTH + ' characters.'
    }

    return errors
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return

    const errors = validate()
    setFieldErrors(errors)
    setServerError(null)
    if (Object.keys(errors).length > 0) return

    const trimmedComment = comment.trim()
    const payload = {
      rating,
      comment: trimmedComment ? trimmedComment : null,
    }

    setSubmitting(true)
    try {
      const savedReview = isEditing
        ? await updateReview(currentUserId, existingReview.id, payload)
        : await createReview(currentUserId, {
            transactionId,
            ...payload,
          })

      if (onSaved) {
        onSaved(savedReview)
      }
    } catch (error) {
      setServerError(formatReviewError(error, isEditing))
      if (error.code === 'DUPLICATE_REVIEW' && onDuplicate) {
        onDuplicate()
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="review-form" onSubmit={handleSubmit} noValidate>
      <h3 className="review-form__title">
        {isEditing ? 'Edit your review' : 'Leave a review'}
      </h3>

      {serverError && <ErrorMessage error={serverError} />}

      <fieldset className="review-form__fieldset" disabled={submitting}>
        <legend className="review-form__legend">Rating (1 to 5)</legend>

        <div className="review-form__ratings">
          {RATINGS.map((option) => {
            const optionId = ratingGroupName + '-' + option.value
            const isSelected = rating === option.value
            return (
              <label
                key={option.value}
                htmlFor={optionId}
                className={
                  isSelected
                    ? 'review-form__rating-option review-form__rating-option--selected'
                    : 'review-form__rating-option'
                }
              >
                <input
                  id={optionId}
                  type="radio"
                  name={ratingGroupName}
                  value={option.value}
                  checked={isSelected}
                  onChange={() => {
                    setRating(option.value)
                    clearFieldError('rating')
                  }}
                  className="review-form__radio"
                />
                <span className="review-form__rating-text">{option.label}</span>
              </label>
            )
          })}
        </div>

        {ratingError && (
          <p className="review-form__error" role="alert">
            {ratingError}
          </p>
        )}
      </fieldset>

      <div className="review-form__field">
        <label htmlFor={commentId} className="review-form__label">
          Comment (optional)
        </label>
        <textarea
          id={commentId}
          className="review-form__textarea"
          rows={4}
          value={comment}
          onChange={(event) => {
            setComment(event.target.value)
            clearFieldError('comment')
          }}
          disabled={submitting}
          placeholder="Share how the resource condition and handover went..."
        />
        <p className="review-form__counter">
          {commentLength} / {MAX_COMMENT_LENGTH} characters
        </p>
        {commentError && (
          <p className="review-form__error" role="alert">
            {commentError}
          </p>
        )}
      </div>

      <div className="review-form__actions">
        <button
          type="submit"
          className="review-form__submit"
          disabled={submitting}
        >
          {submitting
            ? isEditing
              ? 'Saving...'
              : 'Submitting...'
            : isEditing
              ? 'Save changes'
              : 'Submit review'}
        </button>

        {onCancel && (
          <button
            type="button"
            className="review-form__cancel"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
