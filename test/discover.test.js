const test = require('node:test');
const assert = require('node:assert/strict');
const { asked, close, suits, likedAuthors, likedGenres, newAuthors, plain, tellingSubject, toBooks } = require('../lib/tracker/discover');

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

test('genres you liked, your own pick first, without the ones too wide to help', () => {
    assert.deepEqual(likedGenres([
        { my_rating: 5, genre: 'Poetry', hardcover: 'Fantasy' }, { my_rating: 5, hardcover: 'Fantasy' }, { my_rating: 5, hardcover: 'Fantasy' },
        { my_rating: 5, shelves: 'to-read\u001ffiction' }, { my_rating: 2, hardcover: 'Horror' }
    ]), ['Fantasy', 'Poetry']);
});

test('new authors only, one book each, and only with a cover', () => {
    const book = (title, author, cover = 'x') => ({ title, author, cover });
    assert.deepEqual(newAuthors([book('A', 'Known'), book('B', 'New'), book('C', 'New'), book('D', 'Bare', null)], [{ author: 'Known' }]).map((b) => b.title), ['B']);
});

test('the most telling subject wins, and descriptions lose their links and footnotes', () => {
    assert.equal(tellingSubject(['Fiction', 'Fantasy', 'Greek Mythology']), 'greek mythology');
    assert.equal(tellingSubject(['Fiction']), null);
    assert.equal(plain({ value: 'See [this](https://x) and [that][1].\r\n\r\n  [1]: https://y\r\n----------\r\nmore' }), 'See this and that.');
});

test('a suggestion has two things in common with the liked book, and is the same kind', () => {
    const liked = ['Fiction', 'Fantasy', 'Greek Mythology', 'Magic'];
    assert.equal(close(['Fiction, fantasy, epic', 'Magic'], liked), true);
    assert.equal(close(['Fiction', 'Magic'], liked), false);
    assert.equal(close(['Nonfiction', 'Magic', 'Greek mythology'], liked), false);
    assert.equal(suits({ subjects: ['Fiction', 'History'] }, 'History'), false);
    assert.equal(suits({ subjects: ['Business', 'Nonfiction'] }, 'Fantasy'), false);
});

test('a search keeps the title typed, or the author, and everything when nothing matches', () => {
    const books = [{ title: 'Circe', author: 'Madeline Miller' }, { title: 'Circe and the Cyclops', author: 'Someone' }, { title: 'The Hobbit', author: 'J. R. R. Tolkien' }];
    assert.deepEqual(asked(books, 'circe').map((b) => b.title), ['Circe']);
    assert.deepEqual(asked(books, 'hobbit').map((b) => b.title), ['The Hobbit']);
    assert.deepEqual(asked(books, 'tolkien').map((b) => b.title), ['The Hobbit']);
    assert.deepEqual(asked(books, 'circe madeline miller').map((b) => b.author), ['Madeline Miller']);
    assert.equal(asked(books, 'zzzz').length, 3);
});
