import { useState } from 'react'
import { updateTransactionStatus } from '../api/transactions.js'
import { getAllowedActions, isTerminalStatus } from '../utils/status.js'
import { formatDate, todayISO } from '../utils/dates.js'
import './TransactionActions.css'

function formatActionError(error, transaction) {
  if (!error) {
    return 'Something went wrong while updating this rental.'
  }

  if (error.code === 'INSUFFICIENT_CAPACITY') {
    const details = error.details || {}
    if (
      typeof details.requestedQuantity === 'number' &&
      typeof details.availableQuantity === 'number'
    ) {
      return (
        'Not enough capacity to approve this request (requested ' +
        details.requestedQuantity +
        ', only ' +
        details.availableQuantity +
        ' available for these dates).'
      )
    }
    return error.message || 'Not enough capacity available to approve this request.'
  }

  if (error.code === 'AVAILABILITY_EXPIRED') {
    return 'Cannot approve this request because the rental start date has already passed.'
  }

  if (error.code === 'AVAILABILITY_INACTIVE') {
    return 'Cannot approve this request because its availability period is no longer active.'
  }

  if (error.code === 'LISTING_INACTIVE') {
    return 'Cannot approve this request because this listing is no longer active.'
  }

  if (error.code === 'INVALID_TRANSACTION_TIME') {
    const dates = transaction && transaction.requestDetails
    if (dates && dates.startDate && dates.endDate) {
      return (
        'This action is only allowed during the rental period (' +
        formatDate(dates.startDate) +
        ' - ' +
        formatDate(dates.endDate) +
        ').'
      )
    }
    return error.message || 'This action is outside the allowed rental schedule.'
  }

  if (error.code === 'INVALID_STATUS_TRANSITION') {
    return 'This rental status has changed, so that action is no longer valid. The page has been refreshed.'
  }

  return error.message || 'Could not update the rental status.'
}

function getNoActionsMessage(transaction, currentUserId) {
  if (isTerminalStatus(transaction.status)) {
    return 'This rental is finished. No further actions are available.'
  }
  if (transaction.status === 'in_progress' && transaction.consumerId === currentUserId) {
    return 'The provider will mark this resource as returned once you hand it back.'
  }
  return 'No actions are available for your account at this status.'
}

export default function TransactionActions({
  transaction,
  currentUserId,
  refreshing = false,
  onUpdated,
  onConflict,
}) {
  const [pendingAction, setPendingAction] = useState(null)
  const [reason, setReason] = useState('')
  const [submittingStatus, setSubmittingStatus] = useState(null)
  const [actionError, setActionError] = useState(null)

  const allowedActions = getAllowedActions(transaction, currentUserId)
  const submitting = submittingStatus !== null
  const busy = submitting || Boolean(refreshing)

  // Derived during render: close a reason form automatically if the status moved on
  const activeReasonAction =
    pendingAction && allowedActions.some((item) => item.status === pendingAction.status)
      ? pendingAction
      : null

  const isProvider = transaction.providerId === currentUserId
  const startDate =
    transaction.requestDetails && transaction.requestDetails.startDate
      ? transaction.requestDetails.startDate
      : null
  const showCollectionHint =
    transaction.status === 'confirmed' &&
    isProvider &&
    Boolean(startDate) &&
    todayISO() < startDate

  async function runTransition(action, reasonText) {
    if (busy) return
    setSubmittingStatus(action.status)
    setActionError(null)

    try {
      const updated = await updateTransactionStatus(
        currentUserId,
        transaction.id,
        action.status,
        reasonText
      )
      setPendingAction(null)
      setReason('')
      if (onUpdated) {
        onUpdated(updated)
      }
    } catch (err) {
      setActionError(formatActionError(err, transaction))
      if (err.status === 409 && onConflict) {
        onConflict()
      }
    } finally {
      setSubmittingStatus(null)
    }
  }

  function handleActionClick(action) {
    if (busy) return
    setActionError(null)
    if (action.needsReason) {
      setPendingAction(action)
      setReason('')
      return
    }
    setPendingAction(null)
    setReason('')
    runTransition(action, null)
  }

  function handleReasonSubmit(event) {
    event.preventDefault()
    if (!activeReasonAction || busy) return
    runTransition(activeReasonAction, reason)
  }

  function handleCancelReason() {
    if (busy) return
    setPendingAction(null)
    setReason('')
  }

  return (
    <section
      className="transaction-actions"
      aria-labelledby="transaction-actions-heading"
    >
      <h2 id="transaction-actions-heading" className="transaction-actions__title">
        Actions
      </h2>

      {actionError && (
        <div className="transaction-actions__error" role="alert">
          <p className="transaction-actions__error-text">{actionError}</p>
        </div>
      )}

      {allowedActions.length === 0 ? (
        <p className="transaction-actions__empty">
          {getNoActionsMessage(transaction, currentUserId)}
        </p>
      ) : (
        <>
          <div className="transaction-actions__buttons">
            {allowedActions.map((action) => (
              <button
                key={action.status}
                type="button"
                disabled={busy}
                className={
                  'transaction-actions__btn transaction-actions__btn--' + action.variant
                }
                onClick={() => handleActionClick(action)}
              >
                {submittingStatus === action.status ? 'Updating...' : action.label}
              </button>
            ))}
          </div>

          {showCollectionHint && (
            <p className="transaction-actions__hint">
              Collection can be marked once the rental starts on {formatDate(startDate)}.
            </p>
          )}

          {activeReasonAction && (
            <form
              className="transaction-actions__form"
              onSubmit={handleReasonSubmit}
            >
              <p className="transaction-actions__form-title">
                {activeReasonAction.label}
              </p>
              <label
                htmlFor="transaction-action-reason"
                className="transaction-actions__label"
              >
                Reason (optional)
              </label>
              <textarea
                id="transaction-action-reason"
                className="transaction-actions__textarea"
                rows={3}
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                disabled={busy}
                placeholder={
                  activeReasonAction.status === 'rejected'
                    ? 'Explain why this request cannot be approved...'
                    : 'Explain why this rental is being cancelled...'
                }
              />
              <div className="transaction-actions__form-actions">
                <button
                  type="submit"
                  disabled={busy}
                  className="transaction-actions__btn transaction-actions__btn--danger"
                >
                  {submittingStatus === activeReasonAction.status
                    ? 'Updating...'
                    : 'Confirm ' + activeReasonAction.label.toLowerCase()}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="transaction-actions__btn transaction-actions__btn--secondary"
                  onClick={handleCancelReason}
                >
                  Back
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  )
}
