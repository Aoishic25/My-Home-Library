const test = require('node:test');
const assert = require('node:assert/strict');
const { bringIn } = require('../lib/bring-in');
const { findBook } = require('../lib/tracker/pages');

function fakeStore(books) {
    const shelves = [], placed = [];
    return {
        books, placed,
        shelves: async () => shelves,
        createShelf: async (name, kind) => shelves.push({ id: 7, name, kind }),
        allBooks: async () => books,
        addScanned: async (b) => books.push({ ...b, id: books.length + 1 }),
        addBook: async (shelf, id) => placed.push([shelf, id]),
        incompleteBooks: async () => books.filter((b) => !b.cover),
        fixBook: async (id, fix) => { books[id - 1].cover = fix.cover; }
    };
}

test('shelf books are brought in once, on their own shelf, and given a cover', async () => {
    const classics = { db: 'shelf', name: 'classics' };
    const row = (Bname, C_Writer) => ({ table: classics, data: { Bname, C_Writer } });
    const store = fakeStore([{ id: 1, title: 'Emma', author: 'Jane Austen', status: 'read', cover: 'x' }]);
    const rows = [row('Emma', 'Jane Austen'), row('Persuasion', 'Jane Austen'), row('Persuasion', 'Jane Austen'),
        { table: { db: 'shelf', name: 'series' }, data: { Title: 'Dune', Sr_Writer: 'Frank Herbert' } }];
    const find = async () => ({ cover: 'http://c', pages: 200, isbn: '' });
    assert.deepEqual(await bringIn(store, rows, find), { added: 1, looked: 1, covers: 1 });
    assert.deepEqual(store.placed, [[7, 2]]);
    assert.equal(store.books[1].status, 'owned');
    assert.deepEqual(await bringIn(store, rows, find), { added: 0, looked: 0, covers: 0 });
});

test('a cover is taken only from the same title by the same author', async () => {
    const answer = (docs) => async (url) => ({ ok: true, json: async () => (url.includes('openlibrary') ? { docs } : { items: [] }) });
    const book = { title: 'Persuasion', author: 'Jane Austen' };
    assert.equal(await findBook(book, answer([{ title: 'Persuasion', author_name: ['Robert Cialdini'], cover_i: 1 }])), null);
    const found = await findBook(book, answer([{ title: 'Persuasion', author_name: ['Jane Austen'], cover_i: 5, number_of_pages_median: 250, isbn: ['9780141439686'] }]));
    assert.deepEqual(found, { cover: 'https://covers.openlibrary.org/b/id/5-M.jpg', pages: 250, isbn: '9780141439686' });
});
