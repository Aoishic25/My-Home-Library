const test = require('node:test');
const assert = require('node:assert/strict');
const { fromSearch } = require('../lib/tracker/shelves');

test('searching all books looks at title and author, with wildcards taken literally', () => {
    const { from, params } = fromSearch(null, '100%');
    assert.match(from, /WHERE \(b\.title LIKE \? OR b\.author LIKE \?\)$/);
    assert.deepEqual(params, ['%100\\%%', '%100\\%%']);
});

test('searching a shelf keeps the shelf, and a smart shelf keeps its rules', () => {
    assert.match(fromSearch({ id: 3, kind: 'custom' }, 'dune').from, /sb\.shelf_id = \? WHERE /);
    const smart = fromSearch({ kind: 'smart', rule_status: 'read' }, 'dune');
    assert.match(smart.from, /WHERE b\.status = \? AND \(b\.title/);
    assert.deepEqual(smart.params, ['read', '%dune%', '%dune%']);
});
