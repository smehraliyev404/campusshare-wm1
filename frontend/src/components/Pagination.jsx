import './Pagination.css'

// Builds the list of page numbers (and '...' markers if there are many pages)
function buildPageItems(page, totalPages) {
  const items = []
  if (totalPages <= 7) {
    for (let num = 1; num <= totalPages; num = num + 1) {
      items.push(num)
    }
    return items
  }

  items.push(1)

  const start = Math.max(2, page - 1)
  const end = Math.min(totalPages - 1, page + 1)

  if (start > 2) items.push('left-ellipsis')
  for (let num = start; num <= end; num = num + 1) {
    items.push(num)
  }
  if (end < totalPages - 1) items.push('right-ellipsis')

  items.push(totalPages)
  return items
}

export default function Pagination({ page, totalPages, onChange }) {
  if (!totalPages || totalPages <= 1) return null

  const items = buildPageItems(page, totalPages)

  return (
    <nav className="pagination" aria-label="Pagination">
      <div className="pagination__controls">
        <button
          type="button"
          className="pagination__button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          Previous
        </button>

        {items.map((item) => {
          if (typeof item === 'string') {
            return (
              <span key={item} className="pagination__ellipsis" aria-hidden="true">
                ...
              </span>
            )
          }

          const isCurrent = item === page
          return (
            <button
              key={item}
              type="button"
              className={
                isCurrent
                  ? 'pagination__button pagination__button--active'
                  : 'pagination__button'
              }
              aria-current={isCurrent ? 'page' : undefined}
              onClick={() => {
                if (!isCurrent) onChange(item)
              }}
            >
              {item}
            </button>
          )
        })}

        <button
          type="button"
          className="pagination__button"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
        >
          Next
        </button>
      </div>

      <p className="pagination__info">
        Page {page} of {totalPages}
      </p>
    </nav>
  )
}
