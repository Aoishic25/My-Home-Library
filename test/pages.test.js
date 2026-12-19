const test = require('node:test');
const assert = require('node:assert/strict');
const { bare, findPages } = require('../lib/tracker/pages');

const reply = (docs) => async () => ({ ok: true, json: async () => ({ docs }) });
const book = { title: 'One Hundred Years of Solitude (Harper Perennial Modern Classics) by Gabriel Garcia Marquez(2015-09-04)', author: 'Gabriel García Márquez', isbn: null };

test('a cluttered Goodreads title is searched by its plain name', () => {
    assert.equal(bare(book.title), 'One Hundred Years of Solitude');
    assert.equal(bare('Stand by Me'), 'Stand by Me');
});

test('only the same title by the same author is accepted', async () => {
    const good = { title: 'One Hundred Years of Solitude', author_name: ['Gabriel Garcia Marquez'], number_of_pages_median: 440 };
    assert.equal(await findPages(book, reply([{ ...good, title: 'A Study Guide', number_of_pages_median: 30 }, good]), ''), 440);
    assert.equal(await findPages(book, reply([{ ...good, author_name: ['Someone Else'] }]), ''), 0);
    assert.equal(await findPages(book, async () => { throw new Error('offline'); }, ''), null);
});
