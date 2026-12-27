const test = require('node:test');
const assert = require('node:assert/strict');
const { label, missingBoxes } = require('../lib/labels');

test('tables and columns get plain names', () => {
    assert.equal(label('ancientegypt'), 'Ancient Egypt');
    assert.equal(label('E_Writer'), 'Writer');
    assert.equal(label('Bname'), 'Title');
    assert.equal(label('Writer'), 'Writer');
    assert.equal(label('Year_running'), 'Years');
    assert.equal(label('seasons'), 'Seasons');
    assert.equal(label('my_new_list'), 'My new list');
});

test('it names every box that still needs filling in', () => {
    const columns = [{ name: 'Title', isRequired: true }, { name: 'Sr_Writer', isRequired: true }, { name: 'Num_of_Books', isRequired: false }];
    assert.equal(missingBoxes(columns, { Title: null, Sr_Writer: null }), 'Please fill in Title and Writer.');
    assert.equal(missingBoxes(columns, { Title: 'x' }), 'Please fill in Writer.');
    assert.equal(missingBoxes(columns, { Title: 'x', Sr_Writer: 'y' }), '');
});
