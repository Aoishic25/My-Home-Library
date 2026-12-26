// The monthly recap: the books finished in each month, for a picture to share
const express = require('express');
const { square } = require('./mosaic');
const { GENRES } = require('./genres');

// `books` is one year's finished books; returns {month number: books}, only months with any
function byMonth(books) {
    const months = {};
    for (const book of books) {
        const month = Number(String(book.dateRead || '').slice(5, 7));
        if (!month) continue;
        const { genre } = square(book);
        (months[month] = months[month] || []).push({
            title: book.title, author: book.author, cover: book.cover || null, pages: book.pages || null,
            rating: book.rating || null, genre: GENRES.includes(genre) ? genre : null
        });
    }
    return months;
}

function createRecapRouter(store) {
    const router = express.Router();

    router.get('/recap', (req, res) => res.render('recap'));

    router.get('/recap/data', async (req, res) => {
        try {
            const years = (await store.mosaicYears()).sort((a, b) => b - a);
            const year = Math.floor(Number(req.query.year)) || years[0] || new Date().getFullYear();
            res.json({ year, years, months: byMonth(await store.mosaicBooks(year)) });
        } catch (err) {
            console.error('Error building the monthly recap:', err);
            res.status(500).json({ error: 'The recap could not be built. See the app log.' });
        }
    });

    return router;
}

module.exports = { byMonth, createRecapRouter };
