import { useState } from 'react'
import './WaitlistEntryActions.css'

export default function WaitlistEntryActions({
  entry,
  disabled = false,
  busyType = null,
  onRequestNow,
  onLeave,
}) {
  const [confirmingLeave, setConfirmingLeave] = useState(false)

  // Only active waiting entries (not expired, not closed) can be requested or left
  const isActiveWaiting =
    entry.status === 'waiting' && !entry.expired && !entry.closed
  const canRequestNow =
    isActiveWaiting && Boolean(entry.ready) && Boolean(entry.availabilityId)

  if (!isActiveWaiting) {
    return null
  }

  // Close inline leave confirmation if a request action starts
  const showConfirm = confirmingLeave && busyType !== 'request'

  function handleRequestClick() {
    if (disabled || !onRequestNow) return
    setConfirmingLeave(false)
    onRequestNow(entry)
  }

  async function handleConfirmLeave() {
    if (disabled || !onLeave) return
    await onLeave(entry)
    setConfirmingLeave(false)
  }

  if (showConfirm) {
    return (
      <div className="waitlist-actions waitlist-actions--confirm">
        <p className="waitlist-actions__prompt">Leave this waiting list?</p>
        <div className="waitlist-actions__confirm-buttons">
          <button
            type="button"
            className="waitlist-actions__btn waitlist-actions__btn--danger-solid"
            onClick={handleConfirmLeave}
            disabled={disabled}
          >
            {busyType === 'leave' ? 'Leaving...' : 'Yes, leave'}
          </button>
          <button
            type="button"
            className="waitlist-actions__btn waitlist-actions__btn--secondary"
            onClick={() => setConfirmingLeave(false)}
            disabled={disabled}
          >
            Cancel
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="waitlist-actions">
      {canRequestNow && (
        <button
          type="button"
          className="waitlist-actions__btn waitlist-actions__btn--primary"
          onClick={handleRequestClick}
          disabled={disabled}
        >
          {busyType === 'request' ? 'Requesting...' : 'Request now'}
        </button>
      )}
      <button
        type="button"
        className="waitlist-actions__btn waitlist-actions__btn--danger"
        onClick={() => setConfirmingLeave(true)}
        disabled={disabled}
      >
        {busyType === 'leave' ? 'Leaving...' : 'Leave'}
      </button>
    </div>
  )
}
