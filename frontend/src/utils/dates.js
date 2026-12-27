// Booking dates from the API are plain "YYYY-MM-DD" strings.
// Timestamps like createdAt are full ISO strings: "2026-12-14T06:00:00Z".

const DAY_MS = 24 * 60 * 60 * 1000

// "2026-12-19" -> milliseconds at midnight UTC, so time zones and summer time never shift the day
// slice(0, 10) keeps only the date part, so a full timestamp doesn't break the split
function toUTC(isoDate) {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number)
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

// "2026-12-19" or "2026-12-19T09:30:00Z" -> "19 Dec 2026"
export function formatDate(isoDate) {
  const options = { day: 'numeric', month: 'short', year: 'numeric' }
  if (isoDate.includes('T')) {
    // a real moment in time: show the day it was on this computer (Baku), not in UTC
    return new Date(isoDate).toLocaleDateString('en-GB', options)
  }
  return new Date(toUTC(isoDate)).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })
}
