// Which book comes next in a series you have started. The series and number are read from the title,
// as Goodreads writes it: "Stone of Farewell (Memory, Sorrow & Thorn, #2)". The next book is one
// of yours if you have it, otherwise Hardcover is asked (only the series name and author are sent).
const express = require('express');

const URL = 'https://api.hardcover.app/v1/graphql';
const QUERY = `query ($names: [String!], $next: float8!) { series(where: {name: {_in: $names}}, limit: 10) {
    author { name } book_series(where: {position: {_eq: $next}}, order_by: {book: {users_count: desc}}, limit: 3) { book { title } } } }`;
const FRESH_FOR = 24 * 60 * 60 * 1000;
const ENDS = { harrypotter: 7 }; // Hardcover numbers a play as #8, under many translated titles
const FOREIGN = /(?!\p{Script=Latin})\p{L}/u; // a translation in another alphabet

const plain = (text) => String(text || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const key = (name) => plain(name).replace(/&/g, 'and').replace(/^the\s+/, '').replace(/\s+(trilogy|series)$/, '').replace(/[^a-z0-9]/g, '');
const surname = (author) => plain(author).trim().split(/\s+/).pop();

// {title, series, number}, or null for a book that is not numbered in a series
function parseSeries(title) {
    const found = /^(.*?)\s*\(([^()]+?),?\s*#(\d+)\)\s*$/.exec(String(title || ''));
    return found ? { title: found[1], series: found[2].trim(), number: Number(found[3]) } : null;
}

// The ways a series name may be written elsewhere
function spellings(names) {
    const all = new Set();
    for (const name of names) {
        for (const v of [name, name.replace(/ & /g, ', and '), name.replace(/,? & /g, ' and ')]) {
            all.add(v);
            all.add(/^the /i.test(v) ? v.slice(4) : `The ${v}`);
        }
    }
    return [...all];
}

// The next book's title; null when the series has no more; undefined when Hardcover could not be asked
async function askHardcover({ names, number, author, title }, token, get = fetch) {
    if (names.some((n) => number >= ENDS[key(n)])) return null;
    if (!token) return undefined;
    try {
        const res = await get(URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: /^bearer /i.test(token) ? token : `Bearer ${token}`, 'User-Agent': 'MyHomeLibrary' },
            body: JSON.stringify({ query: QUERY, variables: { names: spellings(names), next: number + 1 } }),
            signal: AbortSignal.timeout(10000)
        });
        const body = res.ok ? await res.json() : null;
        if (!body || body.errors) return undefined;
        const mine = body.data.series.filter((s) => s.author && surname(s.author.name) === surname(author));
        if (!mine.length) return undefined; // not a series it knows, so nothing can be said
        // a second half of the book just read is not a new book
        const found = mine.flatMap((s) => s.book_series.map((b) => b.book.title))
            .find((t) => !FOREIGN.test(t) && !/\bpart\b/i.test(t) && !plain(t).startsWith(plain(title)));
        return found ? found.replace(new RegExp(` by ${author.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), '') : null;
    } catch {
        return undefined;
    }
}

// One entry for each series you have finished a book of and are not part way through,
// the most recently finished first: {series, afterId, after, next, mine} or {..., next: null}
async function nextInSeries(books, lookUp) {
    const groups = new Map();
    for (const book of books) {
        const s = parseSeries(book.title);
        if (!s) continue;
        const id = `${key(s.series)}|${surname(book.author)}`;
        if (!groups.has(id)) groups.set(id, []);
        groups.get(id).push({ ...book, ...s });
    }
    const out = [];
    for (const list of groups.values()) {
        const read = list.filter((b) => b.status === 'read').sort((a, b) => b.number - a.number);
        if (!read.length || list.some((b) => b.status === 'currently-reading')) continue;
        const last = read[0];
        const owned = list.filter((b) => b.number > last.number && b.status !== 'read').sort((a, b) => a.number - b.number)[0];
        const next = owned ? owned.title : await lookUp({ names: [...new Set(list.map((b) => b.series))], number: last.number, author: last.author, title: last.title });
        if (next === undefined) continue;
        out.push({
            series: last.series, afterId: last.id, after: last.title, author: last.author, next, number: owned ? owned.number : last.number + 1,
            mine: !!owned, finished: read.reduce((latest, b) => (b.dateRead > latest ? b.dateRead : latest), '')
        });
    }
    return out.sort((a, b) => b.finished.localeCompare(a.finished));
}

function createSeriesRouter(store, lookUp = (q) => askHardcover(q, process.env.HARDCOVER_TOKEN)) {
    const router = express.Router();
    const kept = new Map(); // answers for a day, so the home page does not ask each time
    const cached = async (q) => {
        const k = `${q.names.join()}|${q.number}|${q.author}`;
        const old = kept.get(k);
        if (old && Date.now() - old.at < FRESH_FOR) return old.next;
        const next = await lookUp(q);
        if (next !== undefined) kept.set(k, { next, at: Date.now() });
        return next;
    };

    router.get('/series/next', async (req, res) => {
        try {
            res.json(await nextInSeries(await store.seriesBooks(), cached));
        } catch (err) {
            console.error('Error working out the next in series:', err);
            res.status(500).json({ error: 'Could not work out the next book. See the app log.' });
        }
    });

    return router;
}

module.exports = { askHardcover, createSeriesRouter, nextInSeries, parseSeries, spellings };
