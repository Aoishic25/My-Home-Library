// The year in review: one page of what you read, from the books finished that year
const express = require('express');
const { MONTHS, daysBucket, square } = require('./mosaic');
const { summarise, withThisYear } = require('./reading');

const dayNumber = (iso) => Math.floor(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000);

// Every year side by side, newest first, and the chosen year against the one before. A year still
// running is compared with the year before up to the same day, not with all of it.
function compare(books, year, today) {
    const dated = books.filter((b) => b.dateRead);
    const total = (list) => ({ books: list.length, pages: list.reduce((sum, b) => sum + (b.pages || 0), 0) });
    const of = (y) => dated.filter((b) => b.dateRead.startsWith(`${y}-`));
    // this year has its line even before you finish a book in it
    const current = dated.length ? [Number(today.slice(0, 4))] : [];
    const years = [...new Set([...current, ...dated.map((b) => Number(b.dateRead.slice(0, 4)))])].sort((a, b) => b - a)
        .map((y) => ({ year: y, ...total(of(y)) }));
    const running = String(year) === today.slice(0, 4);
    const before = of(year - 1);
    if (!before.length) return { years, against: null };
    const then = total(running ? before.filter((b) => b.dateRead.slice(5) <= today.slice(5)) : before);
    const now = total(of(year));
    return { years, against: { year: year - 1, soFar: running, books: now.books - then.books, pages: now.pages - then.pages, then } };
}

// `books` is every finished book; `squares` are the year's books with genre and start day;
// `sessions` the year's timed reading; `target` the year's goal
function buildYear({ books, squares, sessions, target, year, today = new Date().toLocaleDateString('en-CA') }) {
    const summary = summarise(books, year);
    const genres = new Map();
    for (const sq of squares) if (sq.genre) genres.set(sq.genre, (genres.get(sq.genre) || 0) + 1);
    const topGenres = [...genres].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([name, count]) => ({ name, count }));

    const busiest = summary.months.reduce((best, m, i) => (m.books > summary.months[best].books ? i : best), 0);
    const timed = squares.filter((sq) => sq.started && daysBucket(sq.started, sq.finished) !== null)
        .map((sq) => ({ title: sq.title, days: Math.max(1, dayNumber(sq.finished) - dayNumber(sq.started)) }))
        .sort((a, b) => a.days - b.days);
    const loved = summary.read.filter((b) => b.rating === 5);
    const minutes = sessions.reduce((sum, s) => sum + s.minutes, 0);

    return {
        comparison: compare(books, year, today),
        year, years: summary.years, count: summary.count, pages: summary.pages, rating: summary.rating,
        averagePages: summary.count ? Math.round(summary.pages / summary.count) : 0,
        longest: summary.longest && { title: summary.longest.title, pages: summary.longest.pages },
        shortest: summary.shortest && { title: summary.shortest.title, pages: summary.shortest.pages },
        authors: summary.authors,
        months: summary.months.map((m, i) => ({ name: MONTHS[i], books: m.books })),
        busiest: summary.count ? { name: MONTHS[busiest], books: summary.months[busiest].books } : null,
        genres: topGenres,
        fastest: timed[0] || null,
        slowest: timed.length > 1 ? timed[timed.length - 1] : null,
        hours: Math.round(minutes / 60 * 10) / 10,
        goal: target ? { target, read: summary.count, done: summary.count >= target } : null,
        loved: loved.slice(0, 6).map((b) => ({ title: b.title, author: b.author })),
        covers: summary.read.map((b) => ({ title: b.title, author: b.author, cover: b.cover || null, rating: b.rating || null }))
    };
}

function createYearRouter(store) {
    const router = express.Router();

    router.get('/year', (req, res) => res.render('year'));

    router.get('/year/data', async (req, res) => {
        try {
            const year = Math.min(9999, Math.max(1900, Math.floor(Number(req.query.year)) || new Date().getFullYear()));
            const [books, mosaic, sessions, goal] = await Promise.all([store.readBooks(), store.mosaicBooks(year), store.sessions(year), store.setting(`goal_${year}`)]);
            const review = buildYear({ books, squares: mosaic.map(square), sessions, target: Number(goal) || 0, year });
            res.json({ ...review, years: withThisYear(review.years) });
        } catch (err) {
            console.error('Error building the year in review:', err);
            res.status(500).json({ error: 'The year in review could not be built. See the app log.' });
        }
    });

    return router;
}

module.exports = { buildYear, compare, createYearRouter };
