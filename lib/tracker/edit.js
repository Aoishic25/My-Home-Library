// Correcting a book after it is added: the day you finished it, and a cover of your own
const express = require('express');
const { imageType } = require('./bookcase');
const { cleanFinished } = require('./scan');
const { ShelfError } = require('./shelves');

function createEditRouter(store) {
    const router = express.Router();
    const id = (value) => (/^[1-9]\d{0,9}$/.test(value) ? Number(value) : 0);

    const handle = (work) => async (req, res) => {
        try {
            const answer = await work(req, res);
            if (!res.headersSent) res.json(answer || { ok: true });
        } catch (err) {
            const known = err instanceof ShelfError;
            if (!known) console.error('Error editing a book:', err);
            res.status(known ? 400 : 500).json({ error: known ? err.message : 'That didn’t work. See the app log.' });
        }
    };

    const find = async (req) => {
        const book = await store.editable(id(req.params.bookId));
        if (!book) throw new ShelfError('That book no longer exists.');
        return book;
    };

    router.get('/books/:bookId/edit', handle(find));

    router.put('/books/:bookId/finished', handle(async (req) => {
        const book = await find(req);
        if (book.status !== 'read') throw new ShelfError('Only a book you have read has a finish date.');
        const day = cleanFinished((req.body || {}).finished);
        if (day && book.started && book.started > day) throw new ShelfError(`You started it on ${book.started}, so it can’t be finished before that.`);
        await store.setFinished(book.id, day);
    }));

    router.put('/books/:bookId/cover', express.raw({ type: 'image/*', limit: '1mb' }), handle(async (req) => {
        const type = imageType(req.body);
        if (!type) throw new ShelfError('Choose a JPEG, PNG or WebP picture.');
        await store.saveCover((await find(req)).id, type, req.body);
    }));

    router.delete('/books/:bookId/cover', handle(async (req) => {
        await store.deleteCover((await find(req)).id);
    }));

    router.get('/covers/:bookId', handle(async (req, res) => {
        const cover = await store.cover(id(req.params.bookId));
        if (!cover) return res.sendStatus(404);
        res.set({ 'Content-Type': cover.mime, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' });
        res.send(cover.image);
    }));

    return router;
}

module.exports = { createEditRouter };
