// The Reading Mosaic: every book you finish in a year is one square, split into four triangles that
// are coloured by its genre, its length, the month you finished it and the days it took.
const express = require('express');
const { GENRES, shelfGenre } = require('./genres');
const { estimateStarts } = require('./estimate');
const { ShelfError } = require('./shelves');

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PAGES = ['< 100', '100-200', '200-300', '300-400', '400-500', '500-600', '600-700', '700-800', '800-900', '900-1,000', '1,000+'];
const DAYS = [...Array.from({ length: 13 }, (_, i) => `${i + 1} day${i ? 's' : ''}`), '14+ days'];

const GENRE_COLOURS = ['#e8779a', '#3f5f8a', '#7b2d3b', '#8a5fc4', '#5aa469', '#f0a24a', '#b08a5a', '#3fb5c9', '#d96f4a', '#2f2f2f', '#d8c24a', '#2f9e8f', '#9aa3ab'];
const MONTH_COLOURS = ['#9ec9e8', '#7fb3d9', '#a8d98f', '#79c36b', '#4fae5a', '#f2d44f', '#f2b134', '#f08a3c', '#d9703a', '#b5553a', '#8a6a9c', '#5c7fb5'];
const ramp = (from, to, n) => Array.from({ length: n }, (_, i) => {
    const mix = (a, b) => Math.round(a + (b - a) * (i / (n - 1))).toString(16).padStart(2, '0');
    return `#${mix(from[0], to[0])}${mix(from[1], to[1])}${mix(from[2], to[2])}`;
});

// What each triangle means, in the order top, right, bottom, left, with a colour for every choice
const LEGEND = [
    { key: 'genre', title: 'Genre', labels: GENRES, colours: GENRE_COLOURS },
    { key: 'pages', title: 'Pages', labels: PAGES, colours: ramp([198, 232, 226], [18, 92, 104], PAGES.length) },
    { key: 'month', title: 'Month', labels: MONTHS, colours: MONTH_COLOURS },
    { key: 'days', title: 'Days', labels: DAYS, colours: ramp([255, 226, 190], [166, 62, 28], DAYS.length) }
];

const pageBucket = (pages) => (pages > 0 ? Math.min(10, Math.floor(pages / 100)) : null);
const monthBucket = (date) => (/^\d{4}-\d{2}-/.test(date || '') ? Number(date.slice(5, 7)) - 1 : null);

const dayNumber = (iso) => Math.floor(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000);
// Days from starting to finishing; a book finished the day it was started took 1
function daysBucket(started, finished) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(started || '') || !/^\d{4}-\d{2}-\d{2}$/.test(finished || '')) return null;
    const days = dayNumber(finished) - dayNumber(started);
    return days < 0 ? null : Math.min(13, Math.max(1, days) - 1);
}

const genreBucket = (genre) => (GENRES.includes(genre) ? GENRES.indexOf(genre) : null);

// One book as a square: the four choices it falls in (null when not known)
function square(book) {
    // the genre you picked by hand, else your Goodreads shelf that names one, else Hardcover's reader-voted genre
    const genre = book.genre || shelfGenre(book.shelves ? String(book.shelves).split('\u001f') : []) || book.hardcover || null;
    return {
        id: book.id, title: book.title, author: book.author, cover: book.cover, pages: book.pages, finished: book.dateRead,
        finishedSet: !!book.finishedSet, genre: genre, started: book.started || book.estimated || null, startedEstimated: !book.started && !!book.estimated, genreSet: !!book.genre,
        cells: [genreBucket(genre), pageBucket(book.pages), monthBucket(book.dateRead), daysBucket(book.started || book.estimated, book.dateRead)]
    };
}

// How many squares fall in each choice, for the key under the picture
function tally(squares) {
    return LEGEND.map((part, i) => {
        const counts = part.labels.map(() => 0);
        for (const sq of squares) if (sq.cells[i] !== null) counts[sq.cells[i]]++;
        return counts;
    });
}

function cleanExtras(body = {}) {
    const genre = typeof body.genre === 'string' ? body.genre : '';
    if (genre && !GENRES.includes(genre)) throw new ShelfError('That is not one of the genres.');
    const started = typeof body.started === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.started) ? body.started : null;
    if (body.started && !started) throw new ShelfError('Use a real date for when you started.');
    const finished = typeof body.finished === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.finished) ? body.finished : null;
    if (body.finished && !finished) throw new ShelfError('Use a real date for when you finished.');
    if (started && finished && started > finished) throw new ShelfError('A book cannot be started after it was finished.');
    return { genre: genre || null, started, finished };
}

function createMosaicRouter(store) {
    const router = express.Router();

    router.get('/mosaic', (req, res) => res.render('mosaic'));

    router.get('/mosaic/data', async (req, res) => {
        try {
            const year = Math.min(9999, Math.max(1900, Math.floor(Number(req.query.year)) || new Date().getFullYear()));
            const [books, years, everyBook] = await Promise.all([store.mosaicBooks(year), store.mosaicYears(), store.readBooks()]);
            // start dates you gave are kept; for the rest one is worked out from when you finished the book before
            const known = new Map(books.filter((b) => b.started).map((b) => [b.id, b.started]));
            const estimates = estimateStarts(everyBook, known);
            const squares = books.map((b) => square({ ...b, estimated: estimates.get(b.id) }));
            res.json({ year, years: [...new Set([...years, new Date().getFullYear()])].sort((a, b) => b - a), legend: LEGEND, squares, counts: tally(squares), genres: GENRES });
        } catch (err) {
            console.error('Error building the mosaic:', err);
            res.status(500).json({ error: 'The mosaic could not be built. See the app log.' });
        }
    });

    router.put('/mosaic/books/:id', express.json(), async (req, res) => {
        try {
            if (!/^[1-9]\d{0,9}$/.test(req.params.id)) throw new ShelfError('That book was not found.');
            await store.saveExtras(Number(req.params.id), cleanExtras(req.body));
            res.json({ ok: true });
        } catch (err) {
            const known = err instanceof ShelfError;
            if (!known) console.error('Error saving a mosaic detail:', err);
            res.status(known ? 400 : 500).json({ error: known ? err.message : 'That did not save. See the app log.' });
        }
    });

    return router;
}

module.exports = { DAYS, LEGEND, MONTHS, PAGES, cleanExtras, createMosaicRouter, daysBucket, monthBucket, pageBucket, square, tally };
