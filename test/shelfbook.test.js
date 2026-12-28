const test = require('node:test');
const assert = require('node:assert/strict');
const { addToTracker, renameInTracker, shelfBook } = require('../lib/shelfbook');
const { complete } = require('../lib/tracker/pages');

const classics = { db: 'Shelf', name: 'Classics' };

test('a row on a shelf list becomes a book, with no made-up reading date', () => {
    const book = shelfBook(classics, { Bname: 'Emma', C_Writer: 'Jane Austen' }, 'read');
    assert.deepEqual([book.title, book.author, book.status, book.undated, book.libraryTable], ['Emma', 'Jane Austen', 'read', true, 'Classics']);
    assert.equal(shelfBook(classics, { Bname: 'Emma', C_Writer: 'Jane Austen' }, 'nonsense').status, 'to-read');
});

test('series, other lists and rows without a writer are left alone', () => {
    assert.equal(shelfBook({ db: 'Shelf', name: 'Series' }, { Title: 'Dune', Sr_Writer: 'Frank Herbert' }), null);
    assert.equal(shelfBook({ db: 'Collection', name: 'Movies' }, { Title: 'Heat' }), null);
    assert.equal(shelfBook(classics, { Bname: 'Emma', C_Writer: null }), null);
});

test('a book already tracked is not added twice', async () => {
    const added = [];
    const store = { allBooks: async () => [{ title: 'Emma', author: 'Jane Austen' }], addScanned: async (b) => added.push(b) };
    const asked = [];
    const fill = async (b) => { asked.push(b.title); return { ...b, coverUrl: 'x', pages: 250 }; };
    assert.match(await addToTracker(store, shelfBook(classics, { Bname: 'Emma', C_Writer: 'Jane Austen' }), fill), /already/);
    assert.match(await addToTracker(store, shelfBook(classics, { Bname: 'Persuasion', C_Writer: 'Jane Austen' }), fill), /with its cover and page count/);
    assert.deepEqual([added[0].pages, asked], [250, ['Persuasion']]);
    assert.equal(added.length, 1);
});

test('a correction on a shelf list reaches the copy added here, not the Goodreads one', async () => {
    const renamed = [];
    const store = {
        allBooks: async () => [
            { id: 1, goodreads_id: 'sabc', title: 'Ema', author: 'Jane Austen' },
            { id: 2, goodreads_id: '6969', title: 'Ema', author: 'Jane Austen' }
        ],
        renameAdded: async (id, now) => renamed.push([id, now.title, now.author])
    };
    const before = { Cno: 1, Bname: 'Ema', C_Writer: 'Jane Austen' };
    await renameInTracker(store, classics, before, { Bname: 'Emma' });
    await renameInTracker(store, classics, before, { Bname: 'Ema' });
    assert.deepEqual(renamed, [[1, 'Emma', 'Jane Austen']]);
});

test('what a book lacks is filled in, and a catalogue that fails changes nothing', async () => {
    const book = { title: 'Emma', author: 'Jane Austen', isbn: null, pages: 300, coverUrl: null };
    const full = await complete(book, async () => ({ cover: 'c', pages: 999, isbn: '9780141439587' }));
    assert.deepEqual([full.coverUrl, full.pages, full.isbn], ['c', 300, '9780141439587']);
    assert.deepEqual(await complete(book, async () => { throw new Error('down'); }), book);
});
