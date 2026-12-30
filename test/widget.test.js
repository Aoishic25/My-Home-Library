// Unit tests for the Goodreads shelf widget reader. No network.
const test = require('node:test');
const assert = require('node:assert/strict');
const { ImportError } = require('../lib/tracker/goodreads');
const { parseProfile, parseWidget, coverUrl, fetchShelf } = require('../lib/tracker/widget');

const COVER = 'https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1545276704l/26047418';
const star = '<img src=\\"https://s.gr-assets.com/images/layout/gr_flat_red_star_active.png\\" />';
const blank = '<img src=\\"https://s.gr-assets.com/images/layout/gr_flat_red_star_inactive.png\\" />';

// Shaped like the real script: HTML inside a single-quoted JavaScript string
const widget = (shelf, books = 1) => `  var widget_code = '  <div class=\\"gr_custom_container_1\\">\\n` +
    `<a href=\\"https://www.goodreads.com/review/list/1?shelf=${shelf}&amp;utm=x\\">x<\\/a>\\n` +
    (`<div class=\\"gr_custom_each_container_1\\"><a title=\\"Tom &amp; Jerry\\'s (Cats, #1)\\" href=\\"#\\">` +
        `<img alt=\\"x\\" src=\\"${COVER}._SY75_.jpg\\" /><\\/a><div class=\\"gr_custom_rating_1\\">${star}${star}${blank}<\\/div>` +
        `<div class=\\"gr_custom_author_1\\">\\n by <a href=\\"#\\">Jane  Doe<\\/a><\\/div><\\/div>\\n`).repeat(books) +
    `'\n  var more = 1;`;

test('parseProfile accepts a number or a Goodreads link', () => {
    for (const good of ['70108823', ' 70108823 ', 'https://www.goodreads.com/review/list/70108823?ref=nav_mybooks',
        'goodreads.com/user/show/70108823-some-name']) {
        assert.equal(parseProfile(good), '70108823', good);
    }
    for (const bad of ['', 'me', 'https://evil.example/review/list/1', '12abc']) {
        assert.throws(() => parseProfile(bad), ImportError, bad);
    }
});

test('parseWidget reads the books', () => {
    assert.deepEqual(parseWidget(widget('to-read'), 'to-read'), [{
        goodreadsId: '26047418', title: "Tom & Jerry's (Cats, #1)", author: 'Jane Doe', coverUrl: `${COVER}._SY600_.jpg`, myRating: 2
    }]);
});

test('parseWidget refuses books from a different shelf', () => {
    assert.throws(() => parseWidget(widget('read'), 'to-read'), ImportError);
    assert.deepEqual(parseWidget(widget('to-read', 0), 'to-read'), []);
    assert.throws(() => parseWidget(widget('read', 0), 'to-read'), ImportError);
});

test('parseWidget rejects anything else', () => {
    assert.throws(() => parseWidget('<html>Sign in</html>', 'read'), ImportError);
});

test('coverUrl gives a Goodreads picture at most 600 pixels tall', () => {
    assert.equal(coverUrl(`${COVER}._SX50_SY75_.jpg`), `${COVER}._SY600_.jpg`);
    for (const bad of ['', 'https://s.gr-assets.com/assets/nophoto/book/111x148.png',
        'https://s.gr-assets.com/assets/facebook/goodreads_wide.png', 'https://evil.example/books/1.jpg']) {
        assert.equal(coverUrl(bad), null, bad);
    }
});

test('fetchShelf asks for one shelf with a widget id', async () => {
    let asked;
    await fetchShelf('1', 'tbr', async (url) => { asked = new URL(url); return { ok: true, text: async () => widget('tbr') }; });
    assert.equal(asked.pathname, '/review/custom_widget/1');
    assert.equal(asked.searchParams.get('shelf'), 'tbr');
    assert.ok(asked.searchParams.get('widget_id'));
    await assert.rejects(() => fetchShelf('1', 'tbr', async () => ({ ok: false })), ImportError);
});
