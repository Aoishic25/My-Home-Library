const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanBook, cleanCover, cleanIsbn, lookUp, ownedAs, sameBook } = require('../lib/tracker/scan');
const { normalise } = require('../lib/tracker/match');

test('only a real book number is accepted, and old ISBNs become the 13-digit form', () => {
    assert.equal(cleanIsbn('978-0-261-10357-3'), '9780261103573');
    assert.equal(cleanIsbn('0261103571'), '9780261103573');
    assert.equal(cleanIsbn('080442957X'), '9780804429573');
    for (const bad of ['9780261103574', '0261103572', '5012345678900', 'hello', '', undefined]) assert.equal(cleanIsbn(bad), '', String(bad));
});

test('the same book is recognised by ISBN, or by title and author', () => {
    const mine = { title: 'The Fellowship of the Ring (The Lord of the Rings, #1)', author: 'J.R.R. Tolkien', isbn: '0261103571' };
    assert.ok(sameBook({ isbn: '9780261103573', title: 'x', author: 'y' }, mine));
    assert.ok(sameBook({ title: 'Fellowship of the Ring', author: 'Tolkien' }, mine));
    assert.ok(!sameBook({ title: 'Fellowship of the Ring', author: 'Someone Else' }, mine));
    assert.ok(!sameBook({ title: 'The Two Towers', author: 'J.R.R. Tolkien' }, mine));
    assert.ok(!sameBook({ title: '', author: '' }, { title: '', author: '' }));
});

test('owning a book is reported from the tracker and from the physical collection', () => {
    const tracked = [{ id: 3, title: 'Dune', author: 'Frank Herbert', status: 'read', my_rating: 5, library_table: null }];
    const titles = new Map([[normalise('Dune'), 'classics']]);
    const found = ownedAs({ title: 'Dune', author: 'Frank Herbert', isbn: '' }, tracked, titles);
    assert.equal(found.length, 2);
    assert.match(found[0].text, /you have read it \(★★★★★\)/);
    assert.match(found[1].text, /classics/);
    assert.deepEqual(ownedAs({ title: 'Emma', author: 'Austen' }, tracked, titles), []);
});

test('what the page sends is trimmed, and covers only come from the lookup services', () => {
    const book = cleanBook({ title: '  Dune ', author: 'Frank Herbert', pages: '412', status: 'nonsense', cover: 'https://evil.example/x.jpg', owned: true });
    assert.deepEqual([book.title, book.pages, book.status, book.coverUrl, book.owned], ['Dune', 412, 'to-read', null, true]);
    assert.equal(cleanCover('http://books.google.com/a?x=1'), 'https://books.google.com/a?x=1');
    assert.equal(cleanCover('javascript:alert(1)'), null);
    assert.throws(() => cleanBook({ title: 'Dune' }), /title and an author/);
});

test('a lookup tries Open Library, then Google Books, and copes with both failing', async () => {
    const reply = (body) => ({ ok: true, json: async () => body });
    const open = await lookUp('9780261103573', async () => reply({ docs: [{ title: 'T', author_name: ['A'], number_of_pages_median: 9, cover_i: 7 }] }));
    assert.deepEqual(open, { title: 'T', author: 'A', pages: 9, cover: 'https://covers.openlibrary.org/b/id/7-M.jpg' });
    const google = await lookUp('9780261103573', async (url) => (url.includes('openlibrary') ? reply({ docs: [] })
        : reply({ items: [{ volumeInfo: { title: 'G', authors: ['B'] } }] })));
    assert.deepEqual(google, { title: 'G', author: 'B', pages: null, cover: null });
    assert.equal(await lookUp('9780261103573', async () => { throw new Error('offline'); }), null);
});
