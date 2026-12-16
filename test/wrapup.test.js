const test = require('node:test');
const assert = require('node:assert/strict');
const { facts } = require('../scripts/wrapup');

const month = (books) => ({ books, pages: books * 100 });
const summary = (over = {}) => ({
    year: 2026, count: 5, pages: 1500, rating: 4.2, goal: 12,
    months: [1, 0, 3, 0, 0, 1, 0, 0, 0, 0, 0, 0].map(month),
    read: [
        { title: 'A', author: 'Ann', pages: 200, rating: 3 },
        { title: 'B', author: 'Ann', pages: 600, rating: 5 }
    ],
    longest: { title: 'B', pages: 600 },
    authors: [{ name: 'Ann', count: 2 }],
    ...over
});

test('the year picture picks out the busiest month, top book and favourite author', () => {
    const f = facts(summary());
    assert.deepEqual(f.busiest, { name: 'March', books: 3 });
    assert.deepEqual(f.top, { title: 'B', author: 'Ann', rating: 5 });
    assert.deepEqual(f.longest, { title: 'B', pages: 600 });
    assert.deepEqual(f.author, { name: 'Ann', count: 2 });
    assert.deepEqual(f.goal, { target: 12, done: false });
    assert.equal(f.months.length, 12);
});

test('the picture leaves out what the year does not have', () => {
    const f = facts(summary({ count: 12, goal: 0, rating: null, longest: null, authors: [{ name: 'Bo', count: 1 }], read: [{ title: 'C', author: 'Bo', pages: 1, rating: null }] }));
    assert.equal(f.goal, null);
    assert.equal(f.top, null, 'no rated book');
    assert.equal(f.longest, null);
    assert.equal(f.author, null, 'one book by an author is not a favourite');
    assert.equal(facts(summary({ count: 12 })).goal.done, true);
    assert.equal(facts(summary({ count: 0, read: [], months: Array(12).fill(0).map(month), authors: [] })).busiest, null);
});
