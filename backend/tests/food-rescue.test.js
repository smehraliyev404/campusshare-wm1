import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from '../support/fixture.js';

test('FoodRescue locks discounts, exposes pickup plans and permanently consumes collected stock', async t => {
  const f = await fixture(t, 'food-rescue');
  const listing = await f.listing();
  const period = await f.period(listing);
  const path = '/listings/' + listing.id;
  const second = await f.listing('c'), secondWindow = await f.period(second);
  const a = await f.record(f.booking(listing, period, 'b', { quantity: 2 }), 201);
  const b = await f.record(f.booking(listing, period, 'c', { quantity: 2 }), 201);
  const other = await f.record(f.booking(second, secondWindow, 'b'), 201);
  assert.equal(a.savings, 400);
  await f.send('patch', path, 'a', { price: 150, attributes: { originalPrice: 400 } }).expect(200);
  await f.send('patch', path, 'a', { quantity: 4 }).expect(409);
  await f.transition(a, 'confirmed').expect(200);
  await f.transition(other, 'confirmed').expect(200);
  await f.transition(b, 'confirmed').expect(409);
  const { data: plan } = (await f.send('get', '/transactions?status=confirmed&role=consumer', 'b').expect(200)).body;
  assert.equal(plan.length, 2);
  assert.equal(plan[0].listingSnapshot.pickupLocation, 'Bakery');
  assert.equal(plan[0].listingSnapshot.startAt, plan[1].listingSnapshot.startAt);
  await f.transition(a, 'cancelled', 'b').expect(200);
  await f.transition(b, 'confirmed').expect(200);
  await f.transition(b, 'in_progress').expect(200);
  await f.transition(b, 'completed').expect(409);
  f.setNow('2026-12-15T09:05:00Z');
  const collected = await f.record(f.transition(b, 'completed'));
  assert.equal(collected.savings, 400);
  assert.equal(collected.listingSnapshot.originalPrice, 300);
  assert.equal((await f.record(f.send('get', path))).availableQuantity, 1);
  const pending = await f.record(f.booking(listing, period, 'b'), 201);
  f.setNow('2026-12-15T10:00:00Z');
  const expired = await f.record(f.send('get', path));
  assert.equal(expired.availableQuantity, 1);
  assert.equal(expired.expired, true);
  assert.equal(expired.requestable, false);
  await f.transition(pending, 'confirmed').expect(409);
  await f.booking(listing, period).expect(409);
  await f.send('patch', path, 'a', { quantity: 6 }).expect(409);
  await f.send('patch', '/availability/' + period.id, 'a', { endAt: '2026-12-18T10:00:00Z' }).expect(409);
  await f.transition(other, 'cancelled', 'b').expect(200);
});

test('FoodRescue batch remains tied to one window and filters overlapping pickups', async t => {
  const f = await fixture(t, 'food-rescue');
  const listing = await f.listing(), period = await f.period(listing);
  const path = '/listings/' + listing.id + '/availability';
  await f.send('post', path, 'a', { capacity: 3, startAt: period.startAt, endAt: period.endAt }).expect(409);
  const matches = await f.send('get', '/listings?dietaryTag=vegetarian&minDiscount=66&pickupDate=2026-12-15&pickupFrom=2026-12-15T09:30:00Z').expect(200);
  assert.equal(matches.body.pagination.totalItems, 1);
  await f.send('delete', '/availability/' + period.id, 'a').expect(200);
  const windows = await f.record(f.send('get', path));
  assert.equal(windows[0].status, 'inactive');
});

test('FoodRescue can record late collection and maintains sold-out stock', async t => {
  const f = await fixture(t, 'food-rescue');
  const row = await f.listing(), period = await f.period(row);
  let txn = await f.record(f.booking(row, period, 'b', { quantity: 3 }), 201);
  await f.transition(txn, 'confirmed').expect(200);
  assert.equal((await f.record(f.send('get', '/listings/' + row.id))).availableQuantity, 0);
  await f.booking(row, period, 'c').expect(409);
  txn = await f.record(f.transition(txn, 'in_progress'));
  f.setNow('2026-12-15T10:05:00Z');
  assert.equal((await f.record(f.send('get', '/transactions/' + txn.id, 'b'))).overdue, true);
  await f.transition(txn, 'completed').expect(200);
  const listing = await f.record(f.send('get', '/listings/' + row.id));
  assert.equal(listing.availableQuantity, 0);
  assert.equal(listing.expired, true);
});

test('completed FoodRescue pickup windows reject both PATCH and DELETE', async t => {
  const f = await fixture(t, 'food-rescue');
  const row = await f.listing(), period = await f.period(row);
  const txn = await f.record(f.booking(row, period), 201);
  await f.transition(txn, 'confirmed').expect(200);
  await f.transition(txn, 'in_progress').expect(200);
  f.setNow('2026-12-15T09:30:00Z');
  await f.transition(txn, 'completed').expect(200);
  const path = '/availability/' + period.id;
  for (const call of [f.send('patch', path, 'a', { status: 'inactive' }), f.send('delete', path, 'a')]) {
    assert.equal((await call.expect(409)).body.error.code, 'ACTIVE_TRANSACTIONS_EXIST');
  }
});

test('FoodRescue no-show cancellation is provider-only, after expiry, with a reason', async t => {
  const f = await fixture(t, 'food-rescue');
  const row = await f.listing(), period = await f.period(row);
  const txn = await f.record(f.booking(row, period), 201);
  await f.transition(txn, 'confirmed').expect(200);
  await f.transition(txn, 'in_progress').expect(200);
  const path = '/transactions/' + txn.id + '/status';
  const cancel = { status: 'cancelled', reason: 'Customer did not collect' };
  await f.send('patch', path, 'a', cancel).expect(409);
  f.setNow('2026-12-15T10:00:00Z');
  await f.send('patch', path, 'b', cancel).expect(403);
  await f.send('patch', path, 'a', { status: 'cancelled', reason: ' ' }).expect(422);
  const result = await f.record(f.send('patch', path, 'a', cancel));
  assert.equal(result.statusHistory.at(-1).reason, cancel.reason);
  assert.equal(result.status, 'cancelled');
  const listing = await f.record(f.send('get', '/listings/' + row.id));
  assert.equal(listing.availableQuantity, row.quantity);
  assert.equal(listing.requestable, false);
  await f.send('post', '/reviews', 'b', { transactionId: txn.id, rating: 5 }).expect(409);
  await f.transition(txn, 'completed').expect(409);
  await f.booking(row, period).expect(409);
});
