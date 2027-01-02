// Routes mounted at /tracker
const express = require('express');
const { qualified } = require('../schema');
const { ImportError, parseExport } = require('./goodreads');
const { normalise, libraryTitles } = require('./match');
const { createDiscoverRouter } = require('./discover');
const { STATUSES, ShelfError, shelfLabel, cleanName, cleanRules, describeRules, SORTS, cleanSort } = require('./shelves');
const { readCookie } = require('../auth');
const { createStore } = require('./store');
const { createBookcaseRouter } = require('./bookcase');
const { SHELF_LIMIT, parseProfile, fetchShelf } = require('./widget');
const { EVERY_MS, TRIED, autoSync } = require('./autosync');
const { createReadingRouter } = require('./reading');
const { createScanRouter } = require('./scan');
const { createMosaicRouter } = require('./mosaic');
const { findPages, complete } = require('./pages');
const { lookUpGenres, toGenre } = require('./hardcover');
const { createYearRouter } = require('./year');
const { createRecapRouter } = require('./recap');
const { createSeriesRouter } = require('./series');
const { createEditRouter } = require('./edit');
const { createCleanupRouter } = require('../cleanup');

const PAGE_SIZE = 48;

const text = (value) => (typeof value === 'string' ? value : '');
const toId = (value) => (/^[1-9]\d{0,9}$/.test(value) ? Number(value) : 0);

function createTracker({ pool, schema, paginate, store: shared }) {
    const router = express.Router();
    const db = pool.promise();
    const store = shared || createStore(db);
    let busy = false; // one import or sync at a time

    // Reads every known shelf from the widget and adds what it finds
    async function syncShelves(profile) {
        const known = await store.goodreadsShelves();
        const statuses = [...new Set([...STATUSES, ...known.statuses])];
        const found = new Map();
        const cut = [];

        for (const shelf of new Set([...statuses, ...known.names])) {
            let books = await fetchShelf(profile, shelf);
            // A full shelf may hold more, so read it from the other end too
            if (books.length >= SHELF_LIMIT) {
                const oldest = await fetchShelf(profile, shelf, fetch, 'a');
                const newest = new Set(books.map((b) => b.goodreadsId));
                if (!oldest.some((b) => newest.has(b.goodreadsId))) cut.push(shelf);
                books = books.concat(oldest);
            }
            for (const book of books) {
                const key = book.goodreadsId || `${book.title}|${book.author}`;
                if (!found.has(key)) found.set(key, { ...book, shelves: [] });
                if (!found.get(key).shelves.includes(shelf)) found.get(key).shelves.push(shelf);
            }
        }
        if (!found.size) throw new ImportError('No books found. Check the link and that your profile is public.');

        const titles = await libraryTitles(db, schema, qualified);
        for (const book of found.values()) book.libraryTable = titles.get(normalise(book.title)) || null;
        const complete = [...new Set([...statuses, ...known.names])].filter((shelf) => !cut.includes(shelf));
        const removed = await store.merge([...found.values()], statuses, complete);
        return { count: found.size, cut, removed };
    }

    const coverNote = async (advice) => {
        const left = await store.withoutCover();
        return left ? ` ${left} still without a cover.${advice}` : '';
    };

    router.use(express.urlencoded({ extended: false }));
    router.use(createBookcaseRouter(store));
    router.use(createReadingRouter(store));
    router.use(createMosaicRouter(store));
    router.use(createYearRouter(store));
    router.use(createRecapRouter(store));
    router.use(createSeriesRouter(store));
    router.use(createEditRouter(store));
    router.use(createCleanupRouter(store));
    router.use(createDiscoverRouter(store));
    router.use(createScanRouter(store, () => libraryTitles(db, schema, qualified), undefined, complete));

    router.get('/', async (req, res) => {
        try {
            const name = text(req.query.shelf);
            const shelves = await store.shelves();
            const current = shelves.find((s) => s.name === name) || null;
            const q = text(req.query.q).trim().slice(0, 100);
            // An unknown shelf name shows nothing rather than every book
            const total = name && !current ? 0 : await store.count(current, q);
            const p = paginate(total, req.query.page, PAGE_SIZE);
            // each shelf's sort is remembered on this device; plain "shelfsort" is the one for All
            const cookie = `shelfsort${current ? current.id : ''}`;
            let [sort, order] = readCookie(req.headers.cookie, cookie).split('.');
            if (req.query.sort !== undefined) [sort, order] = [text(req.query.sort), text(req.query.order)];
            const chosen = cleanSort(sort, order);
            if (req.query.sort !== undefined) res.cookie(cookie, `${chosen.sort}.${chosen.order}`, { sameSite: 'lax', maxAge: 31536000000, path: '/tracker' });
            const books = total ? await store.books(current, p.size, p.offset, q, chosen) : [];
            const link = (page) => `/tracker?${new URLSearchParams({ shelf: name, page, ...(q && { q }) })}`;

            res.render('tracker', {
                books: books.map((b) => ({ ...b, stars: b.my_rating ? '★'.repeat(b.my_rating) : '' })),
                shelves: shelves.map((s, i) => ({
                    ...s,
                    label: shelfLabel(s.name),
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
                q,
                manage: req.query.manage === '1',
                sorts: Object.entries(SORTS).map(([value, x]) => ({ value, label: x.label, selected: value === chosen.sort })),
                sortName: chosen.sort ? SORTS[chosen.sort].label : '',
                ascending: chosen.order === 'asc',
                allActive: !name,
                profile: await store.setting('goodreads_profile'),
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

    // The page sends the chosen file as the request body; nothing is kept on disk
    router.post('/import', express.text({ type: 'text/csv', limit: '10mb' }), async (req, res) => {
        if (typeof req.body !== 'string') return res.status(400).json({ error: 'Choose a CSV file to import.' });
        if (busy) return res.status(409).json({ error: 'An import or sync is already running.' });

        busy = true;
        try {
            const books = parseExport(req.body);
            if (!books.length) throw new ImportError('That file has no books in it.');
            const titles = await libraryTitles(db, schema, qualified);
            for (const book of books) book.libraryTable = titles.get(normalise(book.title)) || null;
            await store.save(books, true);
            // The export has no covers, so fetch them straight away if we can
            const profile = await store.setting('goodreads_profile');
            if (profile) {
                await syncShelves(profile).catch((err) => console.error('Error fetching covers after import:', err.message));
            }
            const note = await coverNote(' Press Sync to fetch covers.');
            res.json({ notice: `Imported ${books.length} books.${note}` });
        } catch (err) {
            // Only ImportError messages are safe to show; others are logged
            const known = err instanceof ImportError;
            if (!known) console.error('Error importing from Goodreads:', err);
            res.status(known ? 400 : 500).json({ error: known ? err.message : 'Import failed. See the app log.' });
        } finally {
            busy = false;
        }
    });

    async function syncIfDue() {
        if (busy) return false;

        busy = true;
        try {
            const changed = await autoSync(store, syncShelves);
            return changed;
        } catch (err) {
            console.error('Error syncing with Goodreads automatically:', err.message);
            return false;
        } finally {
            busy = false;
        }
    }

    // Called by the tracker pages
    router.post('/sync/auto', async (req, res) => res.json({ changed: await syncIfDue() }));

    // Also sync with no page open, so the library is already up to date when you look

    // A few books at a time from Hardcover, only if you gave the app your Hardcover token
    let looking = false;
    async function fillGenres() {
        const token = process.env.HARDCOVER_TOKEN;
        if (looking || !token) return;
        looking = true;
        try {
            for (const book of await store.genreWork(10)) {
                const names = await lookUpGenres(book, token);
                if (names === null) break; // no connection, or refused: try again later
                await store.saveHardcover(book.id, toGenre(names));
                await new Promise((r) => setTimeout(r, 1200));
            }
        } catch (err) {
            console.error('Could not look up genres:', err.message);
        } finally {
            looking = false;
        }
    }

    // Fills in page counts Goodreads left out, a few books at a time; a book nobody knows is asked once
    const askedPages = new Set();
    let paging = false;
    async function fillPages() {
        if (paging) return;
        paging = true;
        try {
            const waiting = (await store.incompleteBooks()).filter((b) => !b.pages && !askedPages.has(b.id));
            for (const book of waiting.slice(0, 10)) {
                const pages = await findPages(book);
                if (pages === null) break; // no connection: try again later
                askedPages.add(book.id);
                if (pages > 0) await store.fixBook(book.id, { pages });
                await new Promise((r) => setTimeout(r, 1200));
            }
        } catch (err) {
            console.error('Could not look up page counts:', err.message);
        } finally {
            paging = false;
        }
    }

    router.keepSynced = () => {
        setTimeout(fillPages, 30000).unref();
        setInterval(fillPages, 3 * 60 * 1000).unref();
        setTimeout(fillGenres, 20000).unref();
        setInterval(fillGenres, 3 * 60 * 1000).unref();
        setTimeout(syncIfDue, 5000).unref();
        setInterval(syncIfDue, EVERY_MS).unref();
    };

    router.get('/reviews', async (req, res) => {
        try {
            const reviews = await store.reviews();
            res.render('reviews', { reviews, cut: reviews.some((r) => !r.whole) });
        } catch (err) {
            console.error('Error showing reviews:', err);
            res.status(500).send('Error showing reviews');
        }
    });

    // Picks up new books, shelf changes and ratings without an export
    router.post('/sync', async (req, res) => {
        const back = (query) => res.redirect(303, `/tracker?${new URLSearchParams(query)}`);
        if (busy) return back({ error: 'An import or sync is already running.' });

        busy = true;
        try {
            const profile = parseProfile(text((req.body || {}).profile) || await store.setting('goodreads_profile'));
            const { count, cut, removed } = await syncShelves(profile);
            await store.saveSetting('goodreads_profile', profile);
            await store.saveSetting(TRIED, String(Date.now()));

            const limit = cut.length ? ` The middle of ${cut.join(', ')} is too far down to sync.` : '';
            const gone = removed ? ` Removed ${removed} no longer on your Goodreads shelves.` : '';
            back({ notice: `Synced ${count} books.${gone}${await coverNote('')}${limit}` });
        } catch (err) {
            const known = err instanceof ImportError;
            if (!known) console.error('Error syncing with Goodreads:', err);
            back({ error: known ? err.message : 'Sync failed. See the app log.' });
        } finally {
            busy = false;
        }
    });

    return router;
}

module.exports = { createTracker };
