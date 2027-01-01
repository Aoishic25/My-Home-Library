// Adding a book by its barcode, and checking whether you already have it
const express = require('express');
const { normalise } = require('./match');
const { STATUSES, ShelfError } = require('./shelves');
const { goodreadsLink } = require('./reviews');

const COVER_HOSTS = ['covers.openlibrary.org', 'books.google.com'];

// The 13-digit ISBN for a typed or scanned code, or '' if it is not a book's number.
// Old 10-digit ISBNs are converted, so both forms of one book compare equal.
function cleanIsbn(value) {
    const code = String(value || '').toUpperCase().replace(/[^0-9X]/g, '');
    const sum13 = (digits) => [...digits].reduce((total, d, i) => total + Number(d) * (i % 2 ? 3 : 1), 0);
    if (/^97[89]\d{10}$/.test(code)) return sum13(code) % 10 === 0 ? code : '';
    if (/^\d{9}[\dX]$/.test(code)) {
        const check = [...code].reduce((total, d, i) => total + (d === 'X' ? 10 : Number(d)) * (10 - i), 0);
        if (check % 11 !== 0) return '';
        const stem = `978${code.slice(0, 9)}`;
        return stem + ((10 - (sum13(stem) % 10)) % 10);
    }
    return '';
}

const surname = (author) => normalise(author).split(' ').pop() || '';

// The same book: the same ISBN, or the same title (ignoring series and subtitle) by the same author
function sameBook(a, b) {
    const isbn = cleanIsbn(a.isbn);
    if (isbn && isbn === cleanIsbn(b.isbn)) return true;
    const title = normalise(a.title);
    return !!title && title === normalise(b.title) && (!surname(a.author) || !surname(b.author) || surname(a.author) === surname(b.author));
}

// A picture for a wish that has none, borrowed from a book of yours: the same title, the first of the
// same series, or failing those another series by that author. Wishes are often whole series.
function coverFor(wish, books) {
    const series = (text) => normalise(text).replace(/ (trilogy|series|chronicles?|saga|duology)$/, '');
    const name = String(wish.title || '').replace(/\s*\([^()]*\)\s*$/, '');
    const inSeries = (title) => /\(([^()]*?),? #[\d.-]+\)\s*$/.exec(title || '');
    const theirs = books.filter((b) => b.cover && surname(b.author) === surname(wish.author));
    const hit = theirs.find((b) => normalise(b.title) === normalise(name))
        || theirs.find((b) => inSeries(b.title) && series(inSeries(b.title)[1]) === series(name))
        || theirs.find((b) => /#1\)\s*$/.test(b.title));
    return hit ? hit.cover : null;
}

// Only the cover picture's address from the two lookup services is kept
function cleanCover(value) {
    try {
        const url = new URL(String(value));
        url.protocol = 'https:';
        return COVER_HOSTS.includes(url.hostname) && url.href.length <= 500 ? url.href : null;
    } catch {
        return null;
    }
}

// A shop link for the wishlist: only ordinary web addresses are kept
function cleanLink(value) {
    try {
        const url = new URL(String(value || '').trim());
        return ['http:', 'https:'].includes(url.protocol) && url.href.length <= 500 ? url.href : '';
    } catch {
        return '';
    }
}

const cleanPrice = (value) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, 30);

// The day a book was finished, if one was given. A day of grace for clocks ahead of the server's.
function cleanFinished(value) {
    const day = String(value || '').trim();
    if (!day) return null;
    const at = Date.parse(`${day}T00:00:00Z`);
    const real = /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(at) && new Date(at).toISOString().startsWith(day);
    if (!real || day < '1900' || at > Date.now() + 86400000) throw new ShelfError('Use a real date, today or earlier, for when you finished.');
    return day;
}

// What the page sends to add a book, trimmed to what the table holds
function cleanBook(body = {}) {
    const text = (value, max) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
    const title = text(body.title, 500);
    const author = text(body.author, 255);
    if (!title || !author) throw new ShelfError('A book needs a title and an author.');
    const pages = Math.floor(Number(body.pages));
    const status = STATUSES.includes(body.status) ? body.status : 'to-read';
    return {
        title,
        author,
        isbn: cleanIsbn(body.isbn) || null,
        pages: pages > 0 && pages < 100000 ? pages : null,
        coverUrl: cleanCover(body.cover),
        status,
        finished: status === 'read' ? cleanFinished(body.finished) : null,
        owned: !!body.owned
    };
}

// Asks Open Library, then Google Books. Only the ISBN is sent. Returns null if neither knows it.
async function lookUp(isbn, get = fetch) {
    const ask = async (url) => {
        try {
            const res = await get(url, { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'MyHomeLibrary' } });
            return res.ok ? await res.json() : null;
        } catch {
            return null;
        }
    };
    const open = await ask(`https://openlibrary.org/search.json?isbn=${isbn}&fields=title,author_name,number_of_pages_median,cover_i&limit=1`);
    const doc = open && open.docs && open.docs[0];
    if (doc && doc.title) {
        return {
            title: doc.title,
            author: (doc.author_name || [])[0] || '',
            pages: doc.number_of_pages_median || null,
            cover: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null
        };
    }
    const google = await ask(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`);
    const info = google && google.items && google.items[0] && google.items[0].volumeInfo;
    if (info && info.title) {
        return {
            title: info.title,
            author: (info.authors || [])[0] || '',
            pages: info.pageCount || null,
            cover: cleanCover((info.imageLinks || {}).thumbnail)
        };
    }
    return null;
}

// Where you already have it: in the book tracker, and in the physical collection's tables
function ownedAs(book, tracked, titles) {
    const found = tracked.filter((t) => sameBook(book, t)).map((t) => {
        const state = { read: 'you have read it', 'currently-reading': 'you are reading it', 'to-read': 'it is on your want-to-read list' }[t.status] || `marked ${t.status}`;
        const stars = t.my_rating ? ` (${'★'.repeat(t.my_rating)})` : '';
        const copy = t.library_table ? ', and you have a copy' : '';
        return {
            id: t.id, title: t.title, text: `In your book tracker: ${state}${stars}${copy}.`,
            status: t.status, rating: t.my_rating || 0, link: goodreadsLink(t), scanned: String(t.goodreads_id || '').startsWith('s')
        };
    });
    const table = book.title && titles.get(normalise(book.title));
    if (table) found.push({ title: book.title, text: `In your physical collection, under “${table}”.` });
    return found;
}

// `titles()` gives the physical collection as a Map of normalised title -> table
// `fill(book)` adds the cover and page count a new book lacks
function createScanRouter(store, titles, get = fetch, fill = async (book) => book) {
    const router = express.Router();
    const handle = (work) => async (req, res) => {
        try {
            res.json(await work(req));
        } catch (err) {
            const known = err instanceof ShelfError;
            if (!known) console.error('Error scanning a book:', err);
            res.status(known ? 400 : 500).json({ error: known ? err.message : 'That didn’t work. See the app log.' });
        }
    };

    router.get('/scan', (req, res) => res.render('scan'));

    // By ISBN; a title and author can be given instead when the services don't know the number
    router.get('/scan/check', handle(async (req) => {
        const isbn = cleanIsbn(req.query.isbn);
        const typed = String(req.query.title || '').trim();
        if (!isbn && !typed) throw new ShelfError('That isn’t a book’s ISBN. It is the 13-digit number by the barcode, starting 978 or 979.');
        const found = typed ? null : await lookUp(isbn, get);
        const book = { isbn, title: typed || (found && found.title) || '', author: String(req.query.author || (found && found.author) || '') };
        const wished = (await store.wishlist()).some((w) => sameBook(book, w));
        return { isbn, found, owned: ownedAs(book, await store.allBooks(), await titles()), wished };
    }));

    router.post('/scan/add', handle(async (req) => {
        const book = cleanBook(req.body);
        const already = (await store.allBooks()).find((t) => sameBook(book, t));
        if (already) throw new ShelfError(`“${already.title}” is already in your book tracker.`);
        const table = (await titles()).get(normalise(book.title)) || null;
        // without a finish date from you, none is made up
        const id = await store.addScanned({ ...await fill(book), libraryTable: table || (book.owned ? 'my copy' : null), undated: true });
        // having it now, you no longer wish for it
        for (const wish of await store.wishlist()) if (sameBook(book, wish)) await store.removeWish(wish.id);
        return { id };
    }));

    const toId = (value) => (/^[1-9]\d{0,9}$/.test(value) ? Number(value) : 0);

    router.post('/books/:id/reading', handle(async (req) => {
        await store.startReading(toId(req.params.id));
        return { ok: true };
    }));

    router.delete('/scan/books/:id', handle(async (req) => {
        await store.removeScanned(toId(req.params.id));
        return { ok: true };
    }));

    router.get('/wishlist', (req, res) => res.render('wishlist'));

    router.get('/wishlist/data', handle(async () => {
        const [wishes, books] = await Promise.all([store.wishlist(), store.allBooks()]);
        return { wishes: wishes.map((w) => ({ ...w, cover: w.cover || coverFor(w, books) })) };
    }));

    router.post('/wishlist', handle(async (req) => {
        const book = cleanBook(req.body);
        const have = (await store.allBooks()).find((t) => sameBook(book, t));
        if (have) throw new ShelfError(`You already have “${have.title}” in your book tracker.`);
        const listed = (await store.wishlist()).find((w) => sameBook(book, w));
        if (listed) throw new ShelfError(`“${listed.title}” is already on your wishlist.`);
        // with no cover given and none of your books to borrow one from, one is looked up
        const full = book.coverUrl || coverFor(book, await store.allBooks()) ? book : await fill(book);
        // the larger picture, so it is sharp in the shop window
        const coverUrl = full.coverUrl && full.coverUrl.replace(/(covers\.openlibrary\.org\/b\/id\/\d+)-M\.jpg$/, '$1-L.jpg');
        return { id: await store.addWish({ ...full, coverUrl, price: cleanPrice(req.body.price), link: cleanLink(req.body.link) }) };
    }));

    router.put('/wishlist/:id', handle(async (req) => {
        const body = req.body || {};
        await store.updateWish(toId(req.params.id), { price: cleanPrice(body.price), link: cleanLink(body.link) });
        return { ok: true };
    }));

    router.delete('/wishlist/:id', handle(async (req) => {
        await store.removeWish(toId(req.params.id));
        return { ok: true };
    }));

    // Bought it: the book moves into the library as one you own and haven't read
    router.post('/wishlist/:id/bought', handle(async (req) => {
        const wish = (await store.wishlist()).find((w) => w.id === toId(req.params.id));
        if (!wish) throw new ShelfError('That book is no longer on your wishlist.');
        if (!(await store.allBooks()).some((t) => sameBook(wish, t))) {
            const table = (await titles()).get(normalise(wish.title)) || null;
            await store.addScanned({ ...cleanBook({ ...wish, status: 'to-read', owned: true }), libraryTable: table || 'my copy' });
        }
        await store.removeWish(wish.id);
        return { title: wish.title };
    }));

    return router;
}

module.exports = { cleanFinished, coverFor, cleanBook, cleanCover, cleanIsbn, cleanLink, createScanRouter, lookUp, ownedAs, sameBook };
