import { useState } from 'react'
import { Link } from 'react-router-dom'
import StatusBadge from './StatusBadge.jsx'
import EmptyState from './EmptyState.jsx'
import { TRANSACTION_STATUSES, getStatusLabel } from '../utils/status.js'
import { formatAZN } from '../utils/money.js'
import { formatDate } from '../utils/dates.js'
import { filterAndSortHistory, formatRentalRange } from '../utils/dashboard.js'
import './DashboardHistory.css'

const DEFAULT_ROLE = 'all'
const DEFAULT_STATUS = ''
const DEFAULT_SORT = 'createdAt'
const DEFAULT_ORDER = 'desc'

export default function DashboardHistory({ transactions, currentUserId, userNames }) {
  const [role, setRole] = useState(DEFAULT_ROLE)
  const [status, setStatus] = useState(DEFAULT_STATUS)
  const [sort, setSort] = useState(DEFAULT_SORT)
  const [order, setOrder] = useState(DEFAULT_ORDER)

  const filteredRows = filterAndSortHistory(transactions, currentUserId, {
    role,
    status,
    sort,
    order,
  })

  const isFiltered =
    role !== DEFAULT_ROLE ||
    status !== DEFAULT_STATUS ||
    sort !== DEFAULT_SORT ||
    order !== DEFAULT_ORDER

  function handleReset() {
    setRole(DEFAULT_ROLE)
    setStatus(DEFAULT_STATUS)
    setSort(DEFAULT_SORT)
    setOrder(DEFAULT_ORDER)
  }

  return (
    <section className="dashboard-history" aria-label="Transaction history">
      <div className="dashboard-history__header">
        <div>
          <h2 className="dashboard-history__title">Rental history</h2>
          <p className="dashboard-history__count">
            Showing {filteredRows.length} of {transactions.length}{' '}
            {transactions.length === 1 ? 'rental record' : 'rental records'}
          </p>
        </div>

        {isFiltered && (
          <button
            type="button"
            className="dashboard-history__reset"
            onClick={handleReset}
          >
            Reset filters
          </button>
        )}
      </div>

      <div className="dashboard-history__controls">
        <div className="dashboard-history__field">
          <label htmlFor="history-role" className="dashboard-history__label">
            Role
          </label>
          <select
            id="history-role"
            className="dashboard-history__select"
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            <option value="all">All roles</option>
            <option value="consumer">Borrowing</option>
            <option value="provider">Lending</option>
          </select>
        </div>

        <div className="dashboard-history__field">
          <label htmlFor="history-status" className="dashboard-history__label">
            Status
          </label>
          <select
            id="history-status"
            className="dashboard-history__select"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">All statuses</option>
            <option value="active">Active and pending</option>
            <option value="historical">Historical only</option>
            <option value="overdue">Overdue only</option>
            <option value="expired">Expired only</option>
            <optgroup label="Specific status">
              {TRANSACTION_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {getStatusLabel(item)}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <div className="dashboard-history__field">
          <label htmlFor="history-sort" className="dashboard-history__label">
            Sort by
          </label>
          <select
            id="history-sort"
            className="dashboard-history__select"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="createdAt">Request date</option>
            <option value="startDate">Rental start date</option>
            <option value="totalPrice">Total price</option>
            <option value="title">Resource title</option>
          </select>
        </div>

        <div className="dashboard-history__field">
          <label htmlFor="history-order" className="dashboard-history__label">
            Order
          </label>
          <select
            id="history-order"
            className="dashboard-history__select"
            value={order}
            onChange={(event) => setOrder(event.target.value)}
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </div>
      </div>

      {filteredRows.length === 0 ? (
        <EmptyState title="No rentals match these filters">
          <p>Try widening the role or status filter to see more rental records.</p>
          <button
            type="button"
            className="dashboard-history__empty-btn"
            onClick={handleReset}
          >
            Reset filters
          </button>
        </EmptyState>
      ) : (
        <div className="dashboard-history__table-wrap">
          <table className="dashboard-history__table">
            <thead>
              <tr>
                <th scope="col">Resource</th>
                <th scope="col">Role</th>
                <th scope="col">Counterparty</th>
                <th scope="col">Rental dates</th>
                <th scope="col">Qty</th>
                <th scope="col">Total</th>
                <th scope="col">Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((txn) => {
                const isProvider = txn.providerId === currentUserId
                const roleLabel = isProvider ? 'Lending' : 'Borrowing'
                const counterpartyId = isProvider ? txn.consumerId : txn.providerId
                const counterpartyName = userNames[counterpartyId] || counterpartyId
                const title =
                  (txn.listingSnapshot && txn.listingSnapshot.title) || 'Untitled resource'
                const quantityLabel =
                  txn.quantity === 1 ? '1 unit' : txn.quantity + ' units'
                const priceLabel =
                  txn.totalPrice === 0 ? 'Free' : formatAZN(txn.totalPrice)

                return (
                  <tr
                    key={txn.id}
                    className={
                      txn.overdue
                        ? 'dashboard-history__row dashboard-history__row--overdue'
                        : 'dashboard-history__row'
                    }
                  >
                    <td data-label="Resource">
                      <div className="dashboard-history__resource">
                        <Link
                          to={'/transactions/' + txn.id}
                          className="dashboard-history__resource-link"
                        >
                          {title}
                        </Link>
                        {txn.createdAt && (
                          <span className="dashboard-history__created">
                            Requested {formatDate(txn.createdAt)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td data-label="Role">
                      <span className="dashboard-history__role">{roleLabel}</span>
                    </td>
                    <td data-label="Counterparty">
                      <Link
                        to={'/users/' + counterpartyId}
                        className="dashboard-history__user-link"
                      >
                        {counterpartyName}
                      </Link>
                    </td>
                    <td data-label="Rental dates">
                      {formatRentalRange(txn.requestDetails)}
                    </td>
                    <td data-label="Qty">{quantityLabel}</td>
                    <td data-label="Total" className="dashboard-history__price">
                      {priceLabel}
                    </td>
                    <td data-label="Status">
                      <div className="dashboard-history__badges">
                        <StatusBadge status={txn.status} />
                        {txn.overdue && (
                          <span className="dashboard-history__overdue-tag">Overdue</span>
                        )}
                        {txn.expired && (
                          <span className="dashboard-history__expired-tag">Expired</span>
                        )}
                      </div>
                    </td>
                    <td data-label="Action">
                      <Link
                        to={'/transactions/' + txn.id}
                        className="dashboard-history__details-link"
                      >
                        Details
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
