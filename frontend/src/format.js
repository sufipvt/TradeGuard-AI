export const number = (value) => value.toLocaleString('en-US', { maximumFractionDigits: 2 })

// Instruments can be quoted in different currencies, so no currency symbol
export const pnl = (value) => (value > 0 ? '+' : '') + number(value)

// "2026-12-05" -> "Dec 5"
export const shortDate = (date) =>
  new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
