// Unit tests for the Goodreads feed reader and title matching. No network or database.
const test = require('node:test');
const assert = require('node:assert/strict');
const { SyncError, feedUrl, parseFeed, fetchBooks } = require('../lib/tracker/goodreads');
const { normalise } = require('../lib/tracker/match');

const LINK = 'https://www.goodreads.com/review/list_rss/1?key=SECRET&shelf=read';

const item = (id, extra = '') => `<item>
    <title><![CDATA[Book ${id}]]></title>
    <book_id>${id}</book_id>
    <author_name>Jane   Doe</author_name>
    ${extra}
</item>`;
const feed = (...items) => `<?xml version="1.0"?><rss version="2.0"><channel><title>shelf</title>${items.join('')}</channel></rss>`;
const ok = (xml) => ({ ok: true, status: 200, text: async () => xml });

test('parseFeed reads the book details', () => {
    const [book] = parseFeed(feed(item(7, `
        <isbn>123456789X</isbn>
        <book id="7"><num_pages>412</num_pages></book>
        <book_large_image_url><![CDATA[https://images.example/7.jpg]]></book_large_image_url>
        <user_rating>4</user_rating>
        <average_rating>3.91</average_rating>
        <user_read_at><![CDATA[Tue, 5 Mar 2024 00:00:00 +0000]]></user_read_at>
        <user_shelves>favorites, myth</user_shelves>`)));

    assert.equal(book.goodreadsId, '7');
    assert.equal(book.title, 'Book 7');
    assert.equal(book.author, 'Jane Doe');
    assert.equal(book.isbn, '123456789X');
    assert.equal(book.pages, 412);
    assert.equal(book.coverUrl, 'https://images.example/7.jpg');
    assert.equal(book.myRating, 4);
    assert.equal(book.avgRating, 3.91);
    assert.equal(book.dateRead, '2024-03-05');
    assert.equal(book.status, 'read');
    assert.deepEqual(book.shelves, ['read', 'favorites', 'myth']);
});

test('parseFeed treats blank values as missing and drops placeholder covers', () => {
    const [book] = parseFeed(feed(item(1, `
        <isbn></isbn>
        <user_rating>0</user_rating>
        <user_read_at></user_read_at>
        <book_large_image_url>https://s.gr-assets.com/assets/nophoto/book/111x148.png</book_large_image_url>`)));

    assert.equal(book.isbn, null);
    assert.equal(book.pages, null);
    assert.equal(book.myRating, null);
    assert.equal(book.dateRead, null);
    assert.equal(book.coverUrl, null);
});

test('status comes from the exclusive Goodreads shelves', () => {
    const books = parseFeed(feed(
        item(1, '<user_shelves>to-read</user_shelves>'),
        item(2, '<user_shelves>currently-reading, classics</user_shelves>')
    ));
    assert.deepEqual(books.map((b) => b.status), ['to-read', 'currently-reading']);
});

test('parseFeed decodes entities', () => {
    const [book] = parseFeed(feed('<item><title>Pride &amp; Prejudice &#39;n&#x21;</title><book_id>1</book_id></item>'));
    assert.equal(book.title, "Pride & Prejudice 'n!");
});

test('parseFeed rejects a page that is not a feed', () => {
    assert.throws(() => parseFeed('<!DOCTYPE html><html>Sign in</html>'), SyncError);
});

test('feedUrl asks for every shelf and only accepts the Goodreads feed', () => {
    assert.equal(feedUrl(LINK).searchParams.get('shelf'), '#ALL#');
    assert.equal(feedUrl(LINK).searchParams.get('key'), 'SECRET');
    for (const bad of ['', 'nonsense', 'http://www.goodreads.com/review/list_rss/1', 'https://evil.example/review/list_rss/1',
        'https://www.goodreads.com/review/list/1']) {
        assert.throws(() => feedUrl(bad), SyncError);
    }
});

test('fetchBooks reads pages until nothing new arrives', async () => {
    const pages = [feed(item(1), item(2)), feed(item(3)), feed()];
    const asked = [];
    const result = await fetchBooks(LINK, async (url) => {
        asked.push(new URL(url).searchParams.get('page'));
        return ok(pages[asked.length - 1]);
    });
    assert.deepEqual(result.books.map((b) => b.goodreadsId), ['1', '2', '3']);
    assert.equal(result.complete, true);
    assert.deepEqual(asked, ['1', '2', '3']);
});

test('fetch errors never reveal the private link', async () => {
    const failures = [
        async () => ({ ok: false, status: 404 }),
        async () => { throw new Error(`connect failed for ${LINK}`); }
    ];
    for (const fetchImpl of failures) {
        await assert.rejects(() => fetchBooks(LINK, fetchImpl), (err) => err instanceof SyncError && !err.message.includes('SECRET'));
    }
});

test('normalise ignores series notes, subtitles, articles and punctuation', () => {
    assert.equal(normalise('The Hobbit (Middle-earth, #0)'), normalise('hobbit'));
    assert.equal(normalise('Circe: A Novel'), 'circe');
    assert.equal(normalise('Pride & Prejudice'), normalise('Pride and Prejudice'));
});
