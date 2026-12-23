import { Link } from 'react-router-dom'
import StarRating from './StarRating.jsx'
import EmptyState from './EmptyState.jsx'
import { formatDate } from '../utils/dates.js'
import './ReviewList.css'

export default function ReviewList({ reviews, authorNames = {} }) {
  if (!reviews || reviews.length === 0) {
    return (
      <EmptyState title="No reviews yet">
        This resource has not received any reviews yet.
      </EmptyState>
    )
  }

  // Copy before sorting so the incoming reviews prop is never mutated
  const sortedReviews = [...reviews].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  )

  return (
    <ul className="review-list">
      {sortedReviews.map((review) => {
        const authorName = authorNames[review.authorId] || review.authorId
        const isEdited = Boolean(
          review.updatedAt && review.updatedAt !== review.createdAt
        )
        const hasComment = Boolean(review.comment && review.comment.trim())

        return (
          <li key={review.id} className="review-list__item">
            <article className="review-list__card">
              <header className="review-list__header">
                <div className="review-list__author-group">
                  <Link
                    to={'/users/' + review.authorId}
                    className="review-list__author"
                  >
                    {authorName}
                  </Link>
                  <StarRating value={review.rating} />
                </div>
                <p className="review-list__date">
                  {formatDate(review.createdAt)}
                  {isEdited && (
                    <span className="review-list__edited"> (edited)</span>
                  )}
                </p>
              </header>

              {hasComment && (
                <p className="review-list__comment">{review.comment}</p>
              )}
            </article>
          </li>
        )
      })}
    </ul>
  )
}
