const test = require('node:test');
const assert = require('node:assert/strict');
const { addDays, cleanPage, describe } = require('../lib/tracker/progress');

test('a page number is whole and sensible', () => {
    assert.deepEqual(['120', 120.9, '', 'x', -4, null, 1e9].map(cleanPage), [120, 120, 0, 0, 0, 0, 99999]);
});

test('days are added across months and years', () => {
    assert.equal(addDays('2026-12-30', 3), '2027-01-02');
    assert.equal(addDays('2026-02-27', 2), '2026-03-01');
});

test('the pace and finish date come from pages read since the first log', () => {
    // 100 pages in 5 days = 20 a day; 300 left = 15 more days
    const d = describe({ page: 200, startPage: 100, started: '2026-12-11' }, 500, '2026-12-16');
    assert.equal(d.percent, 40);
    assert.equal(d.perDay, 20);
    assert.equal(d.finish, '2026-12-31');
    assert.match(d.text, /Page 200 of 500 \(40%\).*20 pages a day.*2026-12-31/);
});

test('no pace is claimed from a single day, or when the book is unmeasured', () => {
    const first = describe({ page: 50, startPage: 50, started: '2026-12-16' }, 300, '2026-12-16');
    assert.equal(first.perDay, null);
    assert.equal(first.finish, null);
    assert.equal(first.text, 'Page 50 of 300 (17%)');
    const unknown = describe({ page: 50, startPage: 10, started: '2026-12-10' }, null, '2026-12-16');
    assert.equal(unknown.percent, null);
    assert.equal(unknown.finish, null, 'cannot finish a book of unknown length');
    assert.equal(unknown.text, 'Page 50');
});

test('reaching the last page says so, and never goes over', () => {
    const d = describe({ page: 999, startPage: 10, started: '2026-12-10' }, 300, '2026-12-16');
    assert.equal(d.page, 300);
    assert.equal(d.percent, 100);
    assert.equal(d.done, true);
    assert.equal(d.finish, null);
    assert.match(d.text, /mark it as read/);
});
