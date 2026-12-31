// Pure statistics helpers for the CampusShare dashboard (M09.04).
// All money values stay in integer qepik and are formatted with formatAZN() in components.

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
