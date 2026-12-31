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
    assert.deepEqual(cleanDetails({ note: ' x ', quotes: 5, signed: 1, reads: '1000', colour: 'red' }),
        { note: 'x', quotes: '', signed: true, reads: 99, colour: null });
    const colourful = cleanDetails({ colour: '#AABBCC', reads: -2 });
    assert.deepEqual([colourful.colour, colourful.reads], ['#aabbcc', 0]);
    assert.equal(cleanDetails({ note: 'a'.repeat(9000) }).note.length, 4000);
});

test('cleanSession needs some minutes and a real day', () => {
    const { cleanSession } = require('../lib/tracker/reading');
    assert.deepEqual(cleanSession({ book: 4, minutes: 20.7, day: '2026-12-15' }), { book: 4, minutes: 20, day: '2026-12-15' });
    assert.deepEqual(cleanSession({ book: 'x', minutes: 9999, day: '2026-12-15' }), { book: null, minutes: 600, day: '2026-12-15' });
    assert.equal(cleanSession({ minutes: 0, day: '2026-12-15' }), null);
    assert.equal(cleanSession({ minutes: 20, day: '2026-02-30' }), null);
});

test('a reading goal measures the pace against an even spread over the year', () => {
    const { goalProgress } = require('../lib/tracker/reading');
    const read = (n, year = 2026) => Array.from({ length: n }, (_, i) => ({ dateRead: `${year}-0${1 + (i % 9)}-15` }));
    const midYear = new Date(2026, 6, 2); // just past half way: 12 of 24 books would be on pace

    assert.deepEqual(goalProgress(read(12), 24, midYear), { year: 2026, target: 24, read: 12, done: false, fraction: 0.5, pace: 'on', by: 0, projected: 24 });
    const ahead = goalProgress(read(16), 24, midYear);
    assert.equal(ahead.pace, 'ahead');
    assert.equal(ahead.by, 4);
    assert.equal(goalProgress(read(7), 24, midYear).pace, 'behind');
    assert.equal(goalProgress(read(7), 24, midYear).by, 5);

    // only this year's books count, and undated ones do not
    assert.equal(goalProgress([...read(3), ...read(5, 2025), { dateRead: null }], 24, midYear).read, 3);

    const done = goalProgress(read(24), 24, midYear);
    assert.equal(done.done, true);
    assert.equal(done.fraction, 1);
    assert.equal(done.pace, '');
    assert.equal(goalProgress(read(30), 24, midYear).fraction, 1, 'the cup never overflows');

    // no goal set: nothing to measure
    const none = goalProgress(read(4), 0, midYear);
    assert.deepEqual([none.fraction, none.pace, none.done, none.projected], [0, '', false, null]);
    // too early in the year to say where the pace leads
    assert.equal(goalProgress(read(1), 24, new Date(2026, 0, 5)).projected, null);
});

test('years are compared side by side, and this year against last year at the same date', () => {
    const { compareYears } = require('../lib/tracker/reading');
    const b = (dateRead, pages = 100, rating = 4) => ({ dateRead, pages, rating });
    const books = [b('2026-01-10'), b('2026-03-05', 300, 5), b('2026-12-01'), b('2025-02-02'), b('2025-03-20'), b('2025-03-21'), b('2025-11-30'), b('2024-07-01'), { dateRead: null }];
    const out = compareYears(books, '2026-03-10');
    assert.deepEqual(out.rows.map((r) => [r.year, r.count]), [[2026, 3], [2025, 4], [2024, 1]]);
    assert.equal(out.rows[0].pages, 500);
    assert.equal(out.rows[0].rating, 4.3);
    assert.equal(out.rows[1].busiest, 3, 'March has two of 2025');
    // by 10 March: 2026 has the January and March books (the December one is later), 2025 had one (not the 20th or 21st)
    assert.deepEqual(out.sameTime, { year: 2026, previous: 2025, now: 2, then: 1 });
    assert.equal(compareYears(books.filter((x) => !x.dateRead || x.dateRead.startsWith('2026')), '2026-03-10').sameTime, null, 'no earlier year to compare');
    assert.deepEqual(compareYears([], '2026-03-10'), { rows: [], sameTime: null });
    const next = compareYears(books, '2027-01-01');
    assert.deepEqual([next.rows[0].year, next.rows[0].count, next.rows[0].busiest], [2027, 0, null], 'the new year has a line before any book');
    assert.deepEqual(next.sameTime, { year: 2027, previous: 2026, now: 0, then: 0 });
});

test('the My Reading data keeps the year list for the picker and adds the comparison separately', async (t) => {
    const express = require('express');
    const { createReadingRouter } = require('../lib/tracker/reading');
    const store = {
        readBooks: async () => [{ title: 'A', author: 'x', pages: 10, rating: 4, dateRead: '2025-02-02' }, { title: 'B', author: 'x', pages: 20, rating: 5, dateRead: '2026-01-02' }],
        setting: async () => '', quotes: async () => [], sessions: async () => [], reading: async () => []
    };
    const app = express();
    app.use(createReadingRouter(store));
    const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    t.after(() => server.close());
    const data = await (await fetch(`http://127.0.0.1:${server.address().port}/stats/data?year=2026`)).json();
    assert.ok(Array.isArray(data.years) && data.years.every(Number.isInteger), 'years is the list for the year picker');
    assert.deepEqual(data.compare.rows.map((r) => r.year), [...new Set([new Date().getFullYear(), 2026, 2025])]);
    assert.deepEqual(data.reading, []);
});

test('this year is always offered, even before a book is finished in it', () => {
    const { withThisYear } = require('../lib/tracker/reading');
    const now = new Date().getFullYear();
    assert.deepEqual(withThisYear([2001, 2003]), [now, 2003, 2001]);
    assert.deepEqual(withThisYear([now]), [now]);
});
