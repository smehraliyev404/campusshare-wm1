import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { persist } from '../src/storage/jsonStore.js';
import { generateSeed } from '../seeds/generate.js';
import { fixture } from '../support/fixture.js';

// Users in the fixture: a, b and c are consumers and providers, d is only a consumer
const start = (f, user, body) => f.send('post', '/conversations', user, body);
const write = (f, conversation, user, text) => f.send('post', '/conversations/' + conversation.id + '/messages', user, { text });
const unread = async (f, user) => (await f.record(f.send('get', '/conversations/unread-count', user))).unreadCount;
const addMessage = (f, conversation, senderId, text, createdAt) => f.store.change(db => {
  db.messages.push({ id: 'msg-' + db.messages.length, conversationId: conversation.id, senderId, text, createdAt, readAt: null });
});

test('a conversation starts from a listing only once per consumer', async t => {
  const f = await fixture(t);
  const listing = await f.listing('a');
  const first = await f.record(start(f, 'b', { listingId: listing.id }), 201);
  assert.equal(first.consumerId, 'b');
  assert.equal(first.providerId, 'a');
  assert.equal(first.transactionId, null);
  assert.equal(first.listingTitle, 'Demo listing');
  assert.deepEqual(first.otherUser, { id: 'a', name: 'A', avatarUrl: null });
  assert.equal(first.lastMessage, null);
  assert.equal(first.unreadCount, 0);
  const again = await f.record(start(f, 'b', { listingId: listing.id }), 200);
  assert.equal(again.id, first.id);
  const other = await f.record(start(f, 'd', { listingId: listing.id }), 201);
  assert.notEqual(other.id, first.id);
});

test('two clicks at the same time make one conversation', async t => {
  const f = await fixture(t);
  const listing = await f.listing('a');
  const both = await Promise.all([start(f, 'b', { listingId: listing.id }), start(f, 'b', { listingId: listing.id })]);
  assert.deepEqual(both.map(response => response.status).sort(), [200, 201]);
  assert.equal(f.store.read().conversations.length, 1);
});

test('both sides of a transaction can start its conversation', async t => {
  const f = await fixture(t);
  const listing = await f.listing('a');
  const txn = await f.record(f.booking(listing, await f.period(listing), 'b'), 201);
  const aboutListing = await f.record(start(f, 'b', { listingId: listing.id }), 201);
  const fromProvider = await f.record(start(f, 'a', { transactionId: txn.id }), 201);
  assert.equal(fromProvider.transactionId, txn.id);
  assert.equal(fromProvider.consumerId, 'b');
  assert.equal(fromProvider.otherUser.id, 'b');
  assert.notEqual(fromProvider.id, aboutListing.id);
  const fromConsumer = await f.record(start(f, 'b', { transactionId: txn.id }), 200);
  assert.equal(fromConsumer.id, fromProvider.id);
  assert.equal(fromConsumer.otherUser.id, 'a');
  await start(f, 'c', { transactionId: txn.id }).expect(403);
});

test('wrong start requests are refused', async t => {
  const f = await fixture(t);
  const listing = await f.listing('a');
  const txn = await f.record(f.booking(listing, await f.period(listing), 'b'), 201);
  await start(f, undefined, { listingId: listing.id }).expect(401);
  await start(f, 'nobody', { listingId: listing.id }).expect(401);
  await start(f, 'a', { listingId: listing.id }).expect(403);
  for (const body of [{}, { listingId: 'missing' }, { transactionId: 'missing' }, { listingId: null },
    { listingId: listing.id, transactionId: txn.id }, { listingId: listing.id, consumerId: 'c' }]) {
    const { body: result } = await start(f, 'b', body).expect(422);
    assert.equal(result.error.code, 'VALIDATION_ERROR');
  }
  assert.equal(f.store.read().conversations.length, 0);
});

test('a listing that is not active keeps old conversations but gets no new ones', async t => {
  const f = await fixture(t);
  const listing = await f.listing('a');
  const old = await f.record(start(f, 'b', { listingId: listing.id }), 201);
  for (const change of [f.send('patch', '/listings/' + listing.id, 'a', { status: 'inactive' }),
    f.send('delete', '/listings/' + listing.id, 'a')]) {
    await change.expect(200);
    const { body } = await start(f, 'c', { listingId: listing.id }).expect(409);
    assert.equal(body.error.code, 'LISTING_INACTIVE');
    assert.equal((await f.record(start(f, 'b', { listingId: listing.id }), 200)).id, old.id);
  }
});

test('the inbox shows only my conversations with messages, newest first', async t => {
  const f = await fixture(t);
  const first = await f.record(start(f, 'b', { listingId: (await f.listing('a')).id }), 201);
  f.setNow('2026-12-14T07:00:00Z');
  const second = await f.record(start(f, 'b', { listingId: (await f.listing('c')).id }), 201);
  assert.deepEqual(await f.record(f.send('get', '/conversations', 'b')), []);
  await addMessage(f, first, 'a', 'Hello', '2026-12-14T07:10:00.000Z');
  await addMessage(f, second, 'b', 'Hi', '2026-12-14T07:20:00.000Z');
  const inbox = await f.send('get', '/conversations?limit=1', 'b').expect(200);
  assert.equal(inbox.body.pagination.totalItems, 2);
  assert.equal(inbox.body.data[0].id, second.id);
  const all = await f.record(f.send('get', '/conversations', 'b'));
  assert.deepEqual(all.map(row => row.unreadCount), [0, 1]);
  assert.equal(all[1].lastMessage.text, 'Hello');
  assert.deepEqual((await f.record(f.send('get', '/conversations', 'a'))).map(row => row.id), [first.id]);
  assert.deepEqual(await f.record(f.send('get', '/conversations', 'd')), []);
  await f.send('get', '/conversations').expect(401);
  await f.send('get', '/conversations?limit=0', 'b').expect(400);
});

test('only participants read a conversation, messages are oldest first', async t => {
  const f = await fixture(t);
  const conversation = await f.record(start(f, 'b', { listingId: (await f.listing('a')).id }), 201);
  await addMessage(f, conversation, 'a', 'second', '2026-12-14T08:00:00.000Z');
  await addMessage(f, conversation, 'b', 'first', '2026-12-14T07:00:00.000Z');
  const path = '/conversations/' + conversation.id;
  for (const user of ['a', 'b']) {
    assert.equal((await f.record(f.send('get', path, user))).lastMessage.text, 'second');
    const messages = await f.record(f.send('get', path + '/messages', user));
    assert.deepEqual(messages.map(row => row.text), ['first', 'second']);
  }
  for (const url of [path, path + '/messages']) {
    await f.send('get', url, 'c').expect(403);
    await f.send('get', url).expect(401);
  }
  await f.send('get', '/conversations/missing', 'a').expect(404);
  await f.send('get', '/conversations/missing/messages', 'a').expect(404);
});

test('data files from before messaging still open, broken ones do not', async t => {
  const f = await fixture(t);
  const listing = await f.listing('a');
  const path = join(f.settings.dataDir, 'campus-share.json');
  const old = JSON.parse(await readFile(path, 'utf8'));
  delete old.conversations;
  delete old.messages;
  await persist(path, old);
  const { store } = await createApp({ settings: f.settings, clock: f.clock });
  assert.deepEqual(store.read().conversations, []);
  assert.equal(store.read().listings[0].id, listing.id);
  await persist(path, { ...old, messages: [{ id: 'msg', conversationId: 'missing', senderId: 'a' }] });
  await assert.rejects(createApp({ settings: f.settings }), /messages: unknown conversation or sender/);
  await persist(path, { ...old, conversations: [{ id: 'cnv', listingId: listing.id, transactionId: null, consumerId: 'a', providerId: 'a' }] });
  await assert.rejects(createApp({ settings: f.settings }), /conversations: invalid/);
});

test('damaged conversations are refused at startup', async t => {
  const f = await fixture(t);
  const listing = await f.listing('a');
  const conversation = await f.record(start(f, 'b', { listingId: listing.id }), 201);
  const path = join(f.settings.dataDir, 'campus-share.json');
  const good = JSON.parse(await readFile(path, 'utf8'));
  const { providerId, ...noProvider } = conversation;
  const { listingId, ...noListing } = noProvider;
  for (const [conversations, message] of [
    [[{ ...noProvider, listingId: 'missing' }], /conversations: invalid/],
    [[{ ...noListing, transactionId: 'missing' }], /conversations: invalid/],
    [[{ ...conversation, transactionId: 'missing' }], /conversations: invalid/],
    [[conversation, { ...conversation, id: 'cnv-copy' }], /conversations: duplicate/],
    [null, /Incompatible data file/],
  ]) {
    await persist(path, { ...good, conversations });
    await assert.rejects(createApp({ settings: f.settings }), message);
  }
  await persist(path, good);
  await createApp({ settings: f.settings });
});

test('demo data has a conversation about a listing and one about a transaction', async t => {
  const f = await fixture(t, 'campus-share', { seed: generateSeed });
  const inbox = await f.record(f.send('get', '/conversations', 'usr-004'));
  assert.equal(inbox.length, 1);
  assert(inbox[0].transactionId);
  assert.equal(inbox[0].unreadCount, 1);
  const { conversations, messages, metadata } = f.store.read();
  assert(conversations.some(row => row.transactionId === null));
  assert(messages.every(row => row.createdAt <= metadata.initializedAt));
});

test('sent messages are trimmed and move the conversation to the top', async t => {
  const f = await fixture(t);
  const first = await f.record(start(f, 'b', { listingId: (await f.listing('a')).id }), 201);
  const second = await f.record(start(f, 'b', { listingId: (await f.listing('c')).id }), 201);
  await f.record(write(f, second, 'b', 'Hi'), 201);
  f.setNow('2026-12-14T07:00:00Z');
  const message = await f.record(write(f, first, 'b', '  Is it free on Friday?\n'), 201);
  assert.equal(message.text, 'Is it free on Friday?');
  assert.equal(message.senderId, 'b');
  assert.equal(message.conversationId, first.id);
  assert.equal(message.createdAt, '2026-12-14T07:00:00.000Z');
  assert.equal(message.readAt, null);
  const inbox = await f.record(f.send('get', '/conversations', 'b'));
  assert.deepEqual(inbox.map(row => row.id), [first.id, second.id]);
  assert.equal(inbox[0].updatedAt, message.createdAt);
  assert.deepEqual(inbox[0].lastMessage, message);
});

test('messages sent at the same time are all kept, in order', async t => {
  const f = await fixture(t);
  const conversation = await f.record(start(f, 'b', { listingId: (await f.listing('a')).id }), 201);
  await Promise.all(['a', 'b', 'a', 'b'].map(user => write(f, conversation, user, 'From ' + user).expect(201)));
  await write(f, conversation, 'b', 'Last').expect(201);
  const messages = await f.record(f.send('get', '/conversations/' + conversation.id + '/messages', 'a'));
  assert.equal(messages.length, 5);
  assert.equal(messages.at(-1).text, 'Last');
});

test('text must have 1 to 2000 characters', async t => {
  const f = await fixture(t);
  const conversation = await f.record(start(f, 'b', { listingId: (await f.listing('a')).id }), 201);
  for (const body of [{}, { text: '' }, { text: '  \n ' }, { text: 5 }, { text: null }, { text: 'x'.repeat(2001) },
    { text: 'Hi', senderId: 'a' }]) {
    const { body: result } = await f.send('post', '/conversations/' + conversation.id + '/messages', 'b', body).expect(422);
    assert.equal(result.error.code, 'VALIDATION_ERROR');
  }
  assert.equal(f.store.read().messages.length, 0);
  await write(f, conversation, 'b', 'x').expect(201);
  await write(f, conversation, 'b', ' ' + 'x'.repeat(2000) + ' ').expect(201);
});

test('unread messages are counted for the reader only, until marked as read', async t => {
  const f = await fixture(t);
  const first = await f.record(start(f, 'b', { listingId: (await f.listing('a')).id }), 201);
  const second = await f.record(start(f, 'b', { listingId: (await f.listing('c')).id }), 201);
  await write(f, first, 'b', 'My own').expect(201);
  await write(f, first, 'a', 'One').expect(201);
  await write(f, first, 'a', 'Two').expect(201);
  await write(f, second, 'c', 'Three').expect(201);
  assert.deepEqual([await unread(f, 'a'), await unread(f, 'b'), await unread(f, 'c'), await unread(f, 'd')], [1, 3, 0, 0]);
  const path = '/conversations/' + first.id;
  assert.equal((await f.record(f.send('get', path, 'b'))).unreadCount, 2);

  // opening the messages is not enough
  await f.send('get', path + '/messages', 'b').expect(200);
  assert.equal(await unread(f, 'b'), 3);

  f.setNow('2026-12-14T07:00:00Z');
  const read = await f.record(f.send('patch', path + '/read', 'b'));
  assert.equal(read.unreadCount, 0);
  assert.equal(read.updatedAt, first.updatedAt);
  assert.deepEqual([await unread(f, 'a'), await unread(f, 'b')], [1, 1]);

  // the second time changes nothing
  f.setNow('2026-12-14T08:00:00Z');
  await f.send('patch', path + '/read', 'b').expect(200);
  const messages = await f.record(f.send('get', path + '/messages', 'b'));
  assert.deepEqual(messages.map(row => row.readAt), [null, '2026-12-14T07:00:00.000Z', '2026-12-14T07:00:00.000Z']);
});

test('only participants send and mark as read', async t => {
  const f = await fixture(t);
  const conversation = await f.record(start(f, 'b', { listingId: (await f.listing('a')).id }), 201);
  await write(f, conversation, 'b', 'Hi').expect(201);
  const path = '/conversations/' + conversation.id;
  await write(f, conversation, 'c', 'Hi').expect(403);
  await f.send('patch', path + '/read', 'c').expect(403);
  await write(f, conversation, undefined, 'Hi').expect(401);
  await f.send('patch', path + '/read').expect(401);
  await f.send('get', '/conversations/unread-count').expect(401);
  await write(f, { id: 'missing' }, 'b', 'Hi').expect(404);
  await f.send('patch', '/conversations/missing/read', 'b').expect(404);
  assert.equal(f.store.read().messages.length, 1);
  assert.equal(f.store.read().messages[0].readAt, null);
});

test('messages can still be sent after the listing is archived', async t => {
  const f = await fixture(t);
  const listing = await f.listing('a');
  const conversation = await f.record(start(f, 'b', { listingId: listing.id }), 201);
  await f.send('delete', '/listings/' + listing.id, 'a').expect(200);
  await write(f, conversation, 'a', 'Sorry, I sold it').expect(201);
});

test('messages and read marks are still there after a restart', async t => {
  const f = await fixture(t);
  const conversation = await f.record(start(f, 'b', { listingId: (await f.listing('a')).id }), 201);
  await write(f, conversation, 'b', 'Hi').expect(201);
  await f.send('patch', '/conversations/' + conversation.id + '/read', 'a').expect(200);
  await write(f, conversation, 'a', 'Hello').expect(201);
  const { store } = await createApp({ settings: f.settings, clock: f.clock });
  assert.deepEqual(store.read().conversations, f.store.read().conversations);
  assert.deepEqual(store.read().messages, f.store.read().messages);
  assert.deepEqual(store.read().messages.map(row => row.readAt === null), [false, true]);
});

test('a message is not kept if saving fails', async t => {
  let broken = false;
  const f = await fixture(t, 'campus-share', { save: (...args) => {
    if (broken) throw new Error('disk full');
    return persist(...args);
  } });
  const conversation = await f.record(start(f, 'b', { listingId: (await f.listing('a')).id }), 201);
  broken = true;
  const { body } = await write(f, conversation, 'b', 'Hi').expect(500);
  assert.equal(body.error.code, 'STORAGE_ERROR');
  assert.equal(f.store.read().messages.length, 0);
});
