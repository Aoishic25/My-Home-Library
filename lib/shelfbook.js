// A book added to one of your shelf lists goes into the Book Tracker too, so it is added only once
const { sameBook } = require('./tracker/scan');

// The list of series holds series, not single books
const NOT_BOOKS = ['series'];
const STATUSES = ['to-read', 'currently-reading', 'read'];

// The book a new row on a shelf list stands for, or null if the row is not a single book
function shelfBook(table, data, status) {
    if (table.db.toLowerCase() !== 'shelf' || NOT_BOOKS.includes(table.name.toLowerCase())) return null;
    const find = (test) => {
        const key = Object.keys(data).find(test);
        return key ? String(data[key] || '').trim() : '';
    };
    const title = find((k) => ['title', 'bname'].includes(k.toLowerCase()));
    const author = find((k) => k.toLowerCase().endsWith('_writer'));
    if (!title || !author) return null;
    return {
        title, author, isbn: null, pages: null, coverUrl: null,
        status: STATUSES.includes(status) ? status : 'to-read',
        undated: true, // when you read it is not known, so no date is made up
        libraryTable: table.name
    };
}

// Adds it unless the Book Tracker has it already; says which happened
async function addToTracker(store, book) {
    if ((await store.allBooks()).some((b) => sameBook(book, b))) return 'It was already in Book Tracker.';
    await store.addScanned(book);
    return 'Also added to Book Tracker.';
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
