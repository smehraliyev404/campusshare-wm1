import { Router } from 'express';
import { get, ref, id, find, forbidden, conflict, required, fields, query, pageRules, paginate } from './domain.js';

// Messages between the consumer and the provider of a listing or a transaction
export function messagingRoutes({ store, clock, identity }) {
  const router = Router();
  const handle = (method, path, operation, write = false) => router[method](path, async (req, res, next) => {
    try {
      const run = db => operation(req, db, clock());
      const result = write ? await store.change(run) : await run(store.read());
      res.status(method === 'post' ? 201 : 200).json(result?.pagination ? result : { data: result });
    } catch (error) { next(error); }
  });

  // The conversation from the URL, only for its two participants
  const participant = (req, db) => {
    const user = identity(req, db);
    const row = get(db.conversations, req.params.id);
    if (row.consumerId !== user.id && row.providerId !== user.id) forbidden();
    return { user, row };
  };

  // Oldest first
  const messagesOf = (db, row) => db.messages.filter(message => message.conversationId === row.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  // What the selected user sees: the other person, the last message and the unread count are not stored
  const view = (db, row, user) => {
    const messages = messagesOf(db, row);
    const other = find(db.users, row.consumerId === user.id ? row.providerId : row.consumerId);
    return { ...row,
      listingTitle: find(db.listings, row.listingId).title,
      otherUser: { id: other.id, name: other.name, avatarUrl: other.avatarUrl },
      lastMessage: messages.at(-1) ?? null,
      unreadCount: messages.filter(message => message.senderId !== user.id && message.readAt === null).length };
  };

  // Consumer and provider come from the listing or the transaction, never from the request body
  const topic = (db, user, body) => {
    const { listingId, transactionId } = fields(body, ['listingId', 'transactionId']);
    required((listingId === undefined) !== (transactionId === undefined), 'listingId');
    if (transactionId !== undefined) {
      const txn = ref(db.transactions, transactionId, 'transactionId');
      if (txn.consumerId !== user.id && txn.providerId !== user.id) forbidden();
      return { listingId: txn.listingId, transactionId: txn.id, consumerId: txn.consumerId, providerId: txn.providerId };
    }
    const listing = ref(db.listings, listingId, 'listingId');
    if (listing.providerId === user.id || !user.roles.includes('consumer')) forbidden();
    return { listingId: listing.id, transactionId: null, consumerId: user.id, providerId: listing.providerId };
  };

  // 201 for a new conversation, 200 if these two already have one about the same thing
  router.post('/conversations', async (req, res, next) => {
    try {
      const result = await store.change(db => {
        const user = identity(req, db);
        const wanted = topic(db, user, req.body);
        const existing = db.conversations.find(row => row.listingId === wanted.listingId &&
          row.transactionId === wanted.transactionId && row.consumerId === wanted.consumerId);
        if (existing) return { status: 200, data: view(db, existing, user) };
        if (wanted.transactionId === null && find(db.listings, wanted.listingId).status !== 'active') {
          conflict('LISTING_INACTIVE', 'Listing is not active.');
        }
        const at = clock().toISOString();
        const row = { id: id('cnv'), ...wanted, createdAt: at, updatedAt: at };
        db.conversations.push(row);
        return { status: 201, data: view(db, row, user) };
      });
      res.status(result.status).json({ data: result.data });
    } catch (error) { next(error); }
  });

  // Conversations without messages are left out, somebody only opened them
  handle('get', '/conversations', (req, db) => {
    const user = identity(req, db);
    const { page, limit } = pageRules;
    const q = query(req.query, { page, limit });
    const rows = db.conversations.filter(row => row.consumerId === user.id || row.providerId === user.id)
      .map(row => view(db, row, user)).filter(row => row.lastMessage);
    return paginate(rows, q, 'updatedAt');
  });

  handle('get', '/conversations/:id', (req, db) => {
    const { user, row } = participant(req, db);
    return view(db, row, user);
  });

  handle('get', '/conversations/:id/messages', (req, db) => messagesOf(db, participant(req, db).row));

  return router;
}
