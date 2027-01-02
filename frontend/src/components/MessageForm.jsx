import { useState } from 'react'
import { sendMessage } from '../api/messages.js'
import ErrorMessage from './ErrorMessage.jsx'
import './MessageForm.css'

const MAX_MESSAGE_LENGTH = 2000

function formatSendError(error) {
  if (!error) return null
  if (error.code === 'FORBIDDEN') {
    return {
      ...error,
      message: 'Only the two participants of this conversation can send messages.',
    }
  }
  return error
}

export default function MessageForm({
  conversationId,
  currentUserId,
  disabled = false,
  onSent,
}) {
  const [text, setText] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [serverError, setServerError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const inputId = 'message-form-text-' + conversationId
  const trimmedLength = text.trim().length
  const serverDetails = serverError && serverError.details ? serverError.details : {}
  const activeFieldError = fieldError || serverDetails.text || ''
  const isDisabled = submitting || disabled

  function handleChange(event) {
    setText(event.target.value)
    if (fieldError) setFieldError('')
    if (serverError) setServerError(null)
  }

  function validate(value) {
    const trimmed = value.trim()
    if (!trimmed) {
      return 'Write a message before sending.'
    }
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      return 'Message must be at most ' + MAX_MESSAGE_LENGTH + ' characters.'
    }
    return ''
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isDisabled) return

    const validationError = validate(text)
    if (validationError) {
      setFieldError(validationError)
      setServerError(null)
      return
    }

    setFieldError('')
    setServerError(null)
    setSubmitting(true)

    try {
      const savedMessage = await sendMessage(currentUserId, conversationId, text.trim())
      setText('')
      if (onSent) {
        onSent(savedMessage)
      }
    } catch (error) {
      // Keep the typed text in the box when sending fails so nothing is lost
      setServerError(formatSendError(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="message-form" onSubmit={handleSubmit} noValidate>
      {serverError && <ErrorMessage error={serverError} />}

      <div className="message-form__field">
        <label htmlFor={inputId} className="message-form__label">
          New message
        </label>
        <textarea
          id={inputId}
          className="message-form__textarea"
          rows={3}
          value={text}
          onChange={handleChange}
          disabled={isDisabled}
          placeholder="Write your message here..."
        />
        <div className="message-form__meta">
          <p className="message-form__counter">
            {trimmedLength} / {MAX_MESSAGE_LENGTH} characters
          </p>
        </div>
        {activeFieldError && (
          <p className="message-form__error" role="alert">
            {activeFieldError}
          </p>
        )}
      </div>

      <div className="message-form__actions">
        <button
          type="submit"
          className="message-form__submit"
          disabled={isDisabled}
        >
          {submitting ? 'Sending...' : 'Send message'}
        </button>
      </div>
    </form>
  )
}
