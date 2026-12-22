import './StarRating.css'

const STARS = [1, 2, 3, 4, 5]

// Displays a 1-5 star rating using whole visual stars (floored) and an exact accessible label
export default function StarRating({ value }) {
  const numericValue = Number(value) || 0
  const clamped = Math.max(0, Math.min(5, numericValue))
  const filledCount = Math.floor(clamped)
  const labelValue = Number.isInteger(clamped) ? String(clamped) : clamped.toFixed(1)

  return (
    <span className="star-rating" aria-label={labelValue + ' out of 5 stars'}>
      {STARS.map((star) => {
        const filled = star <= filledCount
        return (
          <span
            key={star}
            className={
              filled
                ? 'star-rating__star star-rating__star--filled'
                : 'star-rating__star star-rating__star--empty'
            }
            aria-hidden="true"
          >
            {filled ? '★' : '☆'}
          </span>
        )
      })}
    </span>
  )
}
