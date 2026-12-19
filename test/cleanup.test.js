const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanFix, missing } = require('../lib/cleanup');

test('it names what a book is missing', () => {
    assert.deepEqual(missing({ pages: null, isbn: '978', cover: null }), ['pages', 'cover']);
    assert.deepEqual(missing({ pages: 300, isbn: '1', cover: 'x' }), []);
});

test('only valid fixes are accepted, and blanks are left alone', () => {
    assert.deepEqual(cleanFix({ pages: '320', isbn: '', cover: '' }), { pages: 320 });
    assert.deepEqual(cleanFix({ isbn: '978-0-14-143951-8' }), { isbn: '9780141439518' });
    assert.deepEqual(cleanFix({ cover: 'http://covers.openlibrary.org/b/id/1-M.jpg' }), { cover: 'https://covers.openlibrary.org/b/id/1-M.jpg' });
    assert.deepEqual(cleanFix({}), {});
    assert.throws(() => cleanFix({ pages: '0' }), /page count/);
    assert.throws(() => cleanFix({ pages: 'abc' }), /page count/);
    assert.throws(() => cleanFix({ isbn: '123' }), /ISBN/);
    assert.throws(() => cleanFix({ cover: 'https://evil.example/x.jpg' }), /Open Library/);
});
