// Finding new books: search Open Library by any words, see new authors in the genres you like, or
// more by the authors you rated highly. Only the search words, a genre or an author's name are sent. Books you have or wish for are marked or left out.
const express = require('express');
const { normalise } = require('./match');
const { cleanIsbn, sameBook } = require('./scan');
const { shelfGenre } = require('./genres');

const FIELDS = 'title,author_name,cover_i,number_of_pages_median,first_publish_year,isbn';
const AT_A_TIME = 3; // authors shown at once
const GENRES_AT_A_TIME = 2;
const TOO_WIDE = ['Fiction', 'Nonfiction']; // they would suggest almost anything
// Where the catalogue's plain genre word brings up odd books, a narrower subject to ask for
const SUBJECTS = { Fantasy: 'fantasy fiction', History: 'world history', Classics: 'classic literature' };
const NOT_SUGGESTED = /mein kampf/i;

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

// The genres of the books you gave 4 or 5 stars, the best liked first
function likedGenres(rows) {
    const score = new Map();
    for (const r of rows) {
        const genre = r.genre || shelfGenre(r.shelves ? String(r.shelves).split('\u001f') : []) || r.hardcover;
        if (!genre || TOO_WIDE.includes(genre) || !(r.my_rating >= 4)) continue;
        score.set(genre, (score.get(genre) || 0) + r.my_rating - 3);
    }
    return [...score].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name);
}

// One book each from authors who are in neither your books nor your wishlist
function newAuthors(books, mine, limit = 12) {
    const known = new Set(mine.map((b) => normalise(b.author || '')));
    const picked = [];
    for (const book of books.filter((b) => !NOT_SUGGESTED.test(b.title))) {
        const author = normalise(book.author);
        if (!book.cover || known.has(author)) continue;
        known.add(author);
        picked.push(book);
        if (picked.length === limit) break;
    }
    return picked;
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

    router.get('/discover/genres', async (req, res) => {
        try {
            const [mine, wishes, rows] = [await store.allBooks(), await store.wishlist(), await store.likedGenreRows()];
            const liked = likedGenres(rows);
            const from = liked.length ? (Math.max(0, Math.floor(Number(req.query.from)) || 0)) % liked.length : 0;
            const found = await Promise.all(liked.slice(from, from + GENRES_AT_A_TIME).map(async (genre) => {
                const docs = await search({ q: `subject:"${SUBJECTS[genre] || genre.toLowerCase()}" language:eng`, sort: 'readinglog' }, get);
                return { genre, books: toBooks(docs, 40) };
            }));
            // an author shown under one genre is not shown again under the next
            const known = [...mine, ...wishes];
            const groups = found.map(({ genre, books }) => {
                const picked = newAuthors(books, known);
                known.push(...picked);
                return { genre, books: picked };
            });
            res.json({ genres: groups.filter((g) => g.books.length), next: liked.length > GENRES_AT_A_TIME ? from + GENRES_AT_A_TIME : null });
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

module.exports = { createDiscoverRouter, likedAuthors, likedGenres, newAuthors, toBooks };
