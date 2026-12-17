const test = require('node:test');
const assert = require('node:assert/strict');
const { parseExport } = require('../lib/tracker/goodreads');
const { parseWidget } = require('../lib/tracker/widget');
const { goodreadsLink, startsWith } = require('../lib/tracker/reviews');

test('the export gives the whole review as plain text', () => {
    const [book] = parseExport('Book Id,Title,Author,Exclusive Shelf,My Review\n1,T,A,read,"Loved it.<br/><br/><i>So</i> good &amp; long"\n');
    assert.equal(book.review, 'Loved it.\n\nSo good & long');
    assert.equal(parseExport('Book Id,Title,Author,Exclusive Shelf,My Review\n1,T,A,read,\n')[0].review, '');
    assert.ok(!('review' in parseExport('Book Id,Title,Author,Exclusive Shelf\n1,T,A,read\n')[0]), 'no column, nothing to change');
});

test('the sync gives the start of a review, only when there is one', () => {
    const page = (extra) => `var widget_code = '<a href=\\"x?shelf=read&amp;a\\">s<\\/a><div class=\\"gr_custom_each_container_1\\"><a title=\\"T\\">x<\\/a>${extra}<\\/div>'`;
    const [with_] = parseWidget(page('<div class=\\"gr_custom_review_1\\">\\n  Great &quot;middle&quot; book th...\\n <\\/div>'), 'read');
    assert.equal(with_.review, 'Great "middle" book th...');
    assert.ok(!('review' in parseWidget(page(''), 'read')[0]));
});

test('an opening is recognised as part of the whole review, and a rewrite is not', () => {
    const whole = 'Great "middle" book, though the start drags.\n\nStill five stars.';
    assert.ok(startsWith(whole, 'Great "middle" book, though the st...'));
    assert.ok(!startsWith(whole, 'On a second reading I disliked i...'));
    assert.ok(!startsWith(whole, ''));
});

test('the Goodreads link goes to the book, or searches when it was scanned in', () => {
    assert.equal(goodreadsLink({ goodreads_id: '123' }), 'https://www.goodreads.com/book/show/123');
    assert.equal(goodreadsLink({ goodreads_id: 's9ab', isbn: '9780261103573' }), 'https://www.goodreads.com/search?q=9780261103573');
});
