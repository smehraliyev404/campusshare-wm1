import { todayISO } from '../utils/dates.js'
import './FilterBar.css'

const CONDITION_OPTIONS = [
  { value: '', label: 'Any condition' },
  { value: 'new', label: 'New' },
  { value: 'excellent', label: 'Excellent' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'poor', label: 'Poor' },
]

export default function FilterBar({
  filters,
  categories,
  validationError,
  onFilterChange,
  onReset,
}) {
  function handleSubmit(event) {
    event.preventDefault()
  }

  const today = todayISO()
  const minEndDate = filters.startDate && filters.startDate > today ? filters.startDate : today

  return (
    <form
      className="filter-bar"
      onSubmit={handleSubmit}
      aria-label="Search, filter and sort resources"
    >
      <div className="filter-bar__grid">
        <div className="filter-bar__field filter-bar__field--wide">
          <label htmlFor="filter-search" className="filter-bar__label">
            Search
          </label>
          <input
            id="filter-search"
            type="search"
            className="filter-bar__input"
            placeholder="Search title or description..."
            value={filters.search}
            onChange={(event) => onFilterChange('search', event.target.value)}
          />
        </div>

        <div className="filter-bar__field">
          <label htmlFor="filter-category" className="filter-bar__label">
            Category
          </label>
          <select
            id="filter-category"
            className="filter-bar__input"
            value={filters.categoryId}
            onChange={(event) => onFilterChange('categoryId', event.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-bar__field">
          <label htmlFor="filter-condition" className="filter-bar__label">
            Condition
          </label>
          <select
            id="filter-condition"
            className="filter-bar__input"
            value={filters.condition}
            onChange={(event) => onFilterChange('condition', event.target.value)}
          >
            {CONDITION_OPTIONS.map((option) => (
              <option key={option.value || 'any'} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-bar__field">
          <label htmlFor="filter-min-price" className="filter-bar__label">
            Min price (AZN/day)
          </label>
          <input
            id="filter-min-price"
            type="number"
            min="0"
            step="0.5"
            className="filter-bar__input"
            placeholder="0"
            value={filters.minPrice}
            onChange={(event) => onFilterChange('minPrice', event.target.value)}
          />
        </div>

        <div className="filter-bar__field">
          <label htmlFor="filter-max-price" className="filter-bar__label">
            Max price (AZN/day)
          </label>
          <input
            id="filter-max-price"
            type="number"
            min="0"
            step="0.5"
            className="filter-bar__input"
            placeholder="Any"
            value={filters.maxPrice}
            onChange={(event) => onFilterChange('maxPrice', event.target.value)}
          />
        </div>

        <div className="filter-bar__field">
          <label htmlFor="filter-max-rental-days" className="filter-bar__label">
            Min. rental days
          </label>
          <input
            id="filter-max-rental-days"
            type="number"
            min="1"
            step="1"
            className="filter-bar__input"
            placeholder="Any"
            value={filters.maxRentalDays}
            onChange={(event) => onFilterChange('maxRentalDays', event.target.value)}
          />
        </div>
      </div>

      <fieldset className="filter-bar__dates">
        <legend className="filter-bar__legend">Available for rental dates (optional)</legend>
        <div className="filter-bar__dates-grid">
          <div className="filter-bar__field">
            <label htmlFor="filter-start-date" className="filter-bar__label">
              Start date
            </label>
            <input
              id="filter-start-date"
              type="date"
              className="filter-bar__input"
              min={today}
              value={filters.startDate}
              onChange={(event) => onFilterChange('startDate', event.target.value)}
            />
          </div>

          <div className="filter-bar__field">
            <label htmlFor="filter-end-date" className="filter-bar__label">
              End date
            </label>
            <input
              id="filter-end-date"
              type="date"
              className="filter-bar__input"
              min={minEndDate}
              value={filters.endDate}
              onChange={(event) => onFilterChange('endDate', event.target.value)}
            />
          </div>
        </div>
      </fieldset>

      <div className="filter-bar__controls">
        <label htmlFor="filter-available-only" className="filter-bar__checkbox">
          <input
            id="filter-available-only"
            type="checkbox"
            checked={filters.availableOnly}
            onChange={(event) => onFilterChange('availableOnly', event.target.checked)}
          />
          <span>Available only</span>
        </label>

        <div className="filter-bar__sort-group">
          <div className="filter-bar__field filter-bar__field--inline">
            <label htmlFor="filter-sort" className="filter-bar__label">
              Sort by
            </label>
            <select
              id="filter-sort"
              className="filter-bar__input"
              value={filters.sort}
              onChange={(event) => onFilterChange('sort', event.target.value)}
            >
              <option value="createdAt">Newest</option>
              <option value="price">Price</option>
              <option value="title">Title</option>
            </select>
          </div>

          <div className="filter-bar__field filter-bar__field--inline">
            <label htmlFor="filter-order" className="filter-bar__label">
              Order
            </label>
            <select
              id="filter-order"
              className="filter-bar__input"
              value={filters.order}
              onChange={(event) => onFilterChange('order', event.target.value)}
            >
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </div>

          <button type="button" className="filter-bar__reset" onClick={onReset}>
            Reset filters
          </button>
        </div>
      </div>

      {validationError && (
        <p className="filter-bar__error" role="alert">
          {validationError}
        </p>
      )}
    </form>
  )
}
