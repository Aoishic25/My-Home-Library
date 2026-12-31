// The reading recap: the books finished in a month, a year or ever, for a picture to share
const express = require('express');
const { withThisYear } = require('./reading');
const { parseSeries } = require('./series');

const plain = (text) => String(text || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Puts the books of a series side by side, in their order, where the first of them stood.
// Each gets `series`: the series name, or null.
function together(books) {
    const groups = new Map();
    for (const book of books) {
        const found = parseSeries(book.title); // "& Thorn" and "and Thorn" are one series
        const id = found ? `${plain(found.series).replace(/&/g, 'and').replace(/[^a-z0-9]/g, '')}|${plain(book.author).split(' ').pop()}` : book;
        if (!groups.has(id)) groups.set(id, []);
        groups.get(id).push({ ...book, series: found ? found.series : null, number: found ? found.number : 0 });
    }
    return [...groups.values()].flatMap((list) => {
        // one spelling for the whole series, the accented one if there is one
        const name = list.map((b) => b.series).find((n) => n && n.normalize('NFD') !== n) || list[0].series;
        return list.sort((a, b) => a.number - b.number).map(({ number, ...book }) => ({ ...book, series: name }));
    });
}

// `books` is one year's finished books; returns {month number: books}, only months with any
function byMonth(books) {
    const months = {};
    for (const book of books) {
        const month = Number(String(book.dateRead || '').slice(5, 7));
        if (!month) continue;
        (months[month] = months[month] || []).push({
            title: book.title, author: book.author, cover: book.cover || null, pages: book.pages || null, rating: book.rating || null
        });
    }
    for (const month of Object.keys(months)) months[month] = together(months[month]);
    return months;
}

function createRecapRouter(store) {
    const router = express.Router();

    router.get('/recap', (req, res) => res.render('recap'));

    router.get('/recap/data', async (req, res) => {
        try {
            const years = (await store.mosaicYears()).sort((a, b) => b - a);
            const year = req.query.year === 'all' ? 'all' : Math.floor(Number(req.query.year)) || years[0] || new Date().getFullYear();
            const lists = await Promise.all((year === 'all' ? [...years].reverse() : [year]).map((y) => store.mosaicBooks(y)));
            const months = year === 'all' ? {} : byMonth(lists[0]);
            const all = together(lists.flat().map((b) => ({
                title: b.title, author: b.author, cover: b.cover || null, pages: b.pages || null, rating: b.rating || null
            })));
            res.json({ year, years: withThisYear(years), months, all });
        } catch (err) {
            console.error('Error building the reading recap:', err);
            res.status(500).json({ error: 'The recap could not be built. See the app log.' });
        }
    });

    return router;
}

module.exports = { byMonth, createRecapRouter, together };
