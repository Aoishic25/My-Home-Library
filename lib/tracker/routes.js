// Routes mounted at /tracker
const express = require('express');
const { qualified } = require('../schema');
const { SyncError, fetchBooks } = require('./goodreads');
const { normalise, libraryTitles } = require('./match');
const { STATUSES, ShelfError, cleanName, cleanRules, describeRules } = require('./shelves');
const { createStore } = require('./store');

const PAGE_SIZE = 48;

const text = (value) => (typeof value === 'string' ? value : '');
const toId = (value) => (/^[1-9]\d{0,9}$/.test(value) ? Number(value) : 0);

function createTracker({ pool, schema, paginate, env = process.env }) {
    const router = express.Router();
    const db = pool.promise();
    const store = createStore(db);
    let syncing = false;

    router.use(express.urlencoded({ extended: false }));

    router.get('/', async (req, res) => {
        try {
            const name = text(req.query.shelf);
            const shelves = await store.shelves();
            const current = shelves.find((s) => s.name === name) || null;
            // An unknown shelf name shows nothing rather than every book
            const total = name && !current ? 0 : await store.count(current);
            const p = paginate(total, req.query.page, PAGE_SIZE);
            const books = total ? await store.books(current, p.size, p.offset) : [];
            const link = (page) => `/tracker?${new URLSearchParams({ shelf: name, page })}`;

            res.render('tracker', {
                configured: !!env.GOODREADS_RSS_URL,
                books: books.map((b) => ({ ...b, stars: b.my_rating ? '★'.repeat(b.my_rating) : '' })),
                shelves: shelves.map((s, i) => ({
                    ...s,
                    active: s === current,
                    url: `/tracker?${new URLSearchParams({ shelf: s.name })}`,
                    editable: s.kind !== 'goodreads',
                    smart: s.kind === 'smart',
                    rules: s.kind === 'smart' ? describeRules(s) : '',
                    first: i === 0,
                    last: i === shelves.length - 1
                })),
                customShelves: shelves.filter((s) => s.kind === 'custom'),
                tags: shelves.filter((s) => s.kind === 'goodreads' && !STATUSES.includes(s.name)).map((s) => s.name),
                statuses: STATUSES,
                removeFrom: current && current.kind === 'custom' ? current.id : 0,
                view: { shelf: name, page: p.page },
                manage: req.query.manage === '1',
                allActive: !name,
                synced: parseInt(req.query.synced, 10) || 0,
                notice: text(req.query.notice).slice(0, 200),
                error: text(req.query.error).slice(0, 200),
                pager: { ...p, paged: p.pages > 1, prevUrl: link(p.page - 1), nextUrl: link(p.page + 1) }
            });
        } catch (err) {
            console.error('Error loading the tracker:', err);
            res.status(500).send('Error loading the book tracker');
        }
    });

    // Runs a change to the shelves, then returns to the view it was made from.
    // The change may return { shelf, notice } to alter where that is.
    function action(work) {
        return async (req, res) => {
            const form = req.body || {};
            const back = { shelf: text(form.shelf), page: text(form.page) || '1' };
            if (form.manage) back.manage = '1';
            try {
                Object.assign(back, await work(req, form));
            } catch (err) {
                if (!(err instanceof ShelfError)) console.error('Error changing shelves:', err);
                back.error = err instanceof ShelfError ? err.message : 'That change failed. See the app log.';
            }
            res.redirect(303, `/tracker?${new URLSearchParams(back)}`);
        };
    }

    router.post('/shelves', action(async (req, form) => {
        const name = cleanName(form.name);
        const smart = form.kind === 'smart';
        await store.createShelf(name, smart ? 'smart' : 'custom', smart ? cleanRules(form) : {});
        return { shelf: name, page: '1' };
    }));

    router.post('/shelves/:id/rename', action(async (req, form) => {
        const name = cleanName(form.name);
        const old = await store.renameShelf(toId(req.params.id), name);
        return form.shelf === old ? { shelf: name } : {};
    }));

    router.post('/shelves/:id/delete', action(async (req, form) => {
        const old = await store.deleteShelf(toId(req.params.id));
        return form.shelf === old ? { shelf: '', page: '1' } : {};
    }));

    router.post('/shelves/:id/move', action(async (req, form) => {
        await store.moveShelf(toId(req.params.id), form.direction === 'earlier' ? -1 : 1);
    }));

    router.post('/books/:bookId/shelves', action(async (req, form) => {
        const shelf = await store.addBook(toId(text(form.target)), toId(req.params.bookId));
        return { notice: `Added to ${shelf}.` };
    }));

    router.post('/books/:bookId/shelves/:id/remove', action(async (req) => {
        const shelf = await store.removeBook(toId(req.params.id), toId(req.params.bookId));
        return { notice: `Removed from ${shelf}.` };
    }));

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
