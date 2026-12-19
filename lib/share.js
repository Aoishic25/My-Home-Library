// Adding something from a shared link or a typed title: a book to the wishlist, or an anime, manga,
// show or movie to its list. Also what "Share" in another app on the phone lands on.
const express = require('express');
const { ShelfError } = require('./tracker/shelves');
const { cleanLink, sameBook } = require('./tracker/scan');

const KINDS = ['book', 'anime', 'manga', 'show', 'movie'];

const TABLES = {
    anime: { table: 'Collection.Anime', name: 'Name' },
    manga: { table: 'Collection.Manga', name: 'Name' },
    show: { table: 'Collection.Shows', name: 'Title' },
    movie: { table: 'Collection.Movies', name: 'Title' }
};

const words = (slug) => decodeURIComponent(slug).replace(/[-_]+/g, ' ').replace(/\b\p{L}/gu, (c) => c.toUpperCase()).trim();

// What a shared link or text most likely is. `shared` is the title, text and url another app sent.
function parseShared({ title = '', text = '', url = '' } = {}) {
    const found = (String(text).match(/https?:\/\/\S+/) || [])[0];
    const link = cleanLink(url || found || '');
    let host = '', path = '';
    try { const u = new URL(link); host = u.hostname.replace(/^www\./, ''); path = u.pathname; } catch { /* no link */ }

    let kind = '';
    if (/anilist\.co|myanimelist\.net/.test(host)) kind = /\/manga\b/.test(path) ? 'manga' : /\/anime\b/.test(path) ? 'anime' : '';
    else if (/goodreads\.com|amazon\.|books\.google|openlibrary\.org/.test(host)) kind = 'book';
    else if (/imdb\.com|themoviedb\.org|letterboxd\.com/.test(host)) kind = 'movie';

    // the words: the title if the app gave a real one, else the text without its link
    const clean = (value) => String(value || '').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').replace(/\s*[|·–—-]\s*(AniList|MyAnimeList|Goodreads|IMDb|Amazon[^|]*)$/i, '').trim();
    let said = clean(text) || clean(title);
    said = said.replace(/^(check out|i['’]m reading|reading|have a look at|take a look at)[:,]?\s*/i, '').replace(/^["“'‘](.*)["”'’]$/, '$1').trim();
    if (!said && kind && /\/(anime|manga)\/\d+\/([^/]+)/.test(path)) said = words(path.match(/\/(?:anime|manga)\/\d+\/([^/]+)/)[1]);

    let author = '';
    const by = said.match(/^(.+?)\s+by\s+(.+)$/i);
    if (by && kind !== 'anime' && kind !== 'manga') { said = by[1].trim(); author = by[2].trim(); if (!kind) kind = 'book'; }
    return { title: said.slice(0, 250), author: author.slice(0, 255), link, kind };
}

// What the form sends, trimmed to what the lists hold
function cleanAdd(body = {}) {
    const text = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);
    if (!KINDS.includes(body.kind)) throw new ShelfError('Choose where to add it.');
    const title = text(body.title, 250);
    if (!title) throw new ShelfError('It needs a title.');
    const author = text(body.author, body.kind === 'manga' ? 80 : 255);
    if (body.kind === 'book' && !author) throw new ShelfError('A book needs an author.');
    const count = Math.min(999, Math.max(1, Math.floor(Number(body.count)) || 1));
    return { kind: body.kind, title, author, link: cleanLink(body.link), count };
}

function createShareRouter({ db, store }) {
    const router = express.Router();

    router.get('/share', (req, res) => res.render('share', { shared: parseShared(req.query) }));

    router.post('/share/add', express.json(), async (req, res) => {
        try {
            const add = cleanAdd(req.body);
            if (add.kind === 'book') {
                const probe = { title: add.title, author: add.author };
                const have = (await store.allBooks()).find((b) => sameBook(probe, b));
                if (have) throw new ShelfError(`You already have “${have.title}” in your book tracker.`);
                const listed = (await store.wishlist()).find((w) => sameBook(probe, w));
                if (listed) throw new ShelfError(`“${listed.title}” is already on your wishlist.`);
                await store.addWish({ isbn: null, title: add.title, author: add.author, pages: null, coverUrl: null, price: '', link: add.link });
                return res.json({ ok: true, where: 'your wishlist' });
            }
            const { table, name } = TABLES[add.kind];
            const [same] = await db.query(`SELECT 1 FROM ${table} WHERE LOWER(${name}) = LOWER(?) LIMIT 1`, [add.title]);
            if (same.length) throw new ShelfError(`“${add.title}” is already on that list.`);
            if (add.kind === 'anime') await db.query('INSERT INTO Collection.Anime (Name, Japanese, seasons, Type) VALUES (?, ?, ?, ?)', [add.title, '', add.count, 'Series']);
            if (add.kind === 'manga') await db.query('INSERT INTO Collection.Manga (Name, Japanese, Hepburn, Writer, Volumes) VALUES (?, ?, ?, ?, ?)', [add.title, '', '', add.author, add.count]);
            if (add.kind === 'show') await db.query('INSERT INTO Collection.Shows (Title, Seasons, Year_running) VALUES (?, ?, ?)', [add.title, add.count, '']);
            if (add.kind === 'movie') await db.query('INSERT INTO Collection.Movies (Title, Num_of_Movies) VALUES (?, ?)', [add.title, add.count]);
            res.json({ ok: true, where: { anime: 'the anime list', manga: 'the manga list', show: 'the watchlist', movie: 'the watchlist' }[add.kind] });
        } catch (err) {
            const known = err instanceof ShelfError;
            if (!known) console.error('Error adding a shared item:', err);
            res.status(known ? 400 : 500).json({ error: known ? err.message : 'That did not save. See the app log.' });
        }
    });

    return router;
}

module.exports = { cleanAdd, createShareRouter, parseShared };
