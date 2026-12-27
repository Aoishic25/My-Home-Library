const test = require('node:test');
const assert = require('node:assert/strict');
const { addToTracker, shelfBook } = require('../lib/shelfbook');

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
    assert.match(await addToTracker(store, shelfBook(classics, { Bname: 'Emma', C_Writer: 'Jane Austen' })), /already/);
    assert.match(await addToTracker(store, shelfBook(classics, { Bname: 'Persuasion', C_Writer: 'Jane Austen' })), /Also added/);
    assert.equal(added.length, 1);
});
