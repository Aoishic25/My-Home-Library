const test = require('node:test');
const assert = require('node:assert/strict');
const { label } = require('../lib/labels');

test('tables and columns get plain names', () => {
    assert.equal(label('ancientegypt'), 'Ancient Egypt');
    assert.equal(label('E_Writer'), 'Writer');
    assert.equal(label('Bname'), 'Title');
    assert.equal(label('Writer'), 'Writer');
    assert.equal(label('Year_running'), 'Years');
    assert.equal(label('seasons'), 'Seasons');
    assert.equal(label('my_new_list'), 'My new list');
});
