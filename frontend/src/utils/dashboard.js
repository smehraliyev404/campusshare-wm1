import { formatDate, rentalDays } from './dates.js'
import { isTerminalStatus } from './status.js'

// Pure statistics and grouping helpers for the CampusShare dashboard (M09.01-M09.04).
// All money values stay in integer qepik and are formatted with formatAZN() in components.

export function formatRentalRange(requestDetails) {
  if (!requestDetails || !requestDetails.startDate || !requestDetails.endDate) {
    return 'Dates not specified'
  }
  const { startDate, endDate } = requestDetails
  const days = rentalDays(startDate, endDate)
  const dayLabel = days === 1 ? '1 day' : days + ' days'
  if (startDate === endDate) {
    return formatDate(startDate) + ' (' + dayLabel + ')'
  }
  return formatDate(startDate) + ' - ' + formatDate(endDate) + ' (' + dayLabel + ')'
}

function compareByDateField(field) {
  return (a, b) => {
    const first = (a.requestDetails && a.requestDetails[field]) || a.createdAt || ''
    const second = (b.requestDetails && b.requestDetails[field]) || b.createdAt || ''
    return first.localeCompare(second) || a.id.localeCompare(b.id)
  }
}

export function calculateDashboardStats(transactions, currentUserId) {
  const rows = Array.isArray(transactions) ? transactions : []

  let borrowedCount = 0
  let borrowedUnits = 0
  let lentCount = 0
  let lentUnits = 0
  let earningsQepik = 0
  let spendingQepik = 0
  let upcomingReturnsCount = 0
  let overdueCount = 0
  let pendingActionCount = 0
  let outgoingPendingCount = 0

  for (const txn of rows) {
    const isConsumer = txn.consumerId === currentUserId
    const isProvider = txn.providerId === currentUserId
    const quantity = Number.isSafeInteger(txn.quantity) ? txn.quantity : 0
    const totalPrice = Number.isSafeInteger(txn.totalPrice) ? txn.totalPrice : 0
    const isBorrowedOrLent = txn.status === 'in_progress' || txn.status === 'completed'

    if (isConsumer && isBorrowedOrLent) {
      borrowedCount += 1
      borrowedUnits += quantity
    }

    if (isProvider && isBorrowedOrLent) {
      lentCount += 1
      lentUnits += quantity
    }

    if (isProvider && txn.status === 'completed') {
      earningsQepik += totalPrice
    }

    if (isConsumer && txn.status === 'completed') {
      spendingQepik += totalPrice
    }

    if (txn.overdue) {
      overdueCount += 1
    } else if (txn.status === 'in_progress') {
      upcomingReturnsCount += 1
    }

    if (txn.status === 'pending') {
      if (isProvider) pendingActionCount += 1
      if (isConsumer) outgoingPendingCount += 1
    }
  }

  return {
    totalTransactions: rows.length,
    borrowedCount,
    borrowedUnits,
    lentCount,
    lentUnits,
    earningsQepik,
    spendingQepik,
    upcomingReturnsCount,
    overdueCount,
    pendingActionCount,
    outgoingPendingCount,
  }
}

// Splits live transactions into two non-overlapping groups for dashboard sections (M09.01, M09.02).
// Terminal statuses (completed, rejected, withdrawn, cancelled) and expired upcoming items are excluded here.
export function groupDashboardActivity(transactions, currentUserId) {
  const rows = Array.isArray(transactions) ? transactions : []

  const overdueItems = []
  const incomingPending = []
  const expiredIncomingPending = []
  const activeReturns = []
  const upcomingConfirmed = []
  const outgoingPending = []

  for (const txn of rows) {
    const isProvider = txn.providerId === currentUserId
    const isConsumer = txn.consumerId === currentUserId

    if (txn.overdue) {
      overdueItems.push(txn)
    } else if (txn.status === 'pending' && isProvider) {
      if (txn.expired) {
        expiredIncomingPending.push(txn)
      } else {
        incomingPending.push(txn)
      }
    } else if (txn.status === 'in_progress') {
      activeReturns.push(txn)
    } else if (txn.status === 'confirmed' && !txn.expired) {
      upcomingConfirmed.push(txn)
    } else if (txn.status === 'pending' && isConsumer && !txn.expired) {
      outgoingPending.push(txn)
    }
  }

  overdueItems.sort(compareByDateField('endDate'))
  incomingPending.sort(compareByDateField('startDate'))
  expiredIncomingPending.sort(compareByDateField('startDate'))
  activeReturns.sort(compareByDateField('endDate'))
  upcomingConfirmed.sort(compareByDateField('startDate'))
  outgoingPending.sort(compareByDateField('startDate'))

  return {
    needsAttention: [...overdueItems, ...incomingPending, ...expiredIncomingPending],
    activeAndUpcoming: [...activeReturns, ...upcomingConfirmed, ...outgoingPending],
  }
}

// Filters and sorts the user's transactions for the dashboard history table (M09.03).
export function filterAndSortHistory(
  transactions,
  currentUserId,
  { role = 'all', status = '', sort = 'createdAt', order = 'desc' } = {}
) {
  const rows = Array.isArray(transactions) ? transactions : []

  const filtered = rows.filter((txn) => {
    if (role === 'consumer' && txn.consumerId !== currentUserId) return false
    if (role === 'provider' && txn.providerId !== currentUserId) return false

    if (status === 'active') {
      if (isTerminalStatus(txn.status)) return false
    } else if (status === 'historical') {
      if (!isTerminalStatus(txn.status)) return false
    } else if (status === 'overdue') {
      if (!txn.overdue) return false
    } else if (status === 'expired') {
      if (!txn.expired) return false
    } else if (status !== '' && txn.status !== status) {
      return false
    }

    return true
  })

  const direction = order === 'asc' ? 1 : -1

  return [...filtered].sort((a, b) => {
    let diff = 0

    if (sort === 'totalPrice') {
      const first = Number.isSafeInteger(a.totalPrice) ? a.totalPrice : 0
      const second = Number.isSafeInteger(b.totalPrice) ? b.totalPrice : 0
      diff = first - second
    } else if (sort === 'startDate') {
      const first = (a.requestDetails && a.requestDetails.startDate) || ''
      const second = (b.requestDetails && b.requestDetails.startDate) || ''
      diff = first.localeCompare(second)
    } else if (sort === 'title') {
      const first = ((a.listingSnapshot && a.listingSnapshot.title) || '').toLowerCase()
      const second = ((b.listingSnapshot && b.listingSnapshot.title) || '').toLowerCase()
      diff = first.localeCompare(second)
    } else {
      const first = a.createdAt || ''
      const second = b.createdAt || ''
      diff = first.localeCompare(second)
    }

    return diff * direction || a.id.localeCompare(b.id)
  })
}
