const test = require('node:test');
const assert = require('node:assert/strict');
const { coverFor } = require('../lib/tracker/scan');
const { findIsbn } = require('../lib/tracker/pages');

const books = [
    { title: 'Sabriel (Abhorsen, #1)', author: 'Garth Nix', cover: 'sabriel' },
    { title: 'Nevernight (The Nevernight Chronicle, #1)', author: 'Jay Kristoff', cover: 'nevernight' },
    { title: 'The Poppy War (The Poppy War, #1)', author: 'R.F. Kuang', cover: 'poppy' }
];

test('a wished series borrows the cover of a book you have from it', () => {
    assert.equal(coverFor({ title: 'The Nevernight Chronicle (3 book series)', author: 'Jay Kristoff' }, books), 'nevernight');
    assert.equal(coverFor({ title: 'The Poppy War (3 book series)', author: 'R.F. Kuang' }, books), 'poppy');
    assert.equal(coverFor({ title: 'Old Kingdom (5 book series)', author: 'Garth Nix' }, books), 'sabriel');
    assert.equal(coverFor({ title: 'Anything', author: 'Someone Else' }, books), null);
});

test('an ISBN is taken only from the same title by the same author', async () => {
    const reply = (docs) => async () => ({ ok: true, json: async () => ({ docs }) });
    const book = { title: 'Sabriel (Abhorsen, #1)', author: 'Garth Nix' };
    const doc = { title: 'Sabriel', author_name: ['Garth Nix'], isbn: ['9782070000005', '9780064471831'] };
    assert.equal(await findIsbn(book, reply([doc])), '9780064471831');
    assert.equal(await findIsbn(book, reply([{ ...doc, author_name: ['Other'] }])), '');
});
