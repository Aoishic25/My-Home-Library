// Puts the books on your shelf lists into the Book Tracker, on their own shelf "My collection",
// with a cover and page count where a catalogue has them. Safe to run again: it skips what is there,
// and looks again only for the ones it brought in that still have no cover.
//   docker compose exec app node lib/bring-in.js
const { sameBook } = require('./tracker/scan');
const { findBook } = require('./tracker/pages');
const { fetchBook } = require('./tracker/hardcover');
const { shelfBook } = require('./shelfbook');

const SHELF = 'My collection';

// Open Library (then Google Books); if neither has a picture, Hardcover, which is sent the same two things
async function ask(book) {
    const open = await findBook(book);
    if (open && open.cover) return open;
    const other = await fetchBook(book.title, book.author, process.env.HARDCOVER_TOKEN);
    if (!other) return open;
    return { cover: other.cover, pages: (open && open.pages) || other.pages, isbn: open && open.isbn };
}

async function collectionShelf(store) {
    const there = (await store.shelves()).find((s) => s.name === SHELF && s.kind === 'custom');
    if (there) return there.id;
    await store.createShelf(SHELF, 'custom', {});
    return (await store.shelves()).find((s) => s.name === SHELF).id;
}

// `rows` are { table, data } from the shelf lists; `find` asks the catalogues about one book
async function bringIn(store, rows, find = ask, say = () => {}) {
    const shelf = await collectionShelf(store);
    const tracked = await store.allBooks();
    const fresh = [];
    for (const { table, data } of rows) {
        const book = shelfBook(table, data);
        if (!book || [...tracked, ...fresh].some((b) => sameBook(book, b))) continue;
        fresh.push({ ...book, status: 'owned', old: true });
    }

    // all of them go in first, so a catalogue being slow or down loses nothing
    for (const book of fresh) await store.addBook(shelf, await store.addScanned(book));

    const bare = (await store.incompleteBooks()).filter((b) => !b.cover);
    const mine = new Set((await store.allBooks()).filter((b) => b.status === 'owned').map((b) => b.id));
    const wanted = bare.filter((b) => mine.has(b.id));
    let covers = 0;
    for (const [i, book] of wanted.entries()) {
        const found = await find(book);
        if (found) {
            await store.fixBook(book.id, { cover: found.cover, pages: book.pages ? null : found.pages, isbn: book.isbn ? null : found.isbn });
            if (found.cover) covers++;
        }
        say(`${i + 1}/${wanted.length} ${found && found.cover ? 'cover' : 'no cover'}: ${book.title}`);
    }
    return { added: fresh.length, looked: wanted.length, covers };
}

async function main() {
    const mysql = require('mysql2');
    const { createSchema, qualified } = require('./schema');
    const { createStore } = require('./tracker/store');
    const pool = mysql.createPool({
        host: process.env.DATABASE_HOST, port: Number(process.env.DATABASE_PORT) || 3306,
        user: process.env.DATABASE_USER, password: process.env.DATABASE_PASSWORD
    });
    const db = pool.promise();
    try {
        const rows = [];
        for (const table of await createSchema(pool).allTables()) {
            if (table.db.toLowerCase() !== 'shelf') continue;
            const [found] = await db.query(`SELECT * FROM ${qualified(table)}`);
            for (const data of found) rows.push({ table, data });
        }
        console.log(await bringIn(createStore(db), rows, ask, console.log));
    } finally {
        pool.end();
    }
}

if (require.main === module) main().catch((err) => { console.error(err); process.exit(1); });

module.exports = { bringIn };
