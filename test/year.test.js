const test = require('node:test');
const assert = require('node:assert/strict');
const { buildYear } = require('../lib/tracker/year');

const book = (id, extra) => ({ id, title: `Book ${id}`, author: 'A', pages: 300, rating: 4, cover: null, dateRead: '2026-03-10', ...extra });
const sq = (b, extra) => ({ title: b.title, finished: b.dateRead, genre: null, started: null, ...extra });

test('the year in review adds up the year and ignores other years', () => {
    const books = [book(1, { pages: 200 }), book(2, { pages: 800, author: 'B', dateRead: '2026-07-04', rating: 5 }), book(3, { dateRead: '2025-01-01' })];
    const squares = [sq(books[0], { genre: 'Fantasy', started: '2026-03-08' }), sq(books[1], { genre: 'Fantasy', started: '2026-06-20' })];
    const out = buildYear({ books, squares, sessions: [{ minutes: 90 }, { minutes: 30 }], target: 5, year: 2026 });
    assert.equal(out.count, 2);
    assert.equal(out.pages, 1000);
    assert.equal(out.averagePages, 500);
    assert.deepEqual(out.longest, { title: 'Book 2', pages: 800 });
    assert.deepEqual(out.shortest, { title: 'Book 1', pages: 200 });
    assert.deepEqual(out.genres, [{ name: 'Fantasy', count: 2 }]);
    assert.deepEqual(out.fastest, { title: 'Book 1', days: 2 });
    assert.deepEqual(out.slowest, { title: 'Book 2', days: 14 });
    assert.equal(out.hours, 2);
    assert.deepEqual(out.goal, { target: 5, read: 2, done: false });
    assert.deepEqual(out.loved, [{ title: 'Book 2', author: 'B' }]);
    assert.equal(out.months[2].books, 1);
    assert.equal(out.covers.length, 2);
});

test('an empty year has nothing to claim', () => {
    const out = buildYear({ books: [], squares: [], sessions: [], target: 0, year: 2026 });
    assert.equal(out.count, 0);
    assert.equal(out.busiest, null);
    assert.equal(out.goal, null);
    assert.equal(out.fastest, null);
    assert.equal(out.averagePages, 0);
});

test('a goal met is marked done', () => {
    const books = [book(1), book(2)];
    assert.equal(buildYear({ books, squares: [], sessions: [], target: 2, year: 2026 }).goal.done, true);
});

test('a running year is compared with the year before up to the same day', () => {
    const { compare } = require('../lib/tracker/year');
    const at = (dateRead, pages) => ({ dateRead, pages });
    const books = [at('2026-02-01', 500), at('2026-03-01', 100), at('2025-01-10', 200), at('2025-12-30', 900), at(null, 50)];
    const out = compare(books, 2026, '2026-06-15');
    assert.deepEqual(out.years, [{ year: 2026, books: 2, pages: 600 }, { year: 2025, books: 2, pages: 1100 }]);
    assert.deepEqual(out.against, { year: 2025, soFar: true, books: 1, pages: 400, then: { books: 1, pages: 200 } });
    const next = compare(books, 2026, '2027-01-01');
    assert.equal(next.against.books, 0);
    assert.deepEqual(next.years[0], { year: 2027, books: 0, pages: 0 }, 'the new year has a line before any book');
    assert.equal(compare(books, 2025, '2026-06-15').against, null);
});
