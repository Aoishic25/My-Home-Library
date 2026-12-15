// Unit tests for the reading wrap-up and the book details. No database.
const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanDate, cleanDetails, summarise } = require('../lib/tracker/reading');

const book = (title, author, pages, rating, dateRead) => ({ title, author, pages, rating, dateRead });

test('summarise counts one year, by month and author', () => {
    const wrap = summarise([
        book('B', 'Ann', 300, 5, '2026-03-09'),
        book('A', 'Ann', 100, 4, '2026-01-02'),
        book('C', 'Bo', null, null, '2026-03-20'),
        book('Old', 'Bo', 900, 1, '2024-05-05'),
        book('Undated', 'Bo', 50, 3, null)
    ], 2026);
    assert.equal(wrap.count, 3);
    assert.equal(wrap.pages, 400);
    assert.equal(wrap.rating, 4.5);
    assert.equal(wrap.shortest.title, 'A');
    assert.equal(wrap.longest.title, 'B');
    assert.deepEqual(wrap.authors[0], { name: 'Ann', count: 2 });
    assert.deepEqual(wrap.months[2], { books: 2, pages: 300 });
    assert.deepEqual(wrap.read.map((b) => b.title), ['A', 'B', 'C']);
    assert.deepEqual(wrap.years, [2026, 2024]);
    assert.equal(wrap.undated, 1);
});

test('summarise copes with a year that has nothing', () => {
    const wrap = summarise([], 2030);
    assert.equal(wrap.count, 0);
    assert.equal(wrap.rating, null);
    assert.equal(wrap.longest, null);
    assert.deepEqual(wrap.years, [2030]);
});

test('cleanDate accepts only real dates', () => {
    assert.equal(cleanDate('2028-02-29'), '2028-02-29');
    for (const bad of ['2026-02-29', '2026-13-01', '01/02/2026', '', null]) assert.equal(cleanDate(bad), null);
});

test('cleanDetails trims and limits what is saved', () => {
    assert.deepEqual(cleanDetails({ note: ' x ', quotes: 5, lentTo: ' ', due: '2026-01-01', signed: 1, reads: '1000', colour: 'red' }),
        { note: 'x', quotes: '', lentTo: '', due: null, signed: true, reads: 99, colour: null });
    const lent = cleanDetails({ lentTo: 'Sam', due: '2026-01-01', colour: '#AABBCC', reads: -2 });
    assert.deepEqual([lent.due, lent.colour, lent.reads], ['2026-01-01', '#aabbcc', 0]);
    assert.equal(cleanDetails({ note: 'a'.repeat(9000) }).note.length, 4000);
});

test('cleanSession needs some minutes and a real day', () => {
    const { cleanSession } = require('../lib/tracker/reading');
    assert.deepEqual(cleanSession({ book: 4, minutes: 20.7, day: '2026-12-15' }), { book: 4, minutes: 20, day: '2026-12-15' });
    assert.deepEqual(cleanSession({ book: 'x', minutes: 9999, day: '2026-12-15' }), { book: null, minutes: 600, day: '2026-12-15' });
    assert.equal(cleanSession({ minutes: 0, day: '2026-12-15' }), null);
    assert.equal(cleanSession({ minutes: 20, day: '2026-02-30' }), null);
});
