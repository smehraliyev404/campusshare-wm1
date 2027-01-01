import { Link } from 'react-router-dom'
import { getWaitlist } from '../api/waitlist.js'
import { useAsync } from '../hooks/useAsync.js'
import { useCurrentUser } from '../hooks/useCurrentUser.js'
import { formatDate } from '../utils/dates.js'
import Loading from './Loading.jsx'
import ErrorMessage from './ErrorMessage.jsx'
import EmptyState from './EmptyState.jsx'
import './ProviderWaitlist.css'

function countText(count, one, many) {
  return count + ' ' + (count === 1 ? one : many)
}

// All waiting entries on the provider's listings, who joined first comes first.
// The totals need every page, not only the first one
async function getWaitingEntries(userId) {
  const entries = []
  let page = 1
  let hasNextPage = true
  while (hasNextPage) {
    const result = await getWaitlist(userId, {
      role: 'provider',
      status: 'waiting',
      order: 'asc',
      limit: 100,
      page,
    })
    entries.push(...result.data)
    hasNextPage = result.pagination.hasNextPage
    page += 1
  }
  return entries
}

// One group per listing with its entries and how many units they need together
function groupByListing(entries) {
  const groups = []
  for (const entry of entries) {
    // expired and closed entries are not in the queue any more
    if (entry.expired || entry.closed) continue
    let group = groups.find((item) => item.listingId === entry.listingId)
    if (!group) {
      group = { listingId: entry.listingId, title: entry.listingTitle, entries: [], units: 0 }
      groups.push(group)
    }
    group.entries.push(entry)
    group.units += entry.quantity
  }
  return groups.sort((a, b) => a.title.localeCompare(b.title))
}

// "Waiting on my listings", the provider part of the waiting lists page
export default function ProviderWaitlist() {
  const { currentUserId } = useCurrentUser()
  const { data, loading, error, reload } = useAsync(
    () => getWaitingEntries(currentUserId),
    [currentUserId]
  )
  const groups = groupByListing(data || [])

  return (
    <section className="provider-waitlist" aria-labelledby="provider-waitlist-heading">
      <h2 id="provider-waitlist-heading" className="provider-waitlist__title">
        Waiting on my listings
      </h2>

      {error && <ErrorMessage error={error} onRetry={reload} />}
      {loading && !data && <Loading text="Loading waiting lists of your listings..." />}

      {data && groups.length === 0 && (
        <EmptyState title="Nobody is waiting">
          <p>When one of your listings is fully booked, people who wait for it show up here.</p>
        </EmptyState>
      )}

      {groups.map((group) => (
        <article key={group.listingId} className="provider-waitlist__group">
          <h3 className="provider-waitlist__listing">
            <Link to={'/listings/' + group.listingId}>{group.title}</Link>
          </h3>
          <p className="provider-waitlist__total">
            {countText(group.entries.length, 'entry', 'entries')} waiting,{' '}
            {countText(group.units, 'unit', 'units')} in total
          </p>

          <ul className="provider-waitlist__entries">
            {group.entries.map((entry) => (
              <li key={entry.id} className="provider-waitlist__entry">
                <Link to={'/users/' + entry.consumerId} className="provider-waitlist__name">
                  {entry.consumerName}
                </Link>
                <span>
                  {formatDate(entry.startDate)}
                  {entry.endDate !== entry.startDate && ' - ' + formatDate(entry.endDate)}
                </span>
                <span>{countText(entry.quantity, 'unit', 'units')}</span>
                <span
                  className={
                    entry.ready
                      ? 'provider-waitlist__state provider-waitlist__state--ready'
                      : 'provider-waitlist__state'
                  }
                >
                  {entry.ready ? 'Can request now' : 'Position ' + entry.position}
                </span>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </section>
  )
}
