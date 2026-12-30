// A book added to one of your shelf lists goes into the Book Tracker too, so it is added only once
const { cleanFinished, sameBook } = require('./tracker/scan');
const { complete } = require('./tracker/pages');

// The list of series holds series, not single books
const NOT_BOOKS = ['series'];
const STATUSES = ['to-read', 'currently-reading', 'read'];

// The book a new row on a shelf list stands for, or null if the row is not a single book
function shelfBook(table, data, status, finished) {
    if (table.db.toLowerCase() !== 'shelf' || NOT_BOOKS.includes(table.name.toLowerCase())) return null;
    const find = (test) => {
        const key = Object.keys(data).find(test);
        return key ? String(data[key] || '').trim() : '';
    };
    const title = find((k) => ['title', 'bname'].includes(k.toLowerCase()));
    const author = find((k) => k.toLowerCase().endsWith('_writer'));
    if (!title || !author) return null;
    // a date that makes no sense is left out; the book is still added
    let day = null;
    try { if (status === 'read') day = cleanFinished(finished); } catch { /* left out */ }
    return {
        title, author, isbn: null, pages: null, coverUrl: null,
        status: STATUSES.includes(status) ? status : 'to-read',
        finished: day,
        undated: true, // without your date, none is made up
        libraryTable: table.name
    };
}

// Adds it unless the Book Tracker has it already; says which happened
async function addToTracker(store, book, fill = complete) {
    // looked up only for a book that is really new, so nothing is sent for one you have
    if ((await store.allBooks()).some((b) => sameBook(book, b))) return 'It was already in Book Tracker.';
    const full = await fill(book);
    await store.addScanned(full);
    const missing = [!full.coverUrl && 'cover', !full.pages && 'page count'].filter(Boolean);
    return missing.length ? `Also added to Book Tracker. No ${missing.join(' or ')} was found.` : 'Also added to Book Tracker, with its cover and page count.';
}

// A title or writer corrected on a shelf list is corrected on the Book Tracker copy too.
// `before` is the row as it was, `changes` the boxes that were saved.
async function renameInTracker(store, table, before, changes) {
    const was = shelfBook(table, before);
    const now = shelfBook(table, { ...before, ...changes });
    if (!was || !now || (was.title === now.title && was.author === now.author)) return;
    const copies = (await store.allBooks()).filter((b) => String(b.goodreads_id).startsWith('s') && sameBook(was, b));
    for (const copy of copies) await store.renameAdded(copy.id, now);
}

module.exports = { addToTracker, renameInTracker, shelfBook };
