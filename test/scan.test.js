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

test('the wishlist: refuses what you have, moves a bought book into the library, and keeps only web links', async (t) => {
    const express = require('express');
    const { cleanLink, createScanRouter } = require('../lib/tracker/scan');
    assert.equal(cleanLink(' https://shop.example/b '), 'https://shop.example/b');
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'shop', '', null]) assert.equal(cleanLink(bad), '', String(bad));

    const books = [{ id: 1, title: 'Dune', author: 'Frank Herbert', status: 'read' }];
    let wishes = [];
    const store = {
        allBooks: async () => books,
        wishlist: async () => wishes,
        addWish: async (w) => { wishes.push({ ...w, id: 7 }); return 7; },
        removeWish: async (id) => { wishes = wishes.filter((w) => w.id !== id); },
        addScanned: async (b) => { books.push({ ...b, id: 2 }); return 2; }
    };
    const app = express();
    app.use(express.json());
    app.use(createScanRouter(store, async () => new Map()));
    const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    t.after(() => server.close());
    const send = (path, body) => fetch(`http://127.0.0.1:${server.address().port}${path}`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {})
    });

    assert.equal((await send('/wishlist', { title: 'Dune', author: 'Herbert' })).status, 400, 'already have it');
    assert.equal((await send('/wishlist', { title: 'Emma', author: 'Jane Austen', price: ' 300 ', link: 'javascript:1' })).status, 200);
    assert.deepEqual([wishes[0].price, wishes[0].link], ['300', '']);
    assert.equal((await send('/wishlist', { title: 'Emma', author: 'Austen' })).status, 400, 'already listed');

    assert.equal((await send('/wishlist/7/bought')).status, 200);
    assert.deepEqual(wishes, []);
    assert.deepEqual([books[1].title, books[1].status, books[1].libraryTable], ['Emma', 'to-read', 'my copy']);
    assert.equal((await send('/wishlist/7/bought')).status, 400, 'gone already');

    assert.equal((await send('/scan/add', { title: 'Circe', author: 'Madeline Miller', status: 'read' })).status, 200);
    assert.deepEqual([books.at(-1).status, books.at(-1).undated], ['read', true], 'no finish date is made up');

    assert.equal((await send('/scan/add', { title: 'Emma Two', author: 'Jane Austen', status: 'read', finished: '2020-02-29' })).status, 200);
    assert.equal(books.at(-1).finished, '2020-02-29');
    for (const bad of ['2021-02-29', '2999-01-01', 'last year']) {
        assert.equal((await send('/scan/add', { title: 'Emma Three', author: 'Jane Austen', status: 'read', finished: bad })).status, 400, bad);
    }
});

test('a wish with no cover to borrow has one looked up', async (t) => {
    const express = require('express');
    const { createScanRouter } = require('../lib/tracker/scan');
    const wishes = [];
    const store = { allBooks: async () => [], wishlist: async () => wishes, addWish: async (w) => { wishes.push(w); return 1; } };
    const app = express();
    app.use(express.json());
    app.use(createScanRouter(store, async () => new Map(), undefined, async (b) => ({ ...b, coverUrl: 'https://covers.openlibrary.org/b/id/5-M.jpg' })));
    const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    t.after(() => server.close());
    await fetch(`http://127.0.0.1:${server.address().port}/wishlist`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Emma', author: 'Jane Austen' }) });
    assert.equal(wishes[0].coverUrl, 'https://covers.openlibrary.org/b/id/5-L.jpg');
});
