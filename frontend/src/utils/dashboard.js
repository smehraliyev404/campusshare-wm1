import { formatDate, rentalDays } from './dates.js'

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
// Terminal statuses (completed, rejected, withdrawn, cancelled) are excluded here.
export function groupDashboardActivity(transactions, currentUserId) {
  const rows = Array.isArray(transactions) ? transactions : []

  const overdueItems = []
  const incomingPending = []
  const activeReturns = []
  const upcomingConfirmed = []
  const outgoingPending = []

  for (const txn of rows) {
    const isProvider = txn.providerId === currentUserId
    const isConsumer = txn.consumerId === currentUserId

    if (txn.overdue) {
      overdueItems.push(txn)
    } else if (txn.status === 'pending' && isProvider) {
      incomingPending.push(txn)
    } else if (txn.status === 'in_progress') {
      activeReturns.push(txn)
    } else if (txn.status === 'confirmed') {
      upcomingConfirmed.push(txn)
    } else if (txn.status === 'pending' && isConsumer) {
      outgoingPending.push(txn)
    }
  }

  overdueItems.sort(compareByDateField('endDate'))
  incomingPending.sort(compareByDateField('startDate'))
  activeReturns.sort(compareByDateField('endDate'))
  upcomingConfirmed.sort(compareByDateField('startDate'))
  outgoingPending.sort(compareByDateField('startDate'))

  return {
    needsAttention: [...overdueItems, ...incomingPending],
    activeAndUpcoming: [...activeReturns, ...upcomingConfirmed, ...outgoingPending],
  }
}
