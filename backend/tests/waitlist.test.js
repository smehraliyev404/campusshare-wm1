import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { persist } from '../src/storage/jsonStore.js';
import { fixture } from '../support/fixture.js';

// Users in the fixture: a, b and c are consumers and providers, d is only a consumer. Today is 14 Dec
const enter = (f, user, listing, startDate, endDate, quantity = 1) =>
  f.send('post', '/waitlist', user, { listingId: listing.id, startDate, endDate, quantity });
const entry = (f, user, row) => f.record(f.send('get', '/waitlist/' + row.id, user));
const change = (f, user, row, body) => f.send('patch', '/waitlist/' + row.id + '/status', user, body);
const request = (f, user, row, changes = {}) => f.booking({ id: row.listingId }, { id: row.availabilityId }, user,
  { quantity: row.quantity, requestDetails: { startDate: row.startDate, endDate: row.endDate }, ...changes });
const refused = async (call, status, code, field) => {
  const { error } = (await call.expect(status)).body;
  assert.equal(error.code, code);
  if (field) assert.deepEqual(Object.keys(error.details), [field]);
};

// The example from the proposal: one tripod, rented by c from 22 to 24 Dec
async function tripod(t) {
  const f = await fixture(t);
  const listing = await f.listing('a', { title: 'Tripod', price: 300, quantity: 2 });
  const period = await f.period(listing, { capacity: 1 });
  const rental = await f.record(f.booking(listing, period, 'c', { requestDetails: { startDate: '2026-12-22', endDate: '2026-12-24' } }), 201);
  await f.record(f.transition(rental, 'confirmed'));
  return { f, listing, period, rental };
}

test('joining fully booked dates stores a waiting entry', async t => {
  const { f, listing, period } = await tripod(t);
  const row = await f.record(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 201);
  assert.equal(row.status, 'waiting');
  assert.equal(row.consumerId, 'b');
  assert.equal(row.consumerName, 'B');
  assert.equal(row.providerId, 'a');
  assert.equal(row.availabilityId, period.id);
  assert.equal(row.transactionId, null);
  assert.equal(row.listingTitle, 'Tripod');
  assert.equal(row.position, 1);
  assert.equal(row.ready, false);
  assert.equal(row.availableQuantity, 0);
  assert.equal(row.estimatedTotal, 600);
  assert.equal(row.expired, false);
  assert.equal(row.closed, false);
  assert.deepEqual(await entry(f, 'b', row), row);
});

test('position counts only earlier entries with overlapping dates', async t => {
  const { f, listing } = await tripod(t);
  const first = await f.record(enter(f, 'b', listing, '2026-12-22', '2026-12-22'), 201);
  const second = await f.record(enter(f, 'd', listing, '2026-12-24', '2026-12-26'), 201);
  const third = await f.record(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 201);
  assert.deepEqual([first.position, second.position, third.position], [1, 1, 2]);
});

test('dates that are free cannot be joined', async t => {
  const { f, listing, rental } = await tripod(t);
  await refused(enter(f, 'b', listing, '2026-12-20', '2026-12-21'), 409, 'AVAILABLE_NOW');
  await f.record(f.transition(rental, 'cancelled'));
  await refused(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 409, 'AVAILABLE_NOW');
  assert.equal(f.store.read().waitlist.length, 0);
});

test('a pending request does not make the dates fully booked', async t => {
  const f = await fixture(t);
  const listing = await f.listing('a');
  await f.record(f.booking(listing, await f.period(listing, { capacity: 1 }), 'c'), 201);
  await refused(enter(f, 'b', listing, '2026-12-15', '2026-12-15'), 409, 'AVAILABLE_NOW');
});

test('one waiting entry per consumer for overlapping dates', async t => {
  const { f, listing } = await tripod(t);
  const both = await Promise.all([enter(f, 'b', listing, '2026-12-23', '2026-12-23'), enter(f, 'b', listing, '2026-12-23', '2026-12-23')]);
  assert.deepEqual(both.map(response => response.status).sort(), [201, 409]);
  await refused(enter(f, 'b', listing, '2026-12-22', '2026-12-23'), 409, 'DUPLICATE_WAITLIST');
  assert.equal(f.store.read().waitlist.length, 1);
  await enter(f, 'b', listing, '2026-12-24', '2026-12-24').expect(201);
  await enter(f, 'd', listing, '2026-12-23', '2026-12-23').expect(201);
});

test('wrong dates and quantities are refused with the right field', async t => {
  const { f, listing } = await tripod(t);
  for (const [start, end, quantity, field] of [
    ['2026-12-13', '2026-12-22', 1, 'startDate'],
    ['22 Dec', '2026-12-24', 1, 'startDate'],
    [undefined, '2026-12-24', 1, 'startDate'],
    ['2026-12-23', '2026-02-30', 1, 'endDate'],
    ['2026-12-24', '2026-12-23', 1, 'endDate'],
    ['2026-12-15', '2026-12-25', 1, 'endDate'],
    ['2026-12-24', '2026-12-29', 1, 'startDate'],
    ['2026-12-23', '2026-12-24', 0, 'quantity'],
    ['2026-12-23', '2026-12-24', 1.5, 'quantity'],
    ['2026-12-23', '2026-12-24', '1', 'quantity'],
    ['2026-12-23', '2026-12-24', 2, 'quantity'],
  ]) await refused(enter(f, 'b', listing, start, end, quantity), 422, 'VALIDATION_ERROR', field);
  await refused(enter(f, 'b', { id: 'missing' }, '2026-12-23', '2026-12-24'), 422, 'VALIDATION_ERROR', 'listingId');
  await refused(f.send('post', '/waitlist', 'b', { listingId: listing.id, consumerId: 'c' }), 422, 'VALIDATION_ERROR', 'consumerId');
  assert.equal(f.store.read().waitlist.length, 0);
});

test('only consumers can join, and not on their own or an inactive listing', async t => {
  const { f, listing } = await tripod(t);
  await f.store.change(db => { db.users.find(user => user.id === 'b').roles = ['provider']; });
  await refused(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 403, 'FORBIDDEN');
  await refused(enter(f, 'a', listing, '2026-12-23', '2026-12-24'), 403, 'FORBIDDEN');
  await refused(enter(f, undefined, listing, '2026-12-23', '2026-12-24'), 401, 'USER_REQUIRED');
  await f.store.change(db => { db.listings[0].status = 'inactive'; });
  await refused(enter(f, 'd', listing, '2026-12-23', '2026-12-24'), 409, 'LISTING_INACTIVE');
  assert.equal(f.store.read().waitlist.length, 0);
});

test('consumers see their own entries, providers the ones on their listings', async t => {
  const { f, listing } = await tripod(t);
  const mine = await f.record(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 201);
  const other = await f.record(enter(f, 'd', listing, '2026-12-23', '2026-12-24'), 201);
  const ids = async (user, query = '') => (await f.record(f.send('get', '/waitlist' + query, user))).map(row => row.id).sort();
  assert.deepEqual(await ids('b'), [mine.id]);
  assert.deepEqual(await ids('d', '?role=consumer'), [other.id]);
  assert.deepEqual(await ids('a'), []);
  assert.deepEqual(await ids('a', '?role=provider'), [mine.id, other.id].sort());
  assert.deepEqual(await ids('a', '?role=provider&status=left'), []);
  assert.deepEqual(await ids('a', '?role=provider&status=waiting&listingId=' + listing.id), [mine.id, other.id].sort());
  assert.deepEqual(await ids('a', '?role=provider&listingId=missing'), []);
  assert.equal((await entry(f, 'a', mine)).id, mine.id);
  await refused(f.send('get', '/waitlist/' + mine.id, 'd'), 403, 'FORBIDDEN');
  await refused(f.send('get', '/waitlist/missing', 'b'), 404, 'NOT_FOUND');
  const page = (await f.send('get', '/waitlist?role=provider&limit=1', 'a').expect(200)).body;
  assert.equal(page.data.length, 1);
  assert.equal(page.pagination.totalItems, 2);
  for (const query of ['?role=all', '?status=ready', '?limit=0', '?sort=quantity']) {
    await refused(f.send('get', '/waitlist' + query, 'b'), 400, 'BAD_REQUEST');
  }
});

test('an entry expires after its start date and frees its place', async t => {
  const { f, listing } = await tripod(t);
  const first = await f.record(enter(f, 'b', listing, '2026-12-22', '2026-12-24'), 201);
  const second = await f.record(enter(f, 'd', listing, '2026-12-23', '2026-12-24'), 201);
  assert.equal(second.position, 2);
  f.setNow('2026-12-23T06:00:00Z');
  const old = await entry(f, 'b', first);
  assert.equal(old.expired, true);
  assert.equal(old.position, null);
  assert.equal(old.ready, false);
  await refused(change(f, 'b', first, { status: 'left' }), 409, 'INVALID_STATUS_TRANSITION');
  assert.equal((await entry(f, 'd', second)).position, 1);
  await enter(f, 'b', listing, '2026-12-24', '2026-12-24').expect(201);
});

test('entries of an inactive listing are closed', async t => {
  const { f, listing } = await tripod(t);
  const row = await f.record(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 201);
  await f.store.change(db => { db.listings[0].status = 'inactive'; });
  const closed = await entry(f, 'b', row);
  assert.equal(closed.closed, true);
  assert.equal(closed.position, null);
  assert.equal(closed.ready, false);
  await refused(change(f, 'b', row, { status: 'left' }), 409, 'INVALID_STATUS_TRANSITION');
});

test('the provider can replace a period that people are waiting for', async t => {
  const { f, listing, period, rental } = await tripod(t);
  const row = await f.record(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 201);
  await f.record(f.transition(rental, 'cancelled'));
  await f.store.change(db => { db.transactions = []; });
  await f.send('delete', '/availability/' + period.id, 'a').expect(200);
  assert.equal((await entry(f, 'b', row)).availabilityId, period.id);
  const replaced = await f.period(listing, { capacity: 2 });
  assert.equal((await entry(f, 'b', row)).availabilityId, replaced.id);
});

test('free units go to the first in the queue', async t => {
  const { f, listing, period, rental } = await tripod(t);
  const first = await f.record(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 201);
  const second = await f.record(enter(f, 'd', listing, '2026-12-24', '2026-12-26'), 201);
  const state = async (user, row) => {
    const { ready, position, availableQuantity } = await entry(f, user, row);
    return [ready, position, availableQuantity];
  };
  assert.deepEqual(await state('b', first), [false, 1, 0]);
  await f.record(f.transition(rental, 'cancelled'));
  assert.deepEqual(await state('b', first), [true, 1, 1]);
  assert.deepEqual(await state('d', second), [false, 2, 1]);
  await f.send('patch', '/availability/' + period.id, 'a', { capacity: 2 }).expect(200);
  assert.deepEqual(await state('b', first), [true, 1, 2]);
  assert.deepEqual(await state('d', second), [true, 2, 2]);
  const list = await f.record(f.send('get', '/waitlist?role=provider', 'a'));
  assert.deepEqual(list.map(row => row.ready), [true, true]);
});

test('an entry that is too big does not block a smaller one behind it', async t => {
  const f = await fixture(t);
  const listing = await f.listing('a');
  const period = await f.period(listing, { capacity: 3 });
  const rent = async quantity => {
    const txn = await f.record(f.booking(listing, period, 'c', { quantity }), 201);
    return f.record(f.transition(txn, 'confirmed'));
  };
  await rent(2);
  const small = await rent(1);
  const big = await f.record(enter(f, 'b', listing, '2026-12-15', '2026-12-15', 2), 201);
  const one = await f.record(enter(f, 'd', listing, '2026-12-15', '2026-12-15', 1), 201);
  await f.record(f.transition(small, 'cancelled'));
  assert.equal((await entry(f, 'b', big)).ready, false);
  assert.equal((await entry(f, 'd', one)).ready, true);
});

test('request now links the new rental request to the entry', async t => {
  const { f, listing, rental } = await tripod(t);
  const row = await f.record(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 201);
  await refused(request(f, 'b', row), 409, 'INSUFFICIENT_CAPACITY');
  assert.equal((await entry(f, 'b', row)).status, 'waiting');
  await f.record(f.transition(rental, 'cancelled'));
  const txn = await f.record(request(f, 'b', row), 201);
  const done = await f.record(change(f, 'b', row, { status: 'requested', transactionId: txn.id }));
  assert.equal(done.status, 'requested');
  assert.equal(done.transactionId, txn.id);
  assert.equal(done.position, null);
  assert.equal(done.ready, false);
  assert.equal(done.availableQuantity, null);
  await refused(change(f, 'b', row, { status: 'left' }), 409, 'INVALID_STATUS_TRANSITION');
  const again = await createApp({ settings: f.settings, clock: f.clock });
  assert.equal(again.store.read().waitlist[0].transactionId, txn.id);
});

test('only a matching pending request can be linked', async t => {
  const { f, listing, rental } = await tripod(t);
  const row = await f.record(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 201);
  await f.record(f.transition(rental, 'cancelled'));
  const link = transactionId => change(f, 'b', row, { status: 'requested', transactionId });
  const wrong = async transactionId => refused(link(transactionId), 422, 'VALIDATION_ERROR', 'transactionId');
  await wrong(undefined);
  await wrong('missing');
  await wrong((await f.record(request(f, 'd', row), 201)).id);
  await wrong((await f.record(request(f, 'b', row, { requestDetails: { startDate: '2026-12-23', endDate: '2026-12-23' } }), 201)).id);
  const withdrawn = await f.record(request(f, 'b', row), 201);
  await f.record(f.transition(withdrawn, 'withdrawn', 'b'));
  await wrong(withdrawn.id);
  assert.equal((await entry(f, 'b', row)).status, 'waiting');
  await link((await f.record(request(f, 'b', row), 201)).id).expect(200);
});

test('one request cannot be linked to two entries', async t => {
  const { f, listing, rental } = await tripod(t);
  const first = await f.record(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 201);
  await f.record(f.transition(rental, 'cancelled'));
  const txn = await f.record(request(f, 'b', first), 201);
  await change(f, 'b', first, { status: 'requested', transactionId: txn.id }).expect(200);
  const other = await f.record(f.booking(listing, { id: first.availabilityId }, 'c',
    { requestDetails: { startDate: '2026-12-22', endDate: '2026-12-24' } }), 201);
  await f.record(f.transition(other, 'confirmed'));
  const second = await f.record(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 201);
  await refused(change(f, 'b', second, { status: 'requested', transactionId: txn.id }), 422, 'VALIDATION_ERROR', 'transactionId');
});

test('leaving works once, only for the owner, and moves the others up', async t => {
  const { f, listing } = await tripod(t);
  const first = await f.record(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 201);
  const second = await f.record(enter(f, 'd', listing, '2026-12-23', '2026-12-24'), 201);
  for (const user of ['a', 'd']) await refused(change(f, user, first, { status: 'left' }), 403, 'FORBIDDEN');
  await refused(change(f, 'b', { id: 'missing' }, { status: 'left' }), 404, 'NOT_FOUND');
  await refused(change(f, 'b', first, { status: 'waiting' }), 422, 'VALIDATION_ERROR', 'status');
  await refused(change(f, 'b', first, { status: 'left', transactionId: 'txn' }), 422, 'VALIDATION_ERROR', 'transactionId');
  assert.equal((await f.record(change(f, 'b', first, { status: 'left' }))).status, 'left');
  await refused(change(f, 'b', first, { status: 'left' }), 409, 'INVALID_STATUS_TRANSITION');
  assert.equal((await entry(f, 'd', second)).position, 1);
  const again = await f.record(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 201);
  assert.equal(again.position, 2);
});

test('entries survive a restart and older data files still open', async t => {
  const { f, listing } = await tripod(t);
  const row = await f.record(enter(f, 'b', listing, '2026-12-23', '2026-12-24'), 201);
  const again = await createApp({ settings: f.settings, clock: f.clock });
  assert.equal(again.store.read().waitlist[0].id, row.id);
  const path = join(f.settings.dataDir, 'campus-share.json');
  const { waitlist, ...older } = JSON.parse(await readFile(path, 'utf8'));
  await persist(path, older);
  assert.deepEqual((await createApp({ settings: f.settings })).store.read().waitlist, []);
});

test('damaged entries are refused at startup', async t => {
  const { f, listing, rental } = await tripod(t);
  await enter(f, 'b', listing, '2026-12-23', '2026-12-24').expect(201);
  const path = join(f.settings.dataDir, 'campus-share.json');
  const good = JSON.parse(await readFile(path, 'utf8'));
  const [row] = good.waitlist;
  const linked = { ...row, id: 'wtl-linked', consumerId: 'c', status: 'requested', transactionId: rental.id };
  for (const [waitlist, message] of [
    [[{ ...row, listingId: 'missing' }], /waitlist: invalid listing/],
    [[{ ...row, providerId: 'c' }], /waitlist: invalid listing/],
    [[{ ...row, consumerId: 'missing' }], /waitlist: invalid listing/],
    [[{ ...row, status: 'ready' }], /waitlist: invalid status/],
    [[{ ...row, status: 'requested' }], /waitlist: invalid status/],
    [[{ ...row, status: 'requested', transactionId: 'missing' }], /waitlist: invalid status/],
    [[{ ...row, status: 'requested', transactionId: rental.id }], /waitlist: invalid status/],
    [[row, row], /waitlist: invalid or duplicate ID/],
    [[linked, { ...linked, id: 'wtl-copy' }], /waitlist: duplicate transaction/],
    [null, /Incompatible data file/],
  ]) {
    await persist(path, { ...good, waitlist });
    await assert.rejects(createApp({ settings: f.settings }), message);
  }
  await persist(path, { ...good, waitlist: [linked, row, { ...row, id: 'wtl-copy', status: 'left' }] });
  await createApp({ settings: f.settings });
});

test('waiting lists are only in CampusShare', async t => {
  const f = await fixture(t, 'skill-swap');
  await f.send('get', '/waitlist', 'b').expect(404);
});
