import { Router } from 'express';
import { get, ref, id, find, forbidden, conflict, invalid, required, fields, query, pageRules, paginate,
  oneOf, string, integer, dateMs, todayAt, day } from './domain.js';
import { checkAvailability } from './availability.js';

const waitlistStatuses = ['waiting', 'requested', 'left'];

// Waiting lists for listings that are fully booked on some dates. Only CampusShare has rental dates
export function waitlistRoutes({ store, scenario, clock, timezone, identity }) {
  const router = Router();
  const handle = (method, path, operation, write = false) => router[method](path, async (req, res, next) => {
    try {
      const run = db => operation(req, db, clock());
      const result = write ? await store.change(run) : await run(store.read());
      res.status(method === 'post' ? 201 : 200).json(result?.pagination ? result : { data: result });
    } catch (error) { next(error); }
  });

  const rentalDays = (startDate, endDate) => (dateMs(endDate) - dateMs(startDate)) / day + 1;

  // Both days are included, so an entry that ends on the 24th overlaps one that starts on the 24th
  const overlaps = (a, b) => a.startDate <= b.endDate && b.startDate <= a.endDate;

  // The active period of a listing that has both dates inside
  const periodFor = (db, { listingId, startDate, endDate }) => db.availability.find(period => period.listingId === listingId &&
    period.status === 'active' && period.startDate <= startDate && endDate <= period.endDate);

  // Entries still waiting on a listing. New ones are added at the end, so the first one joined first
  const queueOf = (db, listingId, today) => db.waitlist.filter(row => row.listingId === listingId &&
    row.status === 'waiting' && row.startDate >= today);

  // Free units on the dates of an entry, by the same check that a rental request goes through
  const unitsFor = (db, { listingId, startDate, endDate, quantity }, now) => checkAvailability(db, scenario,
    find(db.listings, listingId), { startDate, endDate, quantity }, now, timezone).availableQuantity;

  // Whose turn it is. Units go to the first in the queue, the next ones only get what is left on their dates
  const readyIn = (db, queue, now) => {
    const ready = [];
    for (const row of queue) {
      const taken = ready.filter(other => overlaps(other, row)).reduce((sum, other) => sum + other.quantity, 0);
      if (unitsFor(db, row, now) - taken >= row.quantity) ready.push(row);
    }
    return ready;
  };

  // Nothing here is stored, it is calculated on every read
  const view = (db, row, now) => {
    const today = todayAt(now, timezone);
    const listing = find(db.listings, row.listingId);
    const waiting = row.status === 'waiting';
    const expired = waiting && row.startDate < today;
    const closed = waiting && listing.status !== 'active';
    const queue = queueOf(db, row.listingId, today);
    const inQueue = waiting && !expired && !closed;
    const earlier = queue.slice(0, queue.indexOf(row)).filter(other => overlaps(other, row));
    return { ...row,
      // The provider can replace a period with a new one, a request needs the id of the current one
      availabilityId: periodFor(db, row)?.id ?? row.availabilityId,
      listingTitle: listing.title,
      consumerName: find(db.users, row.consumerId).name,
      position: inQueue ? earlier.length + 1 : null,
      ready: inQueue && readyIn(db, queue, now).includes(row),
      availableQuantity: inQueue ? unitsFor(db, row, now) : null,
      expired, closed,
      estimatedTotal: listing.price * rentalDays(row.startDate, row.endDate) * row.quantity };
  };

  // The same rules as for a rental request, but here every problem gets its own field
  const checkDates = (db, listing, { startDate, endDate, quantity }, today) => {
    required(Number.isFinite(dateMs(startDate)), 'startDate');
    required(Number.isFinite(dateMs(endDate)), 'endDate');
    if (startDate < today) invalid('startDate', 'Start date cannot be in the past.');
    if (endDate < startDate) invalid('endDate', 'End date cannot be before the start date.');
    const { maxRentalDays } = listing.attributes;
    if (rentalDays(startDate, endDate) > maxRentalDays) invalid('endDate', 'Maximum rental days: ' + maxRentalDays + '.');
    required(integer(quantity, 1), 'quantity');
    const period = periodFor(db, { listingId: listing.id, startDate, endDate });
    if (!period) invalid('startDate', 'Both dates must be inside one availability period.');
    if (quantity > period.capacity) invalid('quantity', 'Maximum quantity: ' + period.capacity + '.');
    return period;
  };

  handle('post', '/waitlist', (req, db, now) => {
    const user = identity(req, db);
    if (!user.roles.includes('consumer')) forbidden();
    const { listingId, startDate, endDate, quantity } = fields(req.body, ['listingId', 'startDate', 'endDate', 'quantity']);
    const listing = ref(db.listings, listingId, 'listingId');
    if (listing.providerId === user.id) forbidden();
    if (listing.status !== 'active') conflict('LISTING_INACTIVE', 'Listing is not active.');
    const today = todayAt(now, timezone);
    const wanted = { startDate, endDate, quantity };
    const period = checkDates(db, listing, wanted, today);
    if (queueOf(db, listing.id, today).some(row => row.consumerId === user.id && overlaps(row, wanted))) {
      conflict('DUPLICATE_WAITLIST', 'You are already on the waiting list for these dates.');
    }
    const check = checkAvailability(db, scenario, listing, { ...wanted, availabilityId: period.id }, now, timezone);
    if (check.available) {
      conflict('AVAILABLE_NOW', 'This resource is available for these dates, you can request it directly.',
        { availableQuantity: check.availableQuantity });
    }
    const at = now.toISOString();
    const row = { id: id('wtl'), listingId: listing.id, availabilityId: period.id, consumerId: user.id,
      providerId: listing.providerId, ...wanted, status: 'waiting', transactionId: null, createdAt: at, updatedAt: at };
    db.waitlist.push(row);
    return view(db, row, now);
  }, true);

  // My own entries, or with role=provider the entries on my listings
  handle('get', '/waitlist', (req, db, now) => {
    const user = identity(req, db);
    const q = query(req.query, { ...pageRules, role: oneOf('consumer', 'provider'), listingId: string,
      status: oneOf(...waitlistStatuses) });
    const owner = q.role === 'provider' ? 'providerId' : 'consumerId';
    const rows = db.waitlist.filter(row => row[owner] === user.id &&
      (!q.listingId || row.listingId === q.listingId) && (!q.status || row.status === q.status));
    return paginate(rows.map(row => view(db, row, now)), q);
  });

  handle('get', '/waitlist/:id', (req, db, now) => {
    const user = identity(req, db);
    const row = get(db.waitlist, req.params.id);
    if (row.consumerId !== user.id && row.providerId !== user.id) forbidden();
    return view(db, row, now);
  });

  // Leave the list, or link the rental request that was made from the entry
  handle('patch', '/waitlist/:id/status', (req, db, now) => {
    const user = identity(req, db);
    const row = get(db.waitlist, req.params.id);
    if (row.consumerId !== user.id) forbidden();
    const { status, transactionId } = fields(req.body, ['status', 'transactionId']);
    required(['requested', 'left'].includes(status), 'status');
    const { expired, closed } = view(db, row, now);
    if (row.status !== 'waiting' || expired || closed) {
      conflict('INVALID_STATUS_TRANSITION', 'This waiting list entry is no longer active.');
    }
    if (status === 'left') {
      required(transactionId === undefined, 'transactionId');
    } else {
      const txn = ref(db.transactions, transactionId, 'transactionId');
      const matches = txn.status === 'pending' && txn.consumerId === user.id && txn.listingId === row.listingId &&
        txn.requestDetails.startDate === row.startDate && txn.requestDetails.endDate === row.endDate && txn.quantity === row.quantity;
      if (!matches || db.waitlist.some(other => other.transactionId === txn.id)) {
        invalid('transactionId', 'This request does not match the waiting list entry.');
      }
      row.transactionId = txn.id;
    }
    Object.assign(row, { status, updatedAt: now.toISOString() });
    return view(db, row, now);
  }, true);

  return router;
}
