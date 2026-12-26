// The Reading Mosaic: every book you finish in a year is one square, split into four triangles that
// are coloured by its genre, its length, the month you finished it and the days it took.
const express = require('express');
const { GENRES, shelfGenre } = require('./genres');
const { ShelfError } = require('./shelves');

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PAGES = ['< 100', '100-200', '200-300', '300-400', '400-500', '500-600', '600-700', '700-800', '800-900', '900-1,000', '1,000+'];
// the longest each range of days reaches; anything longer falls in the last one
const DAY_LIMITS = [3, 7, 14, 21, 30, 60];
const DAYS = ['1-3 days', '4-7 days', '8-14 days', '15-21 days', '22-30 days', '31-60 days', '61+ days'];

// one colour for each genre, in the same order
const GENRE_COLOURS = ['#c2557a', '#8c6d46', '#4a6274', '#f7b6c2', '#a9925a', '#6d4c7d', '#e8632c', '#c9a227', '#8a5fc4', '#2f9e8f',
    '#d94f70', '#b08a5a', '#7a4a2b', '#7b2d3b', '#d96f4a', '#5b5bd6', '#2b4a7f', '#8d99a6', '#d8c24a', '#4fa3a5',
    '#e8779a', '#5aa469', '#3fb5c9', '#9bc53d', '#2e7d32', '#2f2f2f', '#66b2ff', '#f0a24a',
    '#1f7a8c', '#ffb199', '#5c1a1b', '#5a5f3a', '#f4c2ff', '#1d6fd1', '#ffe066', '#3d315b', '#b388ff',
    '#d4a017', '#4b2e83', '#7fbfb0', '#a23e48', '#e9d8a6', '#c97b84', '#ff4f9a', '#b5c99a', '#c3b1e1', '#111111', '#6b705c',
    '#ff9933'];
const MONTH_COLOURS = ['#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4', '#42d4f4', '#f032e6', '#9a6324', '#808000', '#000075', '#a9a9a9'];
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
    if (days < 0) return null;
    const range = DAY_LIMITS.findIndex((limit) => Math.max(1, days) <= limit);
    return range < 0 ? DAY_LIMITS.length : range;
}

const genreBucket = (genre) => (GENRES.includes(genre) ? GENRES.indexOf(genre) : null);

// One book as a square: the four choices it falls in (null when not known)
function square(book) {
    // the genre you picked by hand, else your Goodreads shelf that names one, else Hardcover's reader-voted genre
    const genre = book.genre || shelfGenre(book.shelves ? String(book.shelves).split('\u001f') : []) || book.hardcover || null;
    return {
        id: book.id, title: book.title, author: book.author, cover: book.cover, pages: book.pages, finished: book.dateRead,
        genre: genre, genreSet: !!book.genre,
        // the two dates you set yourself; the Days triangle counts between them and stays empty until you do
        started: book.started || null, ended: book.finishedSet ? book.dateRead : null,
        cells: [genreBucket(genre), pageBucket(book.pages), monthBucket(book.dateRead), daysBucket(book.started, book.finishedSet ? book.dateRead : null)]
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

// The short summary under the picture: [heading, words] pairs, only for what is known
function highlights(squares) {
    const lines = [];
    const genres = new Map();
    for (const sq of squares) if (sq.genre) genres.set(sq.genre, (genres.get(sq.genre) || 0) + 1);
    const top = Math.max(0, ...genres.values());
    const books = (n) => `${n} book${n === 1 ? '' : 's'}`;
    if (top) lines.push(['Top genre', `${[...genres].filter(([, n]) => n === top).map(([g]) => g).join(' and ')}, ${books(top)}${genres.size > 1 && [...genres.values()].filter((n) => n === top).length > 1 ? ' each' : ''}`]);
    const pages = squares.reduce((sum, sq) => sum + (sq.pages || 0), 0);
    if (pages) lines.push(['Pages read', pages.toLocaleString('en-US')]);
    const timed = squares.filter((sq) => sq.started && sq.ended && sq.ended >= sq.started)
        .map((sq) => ({ title: sq.title, days: Math.max(1, dayNumber(sq.ended) - dayNumber(sq.started)) }));
    const read = (heading, days) => {
        const same = timed.filter((t) => t.days === days);
        lines.push([heading, `${same[0].title}${same.length > 1 ? ` and ${same.length - 1} more` : ''}, ${days} day${days === 1 ? '' : 's'}`]);
    };
    if (timed.length) {
        const all = timed.map((t) => t.days);
        read('Fastest read', Math.min(...all));
        if (Math.max(...all) !== Math.min(...all)) read('Longest read', Math.max(...all));
    }
    return lines;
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
            const [books, years] = await Promise.all([store.mosaicBooks(year), store.mosaicYears()]);
            const squares = books.map(square);
            res.json({ year, years: [...new Set([...years, new Date().getFullYear()])].sort((a, b) => b - a), legend: LEGEND, squares, counts: tally(squares), highlights: highlights(squares), genres: GENRES });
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

module.exports = { DAYS, LEGEND, MONTHS, PAGES, cleanExtras, createMosaicRouter, daysBucket, highlights, monthBucket, pageBucket, square, tally };
