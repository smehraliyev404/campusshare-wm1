// CampusShare transaction status labels and allowed lifecycle transitions

export const TRANSACTION_STATUSES = [
  'pending',
  'confirmed',
  'in_progress',
  'completed',
  'rejected',
  'withdrawn',
  'cancelled',
]

export const STATUS_LABELS = {
  pending: 'Rental requested',
  confirmed: 'Rental approved',
  in_progress: 'Resource collected',
  completed: 'Resource returned',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
  cancelled: 'Cancelled',
}

const TERMINAL_STATUSES = ['rejected', 'withdrawn', 'cancelled', 'completed']

export function getStatusLabel(status) {
  return STATUS_LABELS[status] || status || 'Unknown'
}

export function getStatusTone(status) {
  if (status === 'pending') return 'pending'
  if (status === 'confirmed') return 'confirmed'
  if (status === 'in_progress') return 'in_progress'
  if (status === 'completed') return 'completed'
  if (status === 'rejected' || status === 'cancelled') return 'danger'
  return 'muted'
}

export function isTerminalStatus(status) {
  return TERMINAL_STATUSES.includes(status)
}

// Returns the actions the current user is allowed to perform for this transaction
export function getAllowedActions(transaction, currentUserId) {
  if (!transaction || !currentUserId) return []

  const isProvider = transaction.providerId === currentUserId
  const isConsumer = transaction.consumerId === currentUserId
  if (!isProvider && !isConsumer) return []

  if (transaction.status === 'pending') {
    if (isProvider) {
      return [
        {
          status: 'confirmed',
          label: 'Approve rental',
          variant: 'primary',
          needsReason: false,
        },
        {
          status: 'rejected',
          label: 'Reject request',
          variant: 'danger',
          needsReason: true,
        },
      ]
    }
    return [
      {
        status: 'withdrawn',
        label: 'Withdraw request',
        variant: 'danger',
        needsReason: false,
      },
    ]
  }

  if (transaction.status === 'confirmed') {
    if (isProvider) {
      return [
        {
          status: 'in_progress',
          label: 'Mark collected',
          variant: 'primary',
          needsReason: false,
        },
        {
          status: 'cancelled',
          label: 'Cancel rental',
          variant: 'danger',
          needsReason: true,
        },
      ]
    }
    return [
      {
        status: 'cancelled',
        label: 'Cancel rental',
        variant: 'danger',
        needsReason: true,
      },
    ]
  }

  if (transaction.status === 'in_progress') {
    if (isProvider) {
      return [
        {
          status: 'completed',
          label: 'Mark returned',
          variant: 'primary',
          needsReason: false,
        },
      ]
    }
    return []
  }

  return []
}
