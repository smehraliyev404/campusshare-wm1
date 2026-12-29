import { formatDate } from '../utils/dates.js'
import { formatAZN } from '../utils/money.js'
import { calculateRentalEstimate } from '../utils/pricing.js'
import ErrorMessage from './ErrorMessage.jsx'
import './RequestSummary.css'

function formatCondition(condition) {
  if (!condition) return ''
  return condition.charAt(0).toUpperCase() + condition.slice(1)
}

export default function RequestSummary({
  listing,
  startDate,
  endDate,
  quantity,
  consumerNote,
  estimate,
  onBack,
  onConfirm,
  submitting = false,
  error,
}) {
  const attributes = listing.attributes || {}
  const pricing =
    estimate ||
    calculateRentalEstimate({
      dailyPrice: listing.price,
      startDate,
      endDate,
      quantity,
    })

  const trimmedNote = typeof consumerNote === 'string' ? consumerNote.trim() : ''
  const dayCount = pricing ? pricing.days : null
  const dateRangeLabel =
    formatDate(startDate) +
    ' to ' +
    formatDate(endDate) +
    (dayCount ? ' (' + dayCount + (dayCount === 1 ? ' day' : ' days') + ')' : '')
  const qtyNumber = Number(quantity)
  const quantityLabel = qtyNumber + (qtyNumber === 1 ? ' unit' : ' units')
  const dailyPriceLabel =
    listing.price === 0 ? 'Free' : formatAZN(listing.price) + ' / day'

  return (
    <section className="request-summary" aria-label="Rental request summary">
      <h2 className="request-summary__title">Review your rental request</h2>

      <dl className="request-summary__details">
        <div className="request-summary__row">
          <dt>Resource</dt>
          <dd>{listing.title}</dd>
        </div>

        {attributes.condition && (
          <div className="request-summary__row">
            <dt>Condition</dt>
            <dd>{formatCondition(attributes.condition)}</dd>
          </div>
        )}

        {attributes.collectionLocation && (
          <div className="request-summary__row">
            <dt>Collection location</dt>
            <dd>{attributes.collectionLocation}</dd>
          </div>
        )}

        {attributes.restrictions && (
          <div className="request-summary__row">
            <dt>Restrictions</dt>
            <dd>{attributes.restrictions}</dd>
          </div>
        )}

        <div className="request-summary__row">
          <dt>Rental dates</dt>
          <dd>{dateRangeLabel}</dd>
        </div>

        <div className="request-summary__row">
          <dt>Quantity</dt>
          <dd>{quantityLabel}</dd>
        </div>

        {trimmedNote && (
          <div className="request-summary__row">
            <dt>Note to provider</dt>
            <dd>{trimmedNote}</dd>
          </div>
        )}
      </dl>

      {pricing && (
        <div className="request-summary__pricing">
          <div className="request-summary__price-line">
            <span>Daily price</span>
            <span>{dailyPriceLabel}</span>
          </div>
          <div className="request-summary__price-line">
            <span>Calculation</span>
            <span className="request-summary__formula">{pricing.formula}</span>
          </div>
          <div className="request-summary__total">
            <span>Estimated total</span>
            <span
              className={
                pricing.isFree
                  ? 'request-summary__total-value request-summary__total-value--free'
                  : 'request-summary__total-value'
              }
            >
              {pricing.isFree ? 'Free' : formatAZN(pricing.totalQepik)}
            </span>
          </div>
          <p className="request-summary__note">
            Estimated total only. The server calculates and locks the final price when you
            submit.
          </p>
        </div>
      )}

      {error && <ErrorMessage error={error} />}

      <div className="request-summary__actions">
        {onBack && (
          <button
            type="button"
            className="request-summary__back"
            onClick={onBack}
            disabled={submitting}
          >
            Back to edit
          </button>
        )}
        {onConfirm && (
          <button
            type="button"
            className="request-summary__confirm"
            onClick={onConfirm}
            disabled={submitting || !pricing}
          >
            {submitting ? 'Submitting...' : 'Confirm request'}
          </button>
        )}
      </div>
    </section>
  )
}
