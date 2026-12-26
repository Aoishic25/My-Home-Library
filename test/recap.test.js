const test = require('node:test');
const assert = require('node:assert/strict');
const { byMonth, together } = require('../lib/tracker/recap');

const book = (title, dateRead = '2026-07-01') => ({ title, author: 'A', dateRead });

test('a series stands side by side in its order; other books keep their place', () => {
    const out = together([book('Two (Saga, #2)'), book('Alone'), book('One (Saga, #1)')]);
    assert.deepEqual(out.map((b) => b.title), ['One (Saga, #1)', 'Two (Saga, #2)', 'Alone']);
});

test('"&" and "and" spell the same series', () => {
    const out = together([book('One (Sorrow, and Thorn, #1)'), book('Alone'), book('Two (Sorrow & Thorn, #2)')]);
    assert.deepEqual(out.map((b) => b.title), ['One (Sorrow, and Thorn, #1)', 'Two (Sorrow & Thorn, #2)', 'Alone']);
});

test('books are listed under the month they were finished', () => {
    const months = byMonth([book('x', '2026-03-02'), book('y', '2026-07-09'), book('z', null)]);
    assert.deepEqual(Object.keys(months), ['3', '7']);
});
