// Unit tests for the Goodreads export reader and title matching. No database.
const test = require('node:test');
const assert = require('node:assert/strict');
const { ImportError, parseCsv, parseExport } = require('../lib/tracker/goodreads');
const { normalise } = require('../lib/tracker/match');

const HEADER = 'Book Id,Title,Author,ISBN,ISBN13,My Rating,Average Rating,Number of Pages,Date Read,Date Added,Bookshelves,Exclusive Shelf';
const csv = (...rows) => [HEADER, ...rows].join('\n') + '\n';

test('parseCsv handles quotes, commas, line breaks, CRLF and a byte order mark', () => {
    assert.deepEqual(parseCsv('﻿a,b\r\n"x, ""y""","two\nlines"\r\n,\r\n'),
        [['a', 'b'], ['x, "y"', 'two\nlines'], ['', '']]);
});

test('parseCsv rejects a file cut off inside a field', () => {
    assert.throws(() => parseCsv('a,b\n1,"half'), ImportError);
});

test('parseExport reads the book details', () => {
    const [book] = parseExport(csv('7,"Circe","Madeline   Miller","=""0316556343""","=""9780316556347""",5,4.23,393,2024/03/05,2024/01/02,"favorites, myth",read'));
    assert.deepEqual(book, {
        goodreadsId: '7', title: 'Circe', author: 'Madeline Miller', isbn: '9780316556347', pages: 393,
        coverUrl: 'https://covers.openlibrary.org/b/isbn/9780316556347-M.jpg?default=false',
        myRating: 5, avgRating: 4.23, dateRead: '2024-03-05', dateAdded: '2024-01-02',
        status: 'read', shelves: ['read', 'favorites', 'myth']
    });
});

test('parseExport treats blank values as missing', () => {
    const [book] = parseExport(csv('1,T,A,"=""""","=""""",0,,,,,to-read,to-read'));
    for (const key of ['isbn', 'coverUrl', 'pages', 'myRating', 'avgRating', 'dateRead', 'dateAdded']) {
        assert.equal(book[key], null, key);
    }
    assert.deepEqual(book.shelves, ['to-read']);
});

test('parseExport rejects other files', () => {
    for (const bad of ['', 'name,age\nBo,3\n', '<html></html>']) {
        assert.throws(() => parseExport(bad), ImportError);
    }
});

test('normalise ignores series notes, subtitles, articles and punctuation', () => {
    assert.equal(normalise('The Hobbit (Middle-earth, #0)'), normalise('hobbit'));
    assert.equal(normalise('Circe: A Novel'), 'circe');
    assert.equal(normalise('Pride & Prejudice'), normalise('Pride and Prejudice'));
});
