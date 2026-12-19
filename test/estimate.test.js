const test = require('node:test');
const assert = require('node:assert/strict');
const { estimateStarts } = require('../lib/tracker/estimate');
const { square } = require('../lib/tracker/mosaic');

const book = (id, dateRead, pages) => ({ id, dateRead, pages });

test('a book is assumed to start when the one before it was finished, within what its length allows', () => {
    const books = [book(1, '2026-01-10', 300), book(2, '2026-01-20', 300), book(3, '2026-03-01', 300), book(4, '2026-03-01', 90)];
    const out = estimateStarts(books);
    assert.equal(out.get(2), '2026-01-10', 'straight after the one before');
    assert.equal(out.get(3), '2026-02-19', 'a long gap is capped at 10 days for 300 pages');
    assert.equal(out.get(4), '2026-03-01', 'finished the same day as the one before');
    assert.equal(out.get(1), '2025-12-31', 'the first book: as long as its length allows');
});

test('start dates you gave are never replaced, and undated books are skipped', () => {
    const books = [book(1, '2026-01-10', 300), book(2, '2026-01-20', 300), book(3, null, 100)];
    const out = estimateStarts(books, new Map([[2, '2026-01-12']]));
    assert.equal(out.has(2), false);
    assert.equal(out.has(3), false);
    assert.equal(out.has(1), true);
});

test('missing pages use a week, and very long books are capped', () => {
    assert.equal(estimateStarts([book(1, '2026-02-20', null)]).get(1), '2026-02-13');
    assert.equal(estimateStarts([book(1, '2026-03-20', 5000)]).get(1), '2026-02-03');
});

test('an estimated start fills the Days triangle but is marked as an estimate; a real one wins', () => {
    const base = { id: 1, title: 'T', author: 'A', pages: 300, dateRead: '2026-01-20' };
    const est = square({ ...base, estimated: '2026-01-10' });
    assert.equal(est.cells[3], 9);
    assert.equal(est.startedEstimated, true);
    const real = square({ ...base, started: '2026-01-18', estimated: '2026-01-10' });
    assert.deepEqual([real.started, real.startedEstimated, real.cells[3]], ['2026-01-18', false, 1]);
});
