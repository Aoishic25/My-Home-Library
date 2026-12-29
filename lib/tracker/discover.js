// Finding new books: search Open Library by any words, or see more by the authors you rated highly.
// Only the search words, or an author's name, are sent. Books you have or wish for are marked or left out.
const express = require('express');
const { normalise } = require('./match');
const { cleanIsbn, sameBook } = require('./scan');

const FIELDS = 'title,author_name,cover_i,number_of_pages_median,first_publish_year,isbn';
const AT_A_TIME = 3; // authors shown at once

// What the catalogue answered, as books that can be added: one of each title, sets and guides left out
function toBooks(docs, limit = 20) {
    const seen = new Set();
    const books = [];
    for (const doc of docs || []) {
        const title = String(doc.title || '').trim();
        const author = String((doc.author_name || [])[0] || '').trim();
        const key = `${normalise(title)}|${normalise(author)}`;
        if (!title || !author || seen.has(key) || /box(ed)? set|collection set|omnibus|\bsummary\b|study guide| \/ /i.test(title)) continue;
        seen.add(key);
        const codes = (doc.isbn || []).map(cleanIsbn).filter(Boolean);
        books.push({
            title, author,
            cover: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
            pages: doc.number_of_pages_median || null,
            year: doc.first_publish_year || null,
            isbn: codes.find((c) => /^978[01]/.test(c)) || codes[0] || ''
        });
        if (books.length === limit) break;
    }
    return books;
}

// The authors of books you gave 4 or 5 stars, the best liked first
function likedAuthors(books) {
    const score = new Map();
    for (const b of books) {
        if (!(b.my_rating >= 4) || !b.author) continue;
        score.set(b.author, (score.get(b.author) || 0) + b.my_rating - 3);
    }
    return [...score].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name);
}

async function search(params, get = fetch) {
    const query = new URLSearchParams({ ...params, fields: FIELDS, limit: '40' });
    const res = await get(`https://openlibrary.org/search.json?${query}`, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'MyHomeLibrary' } });
    if (!res.ok) throw new Error(`Open Library answered ${res.status}`);
    return (await res.json()).docs;
}

function createDiscoverRouter(store, get = fetch) {
    const router = express.Router();
    const fail = (res, err) => {
        console.error('Error asking Open Library:', err.message);
        res.status(502).json({ error: 'Open Library could not be reached. Try again in a moment.' });
    };

    router.get('/discover', (req, res) => res.render('discover'));

    router.get('/discover/search', async (req, res) => {
        const q = String(req.query.q || '').trim().slice(0, 100);
        if (q.length < 2) return res.json({ books: [] });
        try {
            const [docs, mine, wishes] = [await search({ q }, get), await store.allBooks(), await store.wishlist()];
            res.json({ books: toBooks(docs).map((b) => ({
                ...b,
                have: mine.some((t) => sameBook(b, t)) ? 'In your books' : wishes.some((w) => sameBook(b, w)) ? 'On your wishlist' : ''
            })) });
        } catch (err) {
            fail(res, err);
        }
    });

    router.get('/discover/authors', async (req, res) => {
        try {
            const [mine, wishes] = [await store.allBooks(), await store.wishlist()];
            const liked = likedAuthors(mine);
            const from = liked.length ? (Math.max(0, Math.floor(Number(req.query.from)) || 0)) % liked.length : 0;
            const picked = liked.slice(from, from + AT_A_TIME);
            const groups = await Promise.all(picked.map(async (author) => {
                const docs = await search({ q: `author:"${author.replace(/"/g, ' ')}" language:eng`, sort: 'readinglog' }, get);
                const books = toBooks(docs, 40).filter((b) => b.cover && ![...mine, ...wishes].some((t) => sameBook(b, t)));
                return { author, books: books.slice(0, 6) };
            }));
            res.json({ authors: groups.filter((g) => g.books.length), next: liked.length > AT_A_TIME ? from + AT_A_TIME : null });
        } catch (err) {
            fail(res, err);
        }
    });

    return router;
}

module.exports = { createDiscoverRouter, likedAuthors, toBooks };
