// Your reading life: the yearly goal and wrap-up, and what you note about each book.
const express = require('express');
const { ShelfError } = require('./shelves');

const TOP_SHELF = 'Top 12';
const TOP_LIMIT = 12;

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const whole = (value, max) => Math.min(max, Math.max(0, Math.floor(Number(value)) || 0));

// A real calendar date as YYYY-MM-DD, or null
function cleanDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : null;
}

// The details form as sent by the page, trimmed to what the table holds
function cleanDetails(body = {}) {
    return {
        note: text(body.note, 4000),
        quotes: text(body.quotes, 4000),
        signed: !!body.signed,
        reads: whole(body.reads, 99),
        colour: /^#[0-9a-f]{6}$/i.test(body.colour) ? body.colour.toLowerCase() : null
    };
}

// A finished reading session as sent by the timer, or null
function cleanSession(body = {}) {
    const minutes = whole(body.minutes, 600);
    const day = cleanDate(body.day);
    const book = Number.isInteger(body.book) && body.book > 0 ? body.book : null;
    return minutes && day ? { book, minutes, day } : null;
}

// What a year picker offers: the years with books, and this year even before you have finished one
const withThisYear = (years) => [...new Set([...years, new Date().getFullYear()])].sort((a, b) => b - a);

// The wrap-up for one year, from the books marked read
function summarise(books, year) {
    const years = [...new Set(books.filter((b) => b.dateRead).map((b) => Number(b.dateRead.slice(0, 4))))];
    const read = books.filter((b) => b.dateRead && b.dateRead.startsWith(`${year}-`))
        .sort((a, b) => a.dateRead.localeCompare(b.dateRead));
    const months = Array.from({ length: 12 }, () => ({ books: 0, pages: 0 }));
    const authors = new Map();
    for (const book of read) {
        const month = months[Number(book.dateRead.slice(5, 7)) - 1];
        month.books++;
        month.pages += book.pages || 0;
        authors.set(book.author, (authors.get(book.author) || 0) + 1);
    }
    const sized = read.filter((b) => b.pages).sort((a, b) => a.pages - b.pages);
    const rated = read.filter((b) => b.rating);
    return {
        year,
        years: [...new Set([...years, year])].sort((a, b) => b - a),
        count: read.length,
        pages: read.reduce((sum, b) => sum + (b.pages || 0), 0),
        rating: rated.length ? Math.round(rated.reduce((sum, b) => sum + b.rating, 0) / rated.length * 10) / 10 : null,
        shortest: sized[0] || null,
        longest: sized[sized.length - 1] || null,
        authors: [...authors].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3)
            .map(([name, count]) => ({ name, count })),
        undated: books.filter((b) => !b.dateRead).length,
        months,
        read
    };
}

// Every year you have finished books in, side by side, and how this year compares with last year
// at the same point (so a half-finished year is not set against a whole one). `today` is YYYY-MM-DD.
function compareYears(books, today) {
    const dated = books.filter((b) => b.dateRead);
    // this year has its line even before you finish a book in it
    const running = dated.length ? [Number(today.slice(0, 4))] : [];
    const years = [...new Set([...running, ...dated.map((b) => Number(b.dateRead.slice(0, 4)))])].sort((a, b) => b - a);
    const rows = years.map((year) => {
        const s = summarise(dated, year);
        const busiest = s.months.reduce((best, m, i) => (m.books > s.months[best].books ? i : best), 0);
        return { year, count: s.count, pages: s.pages, rating: s.rating, busiest: s.count ? busiest + 1 : null };
    });
    const year = Number(today.slice(0, 4));
    const monthDay = today.slice(5);
    const upTo = (y) => dated.filter((b) => b.dateRead.startsWith(`${y}-`) && b.dateRead.slice(5) <= monthDay).length;
    const hadLast = rows.some((r) => r.year === year - 1);
    return {
        rows,
        sameTime: hadLast ? { year, previous: year - 1, now: upTo(year), then: upTo(year - 1) } : null
    };
}

// How the year's reading goal is going, as of `now`: books read so far this year, the pace against
// an even spread over the year, and where that pace leads
function goalProgress(books, target, now = new Date()) {
    const year = now.getFullYear();
    const read = books.filter((b) => b.dateRead && b.dateRead.startsWith(`${year}-`)).length;
    const passed = (now - new Date(year, 0, 1)) / (new Date(year + 1, 0, 1) - new Date(year, 0, 1));
    const ahead = Math.round(read - target * passed);
    const done = target > 0 && read >= target;
    return {
        year,
        target,
        read,
        done,
        fraction: target ? Math.min(1, read / target) : 0,
        pace: !target || done ? '' : ahead >= 1 ? 'ahead' : ahead <= -1 ? 'behind' : 'on',
        by: Math.abs(ahead),
        projected: target && !done && passed >= 0.08 ? Math.round(read / passed) : null
    };
}

const { cleanPage, describe } = require('./progress');
const { goodreadsLink } = require('./reviews');

const todayIso = () => new Date().toLocaleDateString('en-CA');

// Routes under /tracker for the reading page and each book's details
function createReadingRouter(store) {
    const router = express.Router();
    const id = (value) => (/^[1-9]\d{0,9}$/.test(value) ? Number(value) : 0);

    const handle = (work) => async (req, res) => {
        try {
            res.json(await work(req) || { ok: true });
        } catch (err) {
            const known = err instanceof ShelfError;
            if (!known) console.error('Error in the reading pages:', err);
            res.status(known ? 400 : 500).json({ error: known ? err.message : 'That didn’t work. See the app log.' });
        }
    };

    router.get('/stats', (req, res) => res.render('stats'));

    router.get('/stats/data', handle(async (req) => {
        const year = whole(req.query.year, 9999) || new Date().getFullYear();
        const [books, goal, quotes, sessions, reading] = await Promise.all(
            [store.readBooks(), store.setting(`goal_${year}`), store.quotes(), store.sessions(year), store.reading()]);
        const target = Number(goal) || 0;
        const progress = goalProgress(books, target);
        const compare = compareYears(books, todayIso());
        const summary = summarise(books, year);
        return { ...summary, years: withThisYear(summary.years), goal: target, progress: progress.year === year ? progress : null, quotes, sessions, compare,
            reading: reading.map((b) => ({ id: b.id, title: b.title, author: b.author, cover: b.cover, ...describe(b, b.pages, todayIso()) })) };
    }));

    router.put('/goal', handle(async (req) => {
        const { year, goal } = req.body || {};
        await store.saveSetting(`goal_${whole(year, 9999)}`, String(whole(goal, 999)));
    }));

    // Everything you have saved from your books, for the quote frame
    router.get('/quotes', handle(async () => ({ quotes: await store.quotes() })));

    router.post('/sessions', handle(async (req) => {
        const session = cleanSession(req.body);
        if (!session) throw new ShelfError('That session can’t be logged.');
        await store.addSession(session);
    }));

    router.delete('/sessions/:sessionId', handle(async (req) => {
        await store.deleteSession(id(req.params.sessionId));
    }));

    router.get('/books/:bookId/details', handle(async (req) => {
        const book = id(req.params.bookId);
        const [details, goodreads] = await Promise.all([store.details(book), store.goodreadsFor(book)]);
        return {
            ...details,
            goodreads: goodreads && {
                link: goodreadsLink(goodreads), rating: goodreads.rating || 0,
                review: goodreads.review || '', whole: !!goodreads.whole
            }
        };
    }));

    router.put('/books/:bookId/details', handle(async (req) => {
        await store.saveDetails(id(req.params.bookId), cleanDetails(req.body));
    }));

    router.get('/books/:bookId/progress', handle(async (req) => {
        const p = await store.progress(id(req.params.bookId));
        return p.page === null ? { page: 0, pages: p.pages, text: '' } : describe(p, p.pages, todayIso());
    }));

    router.put('/books/:bookId/progress', handle(async (req) => {
        await store.saveProgress(id(req.params.bookId), cleanPage((req.body || {}).page), todayIso());
        const p = await store.progress(id(req.params.bookId));
        return p.page === null ? { page: 0, pages: p.pages, text: '' } : describe(p, p.pages, todayIso());
    }));

    router.post('/books/:bookId/finish', handle(async (req) => {
        await store.finishBook(id(req.params.bookId), todayIso());
    }));

    // Adds the book to the Top 12 shelf, or takes it off
    router.post('/books/:bookId/top', handle(async (req) => ({
        added: await store.toggleTop(id(req.params.bookId), TOP_SHELF, TOP_LIMIT)
    })));

    return router;
}

module.exports = { TOP_SHELF, TOP_LIMIT, cleanDate, cleanDetails, cleanSession, compareYears, goalProgress, summarise, withThisYear, createReadingRouter };
