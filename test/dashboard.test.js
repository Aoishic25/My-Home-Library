const test = require('node:test');
const assert = require('node:assert/strict');
const { buildDashboard, goalLine, streak } = require('../lib/dashboard');

const NOW = new Date(2026, 5, 15, 12, 0, 0); // 15 June 2026
const day = (n) => new Date(NOW.getTime() - n * 86400000).toLocaleDateString('en-CA');

test('a streak counts back from today, or from yesterday if you have not read yet today', () => {
    assert.deepEqual(streak([{ day: day(0) }, { day: day(1) }, { day: day(2) }], [], NOW.getTime()), { length: 3, doneToday: true });
    assert.deepEqual(streak([{ day: day(1) }, { day: day(2) }], [], NOW.getTime()), { length: 2, doneToday: false });
    assert.equal(streak([{ day: day(2) }], [], NOW.getTime()).length, 0);
});

test('a finished book counts toward the streak and a gap ends it', () => {
    const run = streak([{ day: day(0) }, { day: day(3) }], [{ dateRead: day(1) }, { dateRead: null }], NOW.getTime());
    assert.equal(run.length, 2);
});

test('goal line says where you stand, and nothing without a goal', () => {
    assert.equal(goalLine([], 0, NOW), null);
    const books = Array.from({ length: 20 }, () => ({ dateRead: '2026-03-01' }));
    const line = goalLine(books, 30, NOW);
    assert.equal(line.text, '20 of 30 books in 2026');
    assert.match(line.pace, /ahead/);
    assert.equal(goalLine(books, 10, NOW).pace, 'goal reached!');
});

test('the dashboard shows up to three books being read with their progress', () => {
    const reading = ['a', 'b', 'c', 'd'].map((t) => ({ title: t, author: 'x', pages: 200, page: 50, startPage: 0, started: day(5), cover: null }));
    const out = buildDashboard({ reading, books: [], sessions: [], target: 0, health: { worst: 'ok' }, now: NOW });
    assert.equal(out.reading.length, 3);
    assert.equal(out.reading[0].percent, 25);
    assert.equal(out.reading[0].text, 'Page 50 of 200 (25%)');
    assert.equal(out.goal, null);
    assert.equal(out.streak, null);
});

test('a book with no page logged yet still shows, ready for its first page', () => {
    const out = buildDashboard({ reading: [{ id: 7, title: 'a', author: 'x', pages: 300, page: null, startPage: null, started: null, cover: null }], books: [], sessions: [], target: 0, health: null, now: NOW });
    assert.equal(out.reading[0].id, 7);
    assert.equal(out.reading[0].page, null);
    assert.equal(out.reading[0].percent, null);
    assert.equal(out.reading[0].text, 'No page logged yet');
});

test('a streak of one day is not worth showing', () => {
    const out = buildDashboard({ reading: [], books: [], sessions: [{ day: day(0) }], target: 0, health: null, now: NOW });
    assert.equal(out.streak, null);
});

test('the little shelf holds the six books finished most recently, newest first', () => {
    const books = Array.from({ length: 8 }, (_, n) => ({ title: `b${n}`, cover: null, dateRead: day(n) })).reverse();
    const out = buildDashboard({ reading: [], books: [...books, { title: 'undated', dateRead: null }], sessions: [], target: 0, health: null, now: NOW });
    assert.deepEqual(out.recent.map((b) => b.title), ['b0', 'b1', 'b2', 'b3', 'b4', 'b5']);
});
