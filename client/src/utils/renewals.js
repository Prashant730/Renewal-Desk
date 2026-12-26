export const RENEWAL_TYPES = ['domain', 'ssl', 'subscription']
export const RENEWAL_STATUSES = ['active', 'renewed', 'cancelled']

export function toFormValues(renewal) {
  if (!renewal) {
    return {
      name: '',
      type: 'subscription',
      provider: '',
      identifier: '',
      renewalDate: '',
      amount: '',
      currency: 'USD',
      status: 'active',
      autoRenew: false,
      notes: '',
    }
  }

  return {
    name: renewal.name,
    type: renewal.type,
    provider: renewal.provider,
    identifier: renewal.identifier || '',
    renewalDate: renewal.renewalDate.slice(0, 10),
    amount: String(renewal.cost.amount),
    currency: renewal.cost.currency,
    status: renewal.status,
    autoRenew: renewal.autoRenew,
    notes: renewal.notes || '',
  }
}

export function formatDate(value) {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(year, month - 1, day))
}

export function formatCost(cost) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: cost.currency,
    }).format(cost.amount)
  } catch {
    return `${cost.currency} ${cost.amount.toFixed(2)}`
  }
}
