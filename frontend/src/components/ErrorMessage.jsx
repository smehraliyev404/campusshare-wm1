import './ErrorMessage.css'

// error: an Error from apiRequest. onRetry: optional, shows a "Try again" button
export default function ErrorMessage({ error, onRetry }) {
  return (
    <div className="error-message" role="alert">
      <p className="error-message__text">{error.message}</p>
      {onRetry && (
        <button type="button" className="error-message__button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}
