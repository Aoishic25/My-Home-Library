const test = require('node:test');
const assert = require('node:assert/strict');
const { genres, recommend, seriesList, seriesOf } = require('../lib/tracker/discover');

const b = (id, title, author, status, rating, shelves = []) => ({ id, title, author, status, rating, shelves });

test('a series and its number are read from the title', () => {
    assert.deepEqual(seriesOf('The Two Towers (The Lord of the Rings, #2)'), { name: 'The Lord of the Rings', numbers: [2] });
    assert.deepEqual(seriesOf('Earthsea (Earthsea Cycle, #1-3)').numbers, [1, 2, 3]);
    assert.deepEqual(seriesOf('Edgedancer (The Stormlight Archive, #2.5)').numbers, [2.5]);
    for (const plain of ['Dune', 'Emma (Penguin Classics)', '(#1)', '']) assert.equal(seriesOf(plain), null, plain);
});

test('series list the gaps below the highest you have, and what you have wished for', () => {
    const [s] = seriesList([b(1, 'A (Saga, #1)', 'Ann', 'read'), b(2, 'D (Saga, #4)', 'Ann', 'to-read'), b(3, 'N (Saga, #1.5)', 'Ann', 'read')],
        [{ title: 'Saga, book 3 (Saga, #3)' }]);
    assert.deepEqual([s.name, s.gaps, s.next, s.wished], ['Saga', [2, 3], 5, [3]]);
    assert.deepEqual(s.have.map((h) => h.number), [1, 1.5, 4]);
});

test('next reads favour the next in a series and authors you rate highly, and only unread books', () => {
    const picks = recommend([
        b(1, 'One (Saga, #1)', 'Ann', 'read', 5, ['fantasy']),
        b(2, 'Two (Saga, #2)', 'Ann', 'to-read', null, ['fantasy']),
        b(3, 'Loved', 'Bo', 'read', 5),
        b(4, 'Also by Bo', 'Bo', 'to-read', null),
        b(5, 'Meh', 'Cy', 'read', 2),
        b(6, 'More Cy', 'Cy', 'to-read', null),
        b(7, 'Three (Other, #3)', 'Dee', 'to-read', null)
    ]);
    assert.deepEqual(picks.map((p) => p.id), [2, 4]);
    assert.match(picks[0].why, /next in Saga/);
    assert.match(picks[0].why, /fantasy books average 5\.0/);
});

test('shelves count as genres, but reading-status shelves do not', () => {
    assert.deepEqual(genres([b(1, 'x', 'a', 'read', 4, ['history', 'read']), b(2, 'y', 'a', 'to-read', null, ['history', 'tbr', 'to-read'])]),
        [{ name: 'history', books: 2, read: 1, rating: 4 }]);
});
