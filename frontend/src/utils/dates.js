// Dates from the API are plain "YYYY-MM-DD" strings (no time).

const DAY_MS = 24 * 60 * 60 * 1000

// "2026-12-19" → milliseconds at midnight UTC, so time zones and summer time never shift the day
function toUTC(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

// Both days count: 19 Dec to 21 Dec is 3 rental days (end − start + 1)
export function rentalDays(startDate, endDate) {
  return Math.round((toUTC(endDate) - toUTC(startDate)) / DAY_MS) + 1
}

// Today's date on this computer as "YYYY-MM-DD", e.g. for the min of a date input
export function todayISO() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return now.getFullYear() + '-' + month + '-' + day
}

// "2026-12-19" → "19 Dec 2026"
export function formatDate(isoDate) {
  return new Date(toUTC(isoDate)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
