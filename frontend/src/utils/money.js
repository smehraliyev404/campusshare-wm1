// The API stores money as whole qəpik (1 AZN = 100 qəpik), so there are no rounding errors.
// formatAZN(1250) -> "12.50 AZN"
export function formatAZN(qepik) {
  return (qepik / 100).toFixed(2) + ' AZN'
}
