// What your own books say: the series you are part way through, what to read next, and which
// of your Goodreads shelves (history, fantasy and so on) you enjoy most
const { normalise } = require('./match');

// Shelves that say where a book is in your reading rather than what kind of book it is
const NOT_GENRES = ['read', 'currently-reading', 'to-read', 'tbr'];

// "The Two Towers (The Lord of the Rings, #2)" is number 2 of that series. An omnibus such as
// "(Earthsea, #1-3)" counts as each of them. Novellas numbered 2.5 are left out of the gaps.
function seriesOf(title) {
    const found = String(title || '').match(/\(([^()]*?),?\s*#(\d+(?:\.\d+)?)(?:\s*[-–]\s*(\d+))?[^()]*\)\s*$/);
    if (!found || !found[1].trim()) return null;
    const first = Number(found[2]);
    const last = Math.min(Number(found[3]) || first, first + 30);
    const numbers = [];
    for (let n = first; n <= last; n++) numbers.push(n);
    return { name: found[1].trim(), numbers };
}

// Every series you have a book of, with the numbers you are missing below the highest you have
function seriesList(books, wishes = []) {
    const all = new Map();
    for (const book of books) {
        const s = seriesOf(book.title);
        if (!s) continue;
        const key = normalise(s.name);
        if (!all.has(key)) all.set(key, { name: s.name, author: book.author, have: new Map() });
        for (const n of s.numbers) all.get(key).have.set(n, { title: book.title, status: book.status });
    }
    return [...all.entries()].map(([key, s]) => {
        const wished = wishes.map((w) => seriesOf(w.title)).filter((w) => w && normalise(w.name) === key).flatMap((w) => w.numbers);
        const whole = [...s.have.keys()].filter(Number.isInteger);
        const top = whole.length ? Math.max(...whole) : 0;
        const gaps = [];
        for (let n = 1; n < top; n++) if (!s.have.has(n)) gaps.push(n);
        return {
            name: s.name,
            author: s.author,
            have: [...s.have.entries()].sort((a, b) => a[0] - b[0]).map(([number, b]) => ({ number, title: b.title, read: b.status === 'read' })),
            gaps,
            next: top + 1,
            wished: [...new Set(wished)].filter((n) => !s.have.has(n))
        };
    }).sort((a, b) => b.have.length - a.have.length || a.name.localeCompare(b.name));
}

const average = (ratings) => (ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0);

// Ratings you have given, gathered under each author or shelf
function ratingsBy(books, keys) {
    const found = new Map();
    for (const book of books) {
        if (!book.rating) continue;
        for (const key of keys(book)) {
            if (!found.has(key)) found.set(key, []);
            found.get(key).push(book.rating);
        }
    }
    return found;
}

const genresOf = (book) => (book.shelves || []).filter((s) => !NOT_GENRES.includes(s));

// The unread books you list that look most like ones you loved, with the reason for each
function recommend(books, limit = 6) {
    const authors = ratingsBy(books, (b) => [b.author]);
    const shelves = ratingsBy(books, genresOf);
    const series = new Map(); // name -> how you rated the books of it you have read
    for (const book of books) {
        const s = seriesOf(book.title);
        if (!s || book.status !== 'read') continue;
        const key = normalise(s.name);
        const entry = series.get(key) || { top: 0, ratings: [] };
        entry.top = Math.max(entry.top, ...s.numbers);
        if (book.rating) entry.ratings.push(book.rating);
        series.set(key, entry);
    }

    return books.filter((b) => b.status !== 'read' && b.status !== 'currently-reading').map((book) => {
        let score = 0;
        const why = [];
        const s = seriesOf(book.title);
        const done = s && series.get(normalise(s.name));
        if (done && s.numbers[0] > done.top) {
            const next = s.numbers[0] <= done.top + 1;
            score += (next ? 6 : 1) + average(done.ratings);
            why.push(next ? `next in ${s.name}` : `later in ${s.name}`);
        } else if (s && s.numbers[0] > 1) {
            score -= 3; // the middle of a series you have not reached
        }
        const by = authors.get(book.author);
        if (by && average(by) >= 3.5) {
            score += average(by) + Math.min(2, by.length / 2);
            why.push(`you rate ${book.author} ${average(by).toFixed(1)} ★`);
        }
        const kinds = genresOf(book).map((g) => [g, shelves.get(g)]).filter(([, r]) => r && average(r) >= 3.5)
            .sort((a, b) => average(b[1]) - average(a[1]));
        if (kinds.length) {
            score += average(kinds[0][1]) / 2;
            why.push(`your ${kinds[0][0]} books average ${average(kinds[0][1]).toFixed(1)} ★`);
        }
        return { id: book.id, title: book.title, author: book.author, cover: book.cover, score, why: why.join(' · ') };
    }).filter((b) => b.score > 0 && b.why).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}

// Your Goodreads shelves as genres: how many books, how many read, and your average rating
function genres(books) {
    const all = new Map();
    for (const book of books) {
        for (const name of genresOf(book)) {
            const g = all.get(name) || { name, books: 0, read: 0, ratings: [] };
            g.books++;
            if (book.status === 'read') g.read++;
            if (book.rating) g.ratings.push(book.rating);
            all.set(name, g);
        }
    }
    return [...all.values()]
        .map((g) => ({ name: g.name, books: g.books, read: g.read, rating: g.ratings.length ? Math.round(average(g.ratings) * 10) / 10 : null }))
        .sort((a, b) => b.books - a.books || a.name.localeCompare(b.name));
}

module.exports = { genres, recommend, seriesList, seriesOf };
