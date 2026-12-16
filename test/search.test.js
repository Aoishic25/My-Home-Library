const test = require('node:test');
const assert = require('node:assert/strict');
const { organise, snippet } = require('../lib/search');

const group = (db, table, n) => ({ db, table, rows: Array.from({ length: n }, () => ['x']) });

test('search results are sorted under plain headings in a fixed order, with counts', () => {
    const sections = organise(
        [group('Writer', 'poet', 1), group('Names', 'male', 2), group('Names', 'female', 1), group('Collection', 'anime', 3), group('Shelf', 'classics', 4)],
        [{ kind: 'Book', title: 'T' }]
    );
    assert.deepEqual(sections.map((s) => [s.id, s.count]), [['mine', 1], ['shelf', 4], ['collection', 3], ['names', 3], ['writer', 1]]);
    assert.equal(sections.find((s) => s.id === 'names').groups.length, 2);
    assert.equal(sections[0].items.length, 1);
});

test('headings with nothing under them are left out', () => {
    assert.deepEqual(organise([], []), []);
    assert.deepEqual(organise([group('Names', 'male', 1)], []).map((s) => s.id), ['names']);
});

test('a note is shown as a short piece around the match', () => {
    const text = 'A long long time ago '.repeat(10) + 'the dragon appeared ' + 'and then nothing happened. '.repeat(10);
    const out = snippet(text, 'DRAGON');
    assert.ok(out.includes('the dragon appeared'));
    assert.ok(out.startsWith('…') && out.endsWith('…'));
    assert.ok(out.length < 200);
    assert.equal(snippet('short note', 'note'), 'short note');
    assert.equal(snippet('no match here', 'zzz'), 'no match here');
    assert.equal(snippet(null, 'x'), '');
});
