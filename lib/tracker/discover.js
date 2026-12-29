// Finding new books: search Open Library by any words, see new authors in the genres you like, or
// more by the authors you rated highly. Only the search words, a genre or an author's name are sent. Books you have or wish for are marked or left out.
const express = require('express');
const { normalise } = require('./match');
const { cleanIsbn, sameBook } = require('./scan');
const { GENRES, shelfGenre } = require('./genres');

const FIELDS = 'key,title,author_name,cover_i,number_of_pages_median,first_publish_year,isbn,subject';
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
        if (!title || !author || seen.has(key) || /box(ed)? set|collection set|\(series\)|omnibus|\bsummary\b|study guide| \/ /i.test(title)) continue;
        seen.add(key);
        const codes = (doc.isbn || []).map(cleanIsbn).filter(Boolean);
        books.push({
            title, author,
            work: (/^\/works\/(OL\d+W)$/.exec(doc.key || '') || [])[1] || null,
            cover: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
            pages: doc.number_of_pages_median || null,
            year: doc.first_publish_year || null,
            isbn: codes.find((c) => /^978[01]/.test(c)) || codes[0] || '',
            subjects: doc.subject || []
        });
        if (books.length === limit) break;
    }
    return books;
}

// Words the catalogue puts on nearly everything, which say nothing about a book
const EMPTY = new Set(['fiction', 'nonfiction', 'non-fiction', 'general', 'literature', 'english literature', 'american literature', 'new york times bestseller',
    'new york times reviewed', 'open library staff picks', 'accessible book', 'protected daisy', 'in library', 'large type books', 'translations into english']);

// What a book is about, as single words and phrases
function themes(subjects) {
    const found = new Set();
    for (const subject of subjects || []) {
        if (/[:=]/.test(subject)) continue; // the catalogue's own labels, such as best seller lists
        for (const part of String(subject).toLowerCase().split(/\s*(?:\/|,|;|--)\s*/)) {
            const theme = part.replace(/\s+fiction$/, '').trim();
            if (theme && !EMPTY.has(theme) && !EMPTY.has(part.trim())) found.add(theme);
        }
    }
    return found;
}

// "story", "fact" or, when the catalogue does not say, null
function kindOf(subjects) {
    const text = (subjects || []).join(' | ').toLowerCase();
    if (/non-?fiction/.test(text)) return 'fact';
    if (/fiction|fantasy|\bnovels?\b/.test(text)) return 'story';
    return /history|biography|self-help|business|economics|psychology|philosophy|science/.test(text) ? 'fact' : null;
}

// Whether a book is close enough to one you liked: at least two things in common, and a novel is not
// answered with nonfiction, nor the other way about
function close(subjects, likedSubjects) {
    const [mine, theirs] = [kindOf(likedSubjects), kindOf(subjects)];
    if (mine && theirs && mine !== theirs) return false;
    const liked = themes(likedSubjects);
    return [...themes(subjects)].filter((t) => liked.has(t)).length >= 2;
}

// How much of what a book is about it shares with the liked one, so the nearest come first. A book
// tagged with everything under the sun doesn't win just by having more tags.
function likeness(subjects, likedSubjects) {
    const [theirs, liked] = [themes(subjects), themes(likedSubjects)];
    return [...theirs].filter((t) => liked.has(t)).length / Math.sqrt(theirs.size || 1);
}

// Whether a book belongs in a genre's row: no novels under History, no nonfiction under Fantasy
const FACT_GENRES = ['Biography', 'Business', 'History', 'Memoir', 'Nonfiction', 'Philosophy', 'Psychology', 'Science', 'Self Help', 'True Crime'];
const STORY_GENRES = ['Fantasy', 'Fiction', 'Historical Fiction', 'Horror', 'Literary Fiction', 'Magical Realism', 'Mystery', 'Romance', 'Romantasy', 'Science Fiction', 'Thriller'];
function suits(book, genre) {
    const kind = kindOf(book.subjects);
    if (FACT_GENRES.includes(genre)) return kind !== 'story';
    return !(STORY_GENRES.includes(genre) && kind === 'fact');
}

// A title without its subtitle or series
const shortTitle = (title) => normalise(String(title || '').split(/[:(]/)[0]);

// The catalogue answers a search with anything loosely related. Where a book is called exactly what
// was typed, only that title is kept (and, for two words or more, books by an author of that name,
// so that "Circe" doesn't bring up everyone called Circe); otherwise those with
// every typed word in the title and author's name together. A misspelling that matches neither keeps all.
function asked(books, q) {
    const words = (text) => String(text || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    const plainTitle = (text) => words(text).join(' ').replace(/^(the|a|an) /, '');
    const typed = words(q);
    const has = (text) => { const there = words(text).join(' '); return typed.every((w) => there.includes(w)); };
    const wanted = plainTitle(q);
    const same = (b) => plainTitle(b.title) === wanted || plainTitle(b.title.split(/[:(]/)[0]) === wanted;
    const exact = books.some(same);
    const kept = books.filter((b) => (exact ? same(b) : has(`${b.title} ${b.author}`)) || ((!exact || typed.length > 1) && has(b.author)));
    return kept.length ? kept : books;
}

// The catalogue's subjects stay on this side of the page
const slim = (books) => books.map(({ subjects, ...book }) => book);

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

// Subjects telling enough to base "because you liked" on, the most telling first
const TELLING = ['greek mythology', 'epic fantasy', 'fiction, fantasy, epic', 'dark fantasy', 'urban fantasy', 'retellings', 'crusades', 'middle ages',
    'military history', 'ancient history', 'mythology', 'dragons', 'witches', 'magic', 'science fiction', 'horror', 'thriller', 'detective and mystery stories',
    'romance', 'historical fiction', 'poetry', 'biography', 'history', 'fantasy'];

function tellingSubject(subjects) {
    const have = new Set((subjects || []).map((s) => String(s).toLowerCase()));
    const found = TELLING.find((s) => have.has(s)) || null;
    return found === 'fiction, fantasy, epic' ? 'epic fantasy' : found; // the library heading searches badly
}

// The catalogue writes descriptions with links and footnotes in them
function plain(description) {
    const text = String(description && typeof description === 'object' ? description.value || '' : description || '');
    return text.split(/\r?\n-{4,}/)[0]
        .replace(/^\s*\[[^\]]+\]:.*$/gm, '')
        .replace(/\[([^\]]+)\](\([^)]*\)|\[[^\]]*\])/g, '$1')
        .replace(/[*_]{2}/g, '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 2000);
}

// Open Library is asked the same thing again and again as you move about, so answers are kept for a
// day. Two askers of the same thing at once share one trip.
function catalogue(get) {
    const kept = new Map();
    const fetchJson = async (url) => {
        const res = await get(url, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'MyHomeLibrary' } });
        if (!res.ok) throw new Error(`Open Library answered ${res.status}`);
        return res.json();
    };
    return (url) => {
        const have = kept.get(url);
        if (have && Date.now() - have.at < 24 * 60 * 60 * 1000) return have.answer;
        if (kept.size > 200) kept.clear();
        const answer = fetchJson(url);
        kept.set(url, { at: Date.now(), answer });
        answer.catch(() => kept.delete(url)); // a failure is not remembered
        return answer;
    };
}

function createDiscoverRouter(store, get = fetch) {
    const router = express.Router();
    const ask = catalogue(get);
    const search = async (params, limit = 40, fields = FIELDS) =>
        (await ask(`https://openlibrary.org/search.json?${new URLSearchParams({ ...params, fields, limit: String(limit) })}`)).docs;
    const popular = async (subject, extra = '', many = 40) =>
        toBooks(await search({ q: `subject:"${subject}" ${extra}language:eng`, sort: 'readinglog' }, many), many).filter((b) => b.cover);
    const subjectFor = (genre) => SUBJECTS[genre] || genre.toLowerCase();
    const yours = async () => [await store.allBooks(), await store.wishlist()];
    // what you said you are not interested in is never suggested again
    const wanted = async (books) => {
        const no = await store.dismissed();
        return books.filter((b) => !no.some((d) => sameBook(b, d)));
    };
    const marked = (books, [mine, wishes]) => books.map((b) => ({
        ...b, have: mine.some((t) => sameBook(b, t)) ? 'In your books' : wishes.some((w) => sameBook(b, w)) ? 'On your wishlist' : ''
    }));
    // a book you have, with or without its subtitle
    const owned = (b, t) => sameBook(b, t) || (!!t.author && shortTitle(b.title) === shortTitle(t.title) && normalise(b.author).startsWith(normalise(t.author))); // the catalogue sometimes adds words after a name
    const unknown = (books, [mine, wishes]) => books.filter((b) => ![...mine, ...wishes].some((t) => owned(b, t)));
    const fail = (res, err) => {
        console.error('Error asking Open Library:', err.message);
        res.status(502).json({ error: 'Open Library could not be reached. Try again in a moment.' });
    };

    router.get('/discover', (req, res) => res.render('discover'));

    router.get('/discover/search', async (req, res) => {
        const q = String(req.query.q || '').trim().slice(0, 100);
        if (q.length < 2) return res.json({ books: [] });
        try {
            res.json({ books: slim(marked(asked(toBooks(await search({ q }), 40), q).slice(0, 20), await yours())) });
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
                return { genre, books: (await wanted(await popular(subjectFor(genre)))).filter((b) => suits(b, genre)) };
            }));
            // an author shown under one genre is not shown again under the next
            const known = [...mine, ...wishes];
            const groups = found.map(({ genre, books }) => {
                const picked = newAuthors(books, known);
                known.push(...picked);
                return { genre, books: slim(picked) };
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
                const docs = await search({ q: `author:"${author.replace(/"/g, ' ')}" language:eng`, sort: 'readinglog' });
                const books = toBooks(docs, 40).filter((b) => b.cover && ![...mine, ...wishes].some((t) => sameBook(b, t)));
                return { author, books: slim((await wanted(books)).slice(0, 6)) };
            }));
            res.json({ authors: groups.filter((g) => g.books.length), next: liked.length > AT_A_TIME ? from + AT_A_TIME : null });
        } catch (err) {
            fail(res, err);
        }
    });

    // "Because you liked X": books sharing what that one is most about. The page asks for its three
    // rows ("at" 0, 1 and 2) at once, so each shows as soon as it is ready.
    router.get('/discover/because', async (req, res) => {
        try {
            const [shelves, liked] = [await yours(), await store.likedGenreRows()];
            const from = liked.length ? (Math.max(0, Math.floor(Number(req.query.from)) || 0)) % liked.length : 0;
            const at = Math.min(2, Math.max(0, Math.floor(Number(req.query.at)) || 0));
            const book = liked[from + at];
            let row = null;
            if (book) {
                const title = book.title.replace(/\s*\([^)]*\)\s*$/, '');
                const [hit] = await search({ q: `${title} ${book.author}` }, 1, 'subject');
                const liked = hit && hit.subject;
                const subject = tellingSubject(hit && hit.subject);
                // more than are shown, so the page can leave out what another row already has
                if (subject) {
                    const near = (await popular(subject, '', 100)).filter((b) => close(b.subjects, liked) && !NOT_SUGGESTED.test(b.title))
                        .sort((a, b) => likeness(b.subjects, liked) - likeness(a.subjects, liked));
                    row = { title, books: slim((await wanted(unknown(near, shelves))).slice(0, 18)) };
                }
            }
            res.json({ row, next: liked.length > 3 ? from + 3 : null });
        } catch (err) {
            fail(res, err);
        }
    });

    router.get('/discover/new', async (req, res) => {
        try {
            const [shelves, rows] = [await yours(), await store.likedGenreRows()];
            const liked = likedGenres(rows);
            const genres = liked.length ? liked : ['Fiction'];
            const from = (Math.max(0, Math.floor(Number(req.query.from)) || 0)) % genres.length;
            const year = new Date().getFullYear();
            const groups = [];
            for (const genre of genres.slice(from, from + 2)) {
                const books = await popular(subjectFor(genre), `first_publish_year:[${year - 1} TO ${year}] `);
                const fit = (await wanted(unknown(books, shelves))).filter((b) => suits(b, genre));
                groups.push({ genre, books: slim(fit.slice(0, 12)) });
            }
            res.json({ recent: groups.filter((g) => g.books.length), next: genres.length > 2 ? from + 2 : null });
        } catch (err) {
            fail(res, err);
        }
    });

    router.get('/discover/genre', async (req, res) => {
        const genre = String(req.query.name || '');
        if (!GENRES.includes(genre)) return res.status(400).json({ error: 'No such genre.' });
        try {
            const found = (await wanted(await popular(subjectFor(genre)))).filter((b) => suits(b, genre) && !NOT_SUGGESTED.test(b.title));
            res.json({ books: slim(marked(found.slice(0, 24), await yours())) });
        } catch (err) {
            fail(res, err);
        }
    });

    // A book's own page: what it is about, and what readers of its kind also pick up
    router.get('/discover/book', async (req, res) => {
        const work = String(req.query.work || '');
        if (!/^OL\d+W$/.test(work)) return res.status(400).json({ error: 'No such book.' });
        try {
            const info = await ask(`https://openlibrary.org/works/${work}.json`);
            const subject = tellingSubject(info.subjects);
            const near = subject ? (await popular(subject, '', 100)).filter((b) => b.work !== work && close(b.subjects, info.subjects) && !NOT_SUGGESTED.test(b.title))
                .sort((a, b) => likeness(b.subjects, info.subjects) - likeness(a.subjects, info.subjects)) : [];
            res.json({ description: plain(info.description), also: slim(marked((await wanted(near)).slice(0, 6), await yours())) });
        } catch (err) {
            fail(res, err);
        }
    });

    // "Not interested", and taking it back
    router.post('/discover/dismiss', async (req, res) => {
        const title = String((req.body || {}).title || '').trim().slice(0, 500);
        const author = String((req.body || {}).author || '').trim().slice(0, 255);
        if (!title || !author) return res.status(400).json({ error: 'No such book.' });
        try {
            res.json({ id: await store.dismiss(title, author) });
        } catch (err) {
            console.error('Error hiding a suggestion:', err.message);
            res.status(500).json({ error: 'That didn’t work.' });
        }
    });

    router.delete('/discover/dismiss/:id', async (req, res) => {
        try {
            await store.restore(Number(req.params.id) || 0);
            res.json({ ok: true });
        } catch (err) {
            console.error('Error bringing back a suggestion:', err.message);
            res.status(500).json({ error: 'That didn’t work.' });
        }
    });

    return router;
}

module.exports = { asked, close, createDiscoverRouter, likedAuthors, likedGenres, newAuthors, plain, suits, tellingSubject, toBooks };
