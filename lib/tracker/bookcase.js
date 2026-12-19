// The visual bookcase: how books and decorations are arranged, and how it looks.
const express = require('express');
const { ShelfError, shelfLabel, cleanName } = require('./shelves');
const { goalProgress } = require('./reading');

const ORIENTATIONS = ['upright', 'lean', 'pile', 'face'];
const DECOR = ['plant', 'bookend', 'candle', 'lamp', 'cat', 'ivy',
    'globe', 'teacup', 'hourglass', 'orb', 'owl', 'frame', 'lantern', 'pumpkin', 'clock', 'window', 'tree', 'stockings', 'trophy', 'flowers', 'jar', 'pens'];
const LIGHTS = ['lamp', 'candle', 'lantern', 'tree']; // decorations that can be switched off
const WEATHER = ['snow', 'rain']; // what the window shows besides clear sky
const WOODS = ['oak', 'walnut', 'white', 'metal', 'ink'];
const VIEWS = ['spines', 'covers'];
const DAYLIGHT = ['auto', 'day', 'night']; // auto goes by the clock
const PAPERS = ['plain', 'damask', 'stripes', 'stars', 'moons', 'flowers', 'leaves', 'dots', 'hearts', 'trellis', 'brick'];
const DEFAULT_THEME = { wood: 'walnut', wall: '#2b2f45', view: 'spines', paper: 'damask', light: 'auto' };
const MAX_ITEMS = 2000;

const isId = (value) => Number.isInteger(value) && value > 0;

// A saved theme, with anything missing or unknown replaced by the default
function cleanTheme(theme = {}) {
    const clean = {
        wood: WOODS.includes(theme.wood) ? theme.wood : DEFAULT_THEME.wood,
        wall: /^#[0-9a-f]{6}$/i.test(theme.wall) ? theme.wall : DEFAULT_THEME.wall,
        view: VIEWS.includes(theme.view) ? theme.view : DEFAULT_THEME.view,
        paper: PAPERS.includes(theme.paper) ? theme.paper : DEFAULT_THEME.paper,
        light: DAYLIGHT.includes(theme.light) ? theme.light : DEFAULT_THEME.light
    };
    // "Your own": the look last set by hand, kept while a ready-made theme is on
    const { own } = theme;
    if (own && WOODS.includes(own.wood) && /^#[0-9a-f]{6}$/i.test(own.wall) && PAPERS.includes(own.paper)) {
        clean.own = { wood: own.wood, wall: own.wall, paper: own.paper };
    }
    return clean;
}

// A shelf's items as sent by the page: { book, o } or { decor }. A book appears once.
// A light that is switched off is { decor, o: 'off' }; a window with weather is { decor, o: 'snow' }.
const decorItem = (decor, o) => ((o === 'off' && LIGHTS.includes(decor)) || (decor === 'window' && WEATHER.includes(o)) ? { decor, o } : { decor });
function cleanItems(items) {
    if (!Array.isArray(items) || items.length > MAX_ITEMS) throw new ShelfError('That arrangement can’t be saved.');
    const seen = new Set();
    return items.flatMap((item) => {
        if (item && DECOR.includes(item.decor)) return [decorItem(item.decor, item.o)];
        if (!item || !isId(item.book) || seen.has(item.book)) return [];
        seen.add(item.book);
        return [{ book: item.book, o: ORIENTATIONS.includes(item.o) ? item.o : 'upright' }];
    });
}

// The saved arrangement applied to the books now on the shelf: books that left
// are dropped, and books not yet arranged go at the end, standing upright.
function arrange(saved, bookIds) {
    const waiting = new Set(bookIds);
    const items = [];
    for (const row of saved) {
        if (row.decor) items.push(decorItem(row.decor, row.orientation));
        else if (waiting.delete(row.book_id)) items.push({ book: row.book_id, o: row.orientation });
    }
    for (const id of waiting) items.push({ book: id, o: 'upright' });
    return items;
}

// Colour and height-to-width ratio the page measured from a cover
function cleanLooks(books) {
    if (!Array.isArray(books)) return [];
    return books.slice(0, MAX_ITEMS).filter((b) => b && isId(b.id)
        && /^#[0-9a-f]{6}$/i.test(b.colour) && b.aspect > 0.5 && b.aspect < 3);
}

// The type of an uploaded picture, judged by its first bytes
function imageType(data) {
    if (!Buffer.isBuffer(data) || data.length < 12) return null;
    if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
    if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
    if (data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
    return null;
}

// Routes under /tracker for the bookcase page
function createBookcaseRouter(store) {
    const router = express.Router();
    const id = (value) => (/^[1-9]\d{0,9}$/.test(value) ? Number(value) : 0);

    const handle = (work) => async (req, res) => {
        try {
            const result = await work(req, res);
            if (!res.headersSent) res.json(result || { ok: true });
        } catch (err) {
            const known = err instanceof ShelfError;
            if (!known) console.error('Error in the bookcase:', err);
            res.status(known ? 400 : 500).json({ error: known ? err.message : 'That didn’t work. See the app log.' });
        }
    };

    router.get('/bookcase', (req, res) => res.render('bookcase'));

    router.get('/bookcase/data', handle(async () => {
        const year = new Date().getFullYear();
        const [theme, content, books, target] = await Promise.all(
            [store.setting('theme'), store.bookcase(), store.readBooks(), store.setting(`goal_${year}`)]);
        let saved = {};
        try {
            saved = JSON.parse(theme || '{}');
        } catch {
            // an unreadable theme falls back to the default
        }
        return {
            theme: cleanTheme(saved),
            shelves: content.shelves.map(({ shelf, bookIds, layout }) => ({
                id: shelf.id,
                name: shelf.name,
                label: shelfLabel(shelf.name),
                kind: shelf.kind,
                wood: WOODS.includes(shelf.wood) ? shelf.wood : '',
                lights: !!shelf.lights,
                hidden: !!shelf.hidden,
                items: arrange(layout, bookIds),
                original: bookIds // newest added first, as the tracker lists them
            })),
            books: content.books,
            goal: goalProgress(books, Number(target) || 0) // for the trophy
        };
    }));

    router.put('/bookcase/theme', handle(async (req) => {
        await store.saveSetting('theme', JSON.stringify(cleanTheme(req.body)));
    }));

    router.post('/bookcase/shelves', handle(async (req) => {
        await store.createShelf(cleanName((req.body || {}).name), 'custom');
    }));

    router.put('/bookcase/shelves/:id', handle(async (req) => {
        await store.saveLayout(id(req.params.id), cleanItems((req.body || {}).items));
    }));

    router.put('/bookcase/shelves/:id/options', handle(async (req) => {
        const body = req.body || {};
        await store.shelfOptions(id(req.params.id), {
            wood: WOODS.includes(body.wood) ? body.wood : null,
            lights: body.lights ? 1 : 0,
            hidden: body.hidden ? 1 : 0
        });
    }));

    // Puts a book on one of your shelves, taking it off `from` if that is yours too
    router.post('/bookcase/move', handle(async (req) => {
        const { book, from, to } = req.body || {};
        await store.moveBook(Number(book) || 0, Number(from) || 0, Number(to) || 0);
    }));

    router.post('/bookcase/looks', handle(async (req) => {
        await store.saveLooks(cleanLooks((req.body || {}).books));
    }));

    router.put('/books/:bookId/spine', express.raw({ type: 'image/*', limit: '1mb' }), handle(async (req) => {
        const type = imageType(req.body);
        if (!type) throw new ShelfError('Choose a JPEG, PNG or WebP picture.');
        await store.saveSpine(id(req.params.bookId), type, req.body);
    }));

    router.delete('/books/:bookId/spine', handle(async (req) => {
        await store.deleteSpine(id(req.params.bookId));
    }));

    router.get('/spines/:bookId', handle(async (req, res) => {
        const spine = await store.spine(id(req.params.bookId));
        if (!spine) return res.sendStatus(404);
        res.set({ 'Content-Type': spine.mime, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' });
        res.send(spine.image);
    }));

    // An upload over the size limit is refused before it reaches a route
    router.use((err, req, res, next) => {
        if (err.type === 'entity.too.large') return res.status(413).json({ error: 'That picture is over 1 MB.' });
        next(err);
    });

    return router;
}

module.exports = {
    ORIENTATIONS, DECOR, WOODS, DEFAULT_THEME,
    cleanTheme, cleanItems, arrange, cleanLooks, imageType, createBookcaseRouter
};
