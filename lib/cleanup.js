// Books in the tracker that are missing a page count, an ISBN or a cover, fixed in one place
const express = require('express');
const { ShelfError } = require('./tracker/shelves');
const { cleanCover, cleanIsbn, lookUp } = require('./tracker/scan');
const { findIsbn } = require('./tracker/pages');

const missing = (b) => [!b.pages && 'pages', !b.isbn && 'isbn', !b.cover && 'cover'].filter(Boolean);

// What the page may change: pages, ISBN, cover. A blank field is left as it is, never cleared.
function cleanFix(body = {}) {
    const fix = {};
    const pages = Math.floor(Number(body.pages));
    if (body.pages !== undefined && body.pages !== '') {
        if (!(pages > 0 && pages < 100000)) throw new ShelfError('The page count must be a number from 1 to 99999.');
        fix.pages = pages;
    }
    if (body.isbn) {
        fix.isbn = cleanIsbn(body.isbn);
        if (!fix.isbn) throw new ShelfError('That is not a valid ISBN.');
    }
    if (body.cover) {
        fix.cover = cleanCover(body.cover);
        if (!fix.cover) throw new ShelfError('Covers can only come from Open Library or Google Books.');
    }
    return fix;
}

function createCleanupRouter(store, look = lookUp, search = findIsbn) {
    const router = express.Router();
    const toId = (v) => (/^[1-9]\d{0,9}$/.test(v) ? Number(v) : 0);
    const handle = (work) => async (req, res) => {
        try {
            res.json(await work(req));
        } catch (err) {
            const known = err instanceof ShelfError;
            if (!known) console.error('Error in clean-up:', err);
            res.status(known ? 400 : 500).json({ error: known ? err.message : 'That did not work. See the app log.' });
        }
    };

    router.get('/cleanup', (req, res) => res.render('cleanup'));

    router.get('/cleanup/data', handle(async () => {
        const books = (await store.incompleteBooks()).map((b) => ({ ...b, missing: missing(b) }));
        return { books };
    }));

    router.put('/cleanup/books/:id', handle(async (req) => {
        const fix = cleanFix(req.body);
        if (!Object.keys(fix).length) throw new ShelfError('Nothing to save.');
        await store.fixBook(toId(req.params.id), fix);
        return { ok: true };
    }));

    // Fills in what is missing: by ISBN, first finding that by title and author if there is none
    router.post('/cleanup/books/:id/lookup', handle(async (req) => {
        const book = (await store.incompleteBooks()).find((b) => b.id === toId(req.params.id));
        if (!book) throw new ShelfError('That book is no longer missing anything.');
        const fix = {};
        let isbn = cleanIsbn(book.isbn);
        if (!isbn) {
            isbn = await search(book);
            if (!isbn) throw new ShelfError('No ISBN found by its title and author. Type it from the back of the book.');
            fix.isbn = isbn;
        }
        const found = (!book.pages || !book.cover) && await look(isbn);
        if (!found && !fix.isbn) throw new ShelfError('Neither service knows that ISBN.');
        if (!book.pages && found && found.pages) fix.pages = found.pages;
        if (!book.cover && found && found.cover) fix.cover = found.cover;
        if (!Object.keys(fix).length) throw new ShelfError('The services had nothing new for it.');
        await store.fixBook(book.id, fix);
        return { ok: true, filled: Object.keys(fix) };
    }));

    return router;
}

module.exports = { cleanFix, createCleanupRouter, missing };
