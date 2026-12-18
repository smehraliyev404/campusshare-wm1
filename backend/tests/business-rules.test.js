import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateExchange } from '../src/policies.js';
import { updatePeriod } from '../src/validation.js';
import { checkAvailability } from '../src/availability.js';

const now = new Date('2026-12-14T06:00:00Z');
const zone = 'Asia/Baku';
const user = (offeredSkillIds, desiredSkillIds) => ({ attributes: { offeredSkillIds, desiredSkillIds } });

test('reciprocal eligibility requires all four profile relationships', () => {
  const provider = user(['a'], ['b']), consumer = user(['b'], ['a']);
  assert.doesNotThrow(() => validateExchange(provider, consumer, 'a', 'b'));
  for (const [p, c] of [[user([], ['b']), consumer], [user(['a'], []), consumer],
    [provider, user([], ['a'])], [provider, user(['b'], [])]]) {
    assert.throws(() => validateExchange(p, c, 'a', 'b'), { status: 422 });
  }
});

test('only active CampusShare periods conflict and date lookup selects the active period', () => {
  const listing = { id: 'l', quantity: 3, status: 'active', attributes: { maxRentalDays: 10 } };
  const old = { id: 'old', listingId: 'l', capacity: 3, status: 'inactive', startDate: '2026-12-15', endDate: '2026-12-20' };
  const active = { ...old, id: 'new', status: 'active', capacity: 1 };
  const db = { availability: [old], transactions: [] };
  updatePeriod(active, {}, db, 'campus-share', listing, now);
  db.availability.push(active);
  assert.throws(() => updatePeriod(old, { status: 'active' }, db, 'campus-share', listing, now), { status: 409 });
  const result = checkAvailability(db, 'campus-share', listing, { startDate: '2026-12-15', endDate: '2026-12-15', quantity: 1 }, now, zone);
  assert.equal(result.available, true);
  assert.equal(result.availableQuantity, 1);
});

test('FoodRescue completed references lock deactivation', () => {
  const listing = { id: 'l', quantity: 3 };
  const row = { id: 'p', listingId: 'l', capacity: 3, status: 'active', startAt: '2026-12-15T09:00:00Z', endAt: '2026-12-15T10:00:00Z' };
  const db = { availability: [row], transactions: [{ availabilityId: 'p', status: 'completed' }] };
  assert.throws(() => updatePeriod(row, { status: 'inactive' }, db, 'food-rescue', listing, now), { status: 409 });
  assert.equal(row.status, 'active');
});
