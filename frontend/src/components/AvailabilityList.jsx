import { formatDate, rentalDays } from '../utils/dates.js'
import EmptyState from './EmptyState.jsx'
import './AvailabilityList.css'

export default function AvailabilityList({
  periods,
  readOnly = false,
  disabled = false,
  busyPeriodId = null,
  busyAction = null,
  confirmingDeleteId = null,
  onEdit,
  onToggleStatus,
  onRequestDelete,
  onConfirmDelete,
  onCancelDelete,
}) {
  if (periods.length === 0) {
    return (
      <EmptyState title="No availability periods yet">
        <p>
          {readOnly
            ? 'This listing has no recorded availability periods.'
            : 'Add an availability period so borrowers can request this resource.'}
        </p>
      </EmptyState>
    )
  }

  // Copy before sorting so we never mutate the array from props/state
  const sortedPeriods = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const hasActions = !readOnly && Boolean(onEdit || onToggleStatus || onRequestDelete)

  return (
    <div className="availability-list">
      {sortedPeriods.map((period) => {
        const days = rentalDays(period.startDate, period.endDate)
        const durationLabel = days + (days === 1 ? ' day' : ' days')
        const capacityLabel = period.capacity + (period.capacity === 1 ? ' unit' : ' units')
        const availableLabel = period.expired
          ? '0 units (expired)'
          : period.availableQuantity + (period.availableQuantity === 1 ? ' unit' : ' units')
        const isRowBusy = busyPeriodId === period.id
        const isActionDisabled = disabled || Boolean(busyPeriodId)
        const isActive = period.status === 'active'
        const isConfirmingDelete = confirmingDeleteId === period.id

        return (
          <article key={period.id} className="availability-list__item">
            <div className="availability-list__header">
              <h3 className="availability-list__dates">
                {formatDate(period.startDate)} to {formatDate(period.endDate)}
              </h3>
              <div className="availability-list__badges">
                <span
                  className={
                    isActive
                      ? 'availability-list__badge availability-list__badge--active'
                      : 'availability-list__badge availability-list__badge--inactive'
                  }
                >
                  {isActive ? 'Active' : 'Inactive'}
                </span>
                {period.expired && (
                  <span className="availability-list__badge availability-list__badge--muted">
                    Expired
                  </span>
                )}
                {period.overdue && (
                  <span className="availability-list__badge availability-list__badge--danger">
                    Overdue rental
                  </span>
                )}
                {period.commitmentConflict && (
                  <span className="availability-list__badge availability-list__badge--danger">
                    Capacity conflict
                  </span>
                )}
              </div>
            </div>

            <dl className="availability-list__meta">
              <div className="availability-list__meta-item">
                <dt>Duration</dt>
                <dd>{durationLabel}</dd>
              </div>
              <div className="availability-list__meta-item">
                <dt>Period capacity</dt>
                <dd>{capacityLabel}</dd>
              </div>
              <div className="availability-list__meta-item">
                <dt>Best daily availability</dt>
                <dd>{availableLabel}</dd>
              </div>
              <div className="availability-list__meta-item">
                <dt>Requestable</dt>
                <dd>{period.requestable ? 'Yes' : 'No'}</dd>
              </div>
            </dl>

            {period.overdue && (
              <p className="availability-list__warning" role="alert">
                An unreturned overdue rental is still holding capacity during this period.
              </p>
            )}

            {period.commitmentConflict && (
              <p className="availability-list__warning" role="alert">
                Confirmed or active rentals exceed this period capacity on at least one day.
              </p>
            )}

            {hasActions && !isConfirmingDelete && (
              <div className="availability-list__actions">
                {onEdit && (
                  <button
                    type="button"
                    className="availability-list__button"
                    onClick={() => onEdit(period)}
                    disabled={isActionDisabled}
                  >
                    Edit
                  </button>
                )}
                {onToggleStatus && (
                  <button
                    type="button"
                    className="availability-list__button"
                    onClick={() => onToggleStatus(period)}
                    disabled={isActionDisabled}
                  >
                    {isRowBusy && busyAction === 'toggle'
                      ? 'Saving...'
                      : isActive
                        ? 'Deactivate'
                        : 'Activate'}
                  </button>
                )}
                {onRequestDelete && (
                  <button
                    type="button"
                    className="availability-list__button availability-list__button--danger"
                    onClick={() => onRequestDelete(period)}
                    disabled={isActionDisabled}
                  >
                    Delete
                  </button>
                )}
              </div>
            )}

            {hasActions && isConfirmingDelete && (
              <div className="availability-list__confirm" role="region" aria-label="Confirm delete">
                <p className="availability-list__confirm-text">
                  Remove this period? Periods referenced by past rentals are kept as inactive.
                </p>
                <div className="availability-list__confirm-actions">
                  <button
                    type="button"
                    className="availability-list__button availability-list__button--danger-solid"
                    onClick={() => onConfirmDelete(period)}
                    disabled={isActionDisabled}
                  >
                    {isRowBusy && busyAction === 'delete' ? 'Deleting...' : 'Confirm delete'}
                  </button>
                  <button
                    type="button"
                    className="availability-list__button"
                    onClick={onCancelDelete}
                    disabled={isActionDisabled}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}
