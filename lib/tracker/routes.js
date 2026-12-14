// Routes mounted at /tracker
const express = require('express');
const { qualified } = require('../schema');
const { SyncError, fetchBooks } = require('./goodreads');
const { normalise, libraryTitles } = require('./match');
const { createStore } = require('./store');

const PAGE_SIZE = 48;

function createTracker({ pool, schema, paginate, env = process.env }) {
    const router = express.Router();
    const db = pool.promise();
    const store = createStore(db);
    let syncing = false;

    router.get('/', async (req, res) => {
        try {
            const shelf = typeof req.query.shelf === 'string' ? req.query.shelf : '';
            const shelves = await store.shelves();
            const p = paginate(await store.count(shelf), req.query.page, PAGE_SIZE);
            const books = await store.books(shelf, p.size, p.offset);
            const link = (page) => `/tracker?${new URLSearchParams({ shelf, page })}`;

            res.render('tracker', {
                configured: !!env.GOODREADS_RSS_URL,
                books: books.map((b) => ({ ...b, stars: b.my_rating ? '★'.repeat(b.my_rating) : '' })),
                shelves: shelves.map((s) => ({
                    ...s,
                    active: s.name === shelf,
                    url: `/tracker?${new URLSearchParams({ shelf: s.name })}`
                })),
                allActive: !shelf,
                synced: parseInt(req.query.synced, 10) || 0,
                error: typeof req.query.error === 'string' ? req.query.error.slice(0, 200) : '',
                pager: { ...p, paged: p.pages > 1, prevUrl: link(p.page - 1), nextUrl: link(p.page + 1) }
            });
        } catch (err) {
            console.error('Error loading the tracker:', err);
            res.status(500).send('Error loading the book tracker');
        }
    });

    router.post('/sync', async (req, res) => {
        const fail = (message) => res.redirect(303, `/tracker?${new URLSearchParams({ error: message })}`);
        if (!env.GOODREADS_RSS_URL) return fail('Set GOODREADS_RSS_URL in .env first.');
        if (syncing) return fail('A sync is already running.');

        syncing = true;
        try {
            const { books, complete } = await fetchBooks(env.GOODREADS_RSS_URL);
            const titles = await libraryTitles(db, schema, qualified);
            for (const book of books) book.libraryTable = titles.get(normalise(book.title)) || null;
            await store.save(books, complete);
            res.redirect(303, `/tracker?synced=${books.length}`);
        } catch (err) {
            // Only SyncError messages are safe to show; others are logged
            if (!(err instanceof SyncError)) console.error('Error syncing Goodreads:', err);
            fail(err instanceof SyncError ? err.message : 'Sync failed. See the app log.');
        } finally {
            syncing = false;
        }
    });

    return router;
}

module.exports = { createTracker };
