// Unit tests for shelf names, smart shelf rules and the queries built from them.
const test = require('node:test');
const assert = require('node:assert/strict');
const { ShelfError, cleanName, cleanRules, fromShelf, describeRules } = require('../lib/tracker/shelves');

test('cleanName tidies spaces and rejects empty or long names', () => {
    assert.equal(cleanName('  Beach   reads '), 'Beach reads');
    for (const bad of ['', '   ', undefined, ['a'], 'x'.repeat(101)]) {
        assert.throws(() => cleanName(bad), ShelfError);
    }
});

test('cleanRules keeps only known values', () => {
    assert.deepEqual(cleanRules({ status: 'to-read', tag: ' myth ', rating: '4', owned: '1' }),
        { rule_status: 'to-read', rule_tag: 'myth', rule_rating: 4, rule_owned: 1 });
    assert.deepEqual(cleanRules({ status: 'DROP TABLE', rating: '9', owned: '1' }),
        { rule_status: null, rule_tag: null, rule_rating: null, rule_owned: 1 });
});

test('cleanRules needs at least one condition', () => {
    assert.throws(() => cleanRules({ status: '', tag: '', rating: '' }), ShelfError);
});

test('fromShelf passes every value as a parameter', () => {
    const { from, params } = fromShelf({ kind: 'smart', rule_status: 'read', rule_rating: 5, rule_tag: "o'brien", rule_owned: 1 });
    assert.deepEqual(params, ['read', 5, "o'brien"]);
    assert.ok(!from.includes("o'brien"));
    assert.ok(from.includes('b.library_table IS NOT NULL'));
});

test('a smart shelf with no rules matches nothing', () => {
    assert.match(fromShelf({ kind: 'smart' }).from, /WHERE FALSE$/);
});

test('custom shelves are read through their memberships', () => {
    assert.deepEqual(fromShelf({ kind: 'custom', id: 3 }).params, [3]);
    assert.deepEqual(fromShelf(null).params, []);
});

test('describeRules summarises a smart shelf', () => {
    assert.equal(describeRules({ rule_status: 'read', rule_tag: 'myth', rule_rating: 4, rule_owned: 1 }),
        'read, tagged myth, rated 4+, in library');
});

test('books can be sorted as chosen, and nothing else reaches the query', () => {
    const { cleanSort, orderBy } = require('../lib/tracker/shelves');
    assert.deepEqual(cleanSort('author'), { sort: 'author', order: 'asc' });
    assert.deepEqual(cleanSort('pages', 'asc'), { sort: 'pages', order: 'asc' });
    for (const bad of ['b.title; DROP TABLE x', 'constructor', '', undefined]) assert.deepEqual(cleanSort(bad, 'desc'), { sort: '', order: '' });
    assert.equal(orderBy(null, { sort: 'title', order: 'sideways' }), '(b.title) IS NULL, b.title ASC, b.date_added DESC, b.id');
    assert.equal(orderBy({ kind: 'custom', name: 'read' }), 'b.date_added DESC, b.id');
    assert.match(orderBy({ kind: 'goodreads', name: 'read' }), /date_read\) DESC/);
});
