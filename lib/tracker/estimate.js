// Goodreads gives no start dates, so for books with none a start is worked out from your own history:
// you most likely began a book when you finished the one before it, but not longer ago than a book
// of that length would take. These are estimates; a date you enter yourself always replaces them.
const PAGES_PER_DAY = 30; // a steady pace for a day of reading
const MOST_DAYS = 45;
const FEWEST_DAYS = 1;
const NO_PAGES_DAYS = 7;

const toDay = (iso) => Math.floor(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000);
const toIso = (day) => new Date(day * 86400000).toISOString().slice(0, 10);
const valid = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso || '');

// `books` are all the finished books ({ id, pages, dateRead }); `known` maps book id -> a start date that is real.
// Returns a Map of book id -> estimated start date, for books with no real one.
function estimateStarts(books, known = new Map()) {
    const dated = books.filter((b) => valid(b.dateRead)).sort((a, b) => toDay(a.dateRead) - toDay(b.dateRead) || a.id - b.id);
    const out = new Map();
    dated.forEach((book, i) => {
        if (known.get(book.id)) return;
        const finished = toDay(book.dateRead);
        const pages = Number(book.pages) > 0 ? Number(book.pages) : 0;
        const longest = Math.min(MOST_DAYS, Math.max(FEWEST_DAYS, pages ? Math.ceil(pages / PAGES_PER_DAY) : NO_PAGES_DAYS));
        const previous = i > 0 ? toDay(dated[i - 1].dateRead) : null;
        // after the previous book, but never further back than the book could have taken
        const start = previous === null ? finished - longest : Math.max(previous, finished - longest);
        out.set(book.id, toIso(Math.min(start, finished)));
    });
    return out;
}

module.exports = { estimateStarts, MOST_DAYS, PAGES_PER_DAY };
