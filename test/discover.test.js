const test = require('node:test');
const assert = require('node:assert/strict');
const { likedAuthors, toBooks } = require('../lib/tracker/discover');

test('one of each title, sets left out, with a cover address and a usable ISBN', () => {
    const books = toBooks([
        { title: 'Emma', author_name: ['Jane Austen'], cover_i: 5, isbn: ['9780141439587'], first_publish_year: 1815 },
        { title: 'Emma', author_name: ['Jane Austen'] },
        { title: 'Jane Austen Box Set', author_name: ['Jane Austen'] },
        { title: 'Nameless' }
    ]);
    assert.equal(books.length, 1);
    assert.deepEqual([books[0].cover, books[0].isbn, books[0].year], ['https://covers.openlibrary.org/b/id/5-M.jpg', '9780141439587', 1815]);
});

test('authors are those you rated 4 or 5, best liked first', () => {
    assert.deepEqual(likedAuthors([
        { author: 'A', my_rating: 4 }, { author: 'B', my_rating: 5 }, { author: 'B', my_rating: 4 }, { author: 'C', my_rating: 3 }, { author: 'D', my_rating: null }
    ]), ['B', 'A']);
});
