import StarRating from './StarRating.jsx'
import './RatingSummary.css'

const RATING_LEVELS = [5, 4, 3, 2, 1]

export default function RatingSummary({ reviews }) {
  if (!reviews || reviews.length === 0) {
    return null
  }

  const total = reviews.length
  const sum = reviews.reduce((acc, review) => acc + review.rating, 0)
  const average = sum / total
  const countLabel = total === 1 ? '1 review' : total + ' reviews'

  const rows = RATING_LEVELS.map((star) => {
    const count = reviews.filter((review) => review.rating === star).length
    const percent = Math.round((count / total) * 100)
    return { star, count, percent }
  })

  return (
    <div className="rating-summary">
      <div className="rating-summary__overview">
        <p className="rating-summary__average">{average.toFixed(1)}</p>
        <StarRating value={average} />
        <p className="rating-summary__total">{countLabel}</p>
      </div>

      <ul className="rating-summary__bars" aria-label="Rating distribution">
        {rows.map((row) => (
          <li key={row.star} className="rating-summary__row">
            <span className="rating-summary__label">{row.star} ★</span>
            <div className="rating-summary__track" aria-hidden="true">
              <div
                className="rating-summary__fill"
                style={{ width: row.percent + '%' }}
              />
            </div>
            <span className="rating-summary__count">{row.count}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
