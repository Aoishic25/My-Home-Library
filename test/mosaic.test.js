const test = require('node:test');
const assert = require('node:assert/strict');
const { LEGEND, cleanExtras, daysBucket, monthBucket, pageBucket, square, tally } = require('../lib/tracker/mosaic');
const { GENRES, shelfGenre } = require('../lib/tracker/genres');

test('pages fall into the eleven bands of the sheet', () => {
    assert.equal(pageBucket(80), 0);
    assert.equal(pageBucket(100), 1);
    assert.equal(pageBucket(352), 3);
    assert.equal(pageBucket(999), 9);
    assert.equal(pageBucket(1000), 10);
    assert.equal(pageBucket(2400), 10);
    assert.equal(pageBucket(null), null);
});

test('days fall into ranges, and finishing the same day counts as 1', () => {
    const after = (days) => daysBucket('2026-01-01', new Date(Date.UTC(2026, 0, 1 + days)).toISOString().slice(0, 10));
    assert.deepEqual([0, 1, 3, 4, 7, 8, 14, 15, 21, 22, 30, 31, 60, 61, 400].map(after), [0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
    assert.equal(daysBucket('2026-03-05', '2026-03-01'), null); // started after it was finished
    assert.equal(daysBucket(null, '2026-03-01'), null);
});

test('month is read from the finish date', () => {
    assert.equal(monthBucket('2026-11-04'), 10);
    assert.equal(monthBucket(null), null);
});

test('every part of the legend has a colour for each of its choices', () => {
    assert.deepEqual(LEGEND.map((p) => [p.labels.length, p.colours.length]), [[49, 49], [11, 11], [12, 12], [7, 7]]);
    for (const part of LEGEND) for (const c of part.colours) assert.match(c, /^#[0-9a-f]{6}$/);
});

test('a square uses your genre over the shelf, and leaves unknown triangles empty', () => {
    const base = { id: 1, title: 'T', author: 'A', pages: 352, dateRead: '2026-07-28', started: null, finishedSet: true };
    assert.deepEqual(square({ ...base, genre: 'Fantasy', shelves: 'romance' }).cells, [GENRES.indexOf('Fantasy'), 3, 6, null]);
    assert.equal(square({ ...base, genre: null, shelves: 'read\u001fromance' }).cells[0], GENRES.indexOf('Romance'));
    assert.equal(square({ ...base, genre: null, shelves: 'read\u001ftbr' }).cells[0], null);
    assert.equal(square({ ...base, genre: null, shelves: null }).cells[0], null);
    assert.equal(square({ ...base, started: '2026-07-20' }).cells[3], 2);
});

test('tally counts each choice', () => {
    const sq = (cells) => ({ cells });
    const counts = tally([sq([0, 3, 6, null]), sq([0, 4, 6, 2])]);
    assert.equal(counts[0][0], 2);
    assert.equal(counts[2][6], 2);
    assert.equal(counts[3].reduce((a, b) => a + b, 0), 1);
});

test('what you type for a book is checked', () => {
    assert.deepEqual(cleanExtras({ genre: 'Science Fiction', started: '2026-02-03' }), { genre: 'Science Fiction', started: '2026-02-03', finished: null });
    assert.deepEqual(cleanExtras({ genre: '', started: '' }), { genre: null, started: null, finished: null });
    assert.throws(() => cleanExtras({ genre: 'Cooking' }), /genres/);
    assert.throws(() => cleanExtras({ started: '3 Feb' }), /real date/);
});



test('with no ISBN, Hardcover is searched by title and only an agreeing hit is used', async () => {
    const { fetchGenresByTitle, lookUpGenres } = require('../lib/tracker/hardcover');
    const doc = (title, authors, genres, users) => ({ title, author_names: authors, genres, users_count: users });
    const reply = (docs) => async () => ({ ok: true, json: async () => ({ data: { search: { results: { hits: docs.map((document) => ({ document })) } } } }) });
    const hits = [doc('A Crown of Stories: Beloved Writer Toni Morrison', ['Carole Weatherford'], ['Biography'], 9),
        doc('Beloved', ['Toni Morrison'], ['Classics', 'Literary Fiction'], 500), doc('Beloved', ['Someone Else'], ['Romance'], 900)];
    assert.deepEqual(await fetchGenresByTitle('Beloved (Vintage)', 'Toni Morrison', 'tok', reply(hits)), ['Classics', 'Literary Fiction']);
    assert.deepEqual(await fetchGenresByTitle('Beloved', 'Toni Morrison', 'tok', reply([hits[0]])), [], 'a different book is not accepted');
    const popularButEmpty = [doc('Beloved', ['Toni Morrison'], [], 900), doc('Beloved', ['Toni Morrison'], ['Classics'], 5)];
    assert.deepEqual(await fetchGenresByTitle('Beloved', 'Toni Morrison', 'tok', reply(popularButEmpty)), ['Classics'], 'an entry with genres beats a more read empty one');
    assert.deepEqual(await fetchGenresByTitle('Beloved', '', 'tok', reply(hits)), [], 'no author: not asked');
    assert.equal(await fetchGenresByTitle('Beloved', 'Toni Morrison', '', reply(hits)), null);
    assert.equal(await fetchGenresByTitle('Beloved', 'Toni Morrison', 'tok', async () => { throw new Error('offline'); }), null);
    // an ISBN Hardcover does not know falls back to the title; one it does know does not
    const both = async (url, opts) => (JSON.parse(opts.body).variables.isbn
        ? { ok: true, json: async () => ({ data: { editions: [] } }) }
        : reply(hits)());
    assert.deepEqual(await lookUpGenres({ isbn: '9780141439518', title: 'Beloved', author: 'Toni Morrison' }, 'tok', both), ['Classics', 'Literary Fiction']);
    assert.deepEqual(await lookUpGenres({ isbn: '', title: 'Beloved', author: 'Toni Morrison' }, 'tok', both), ['Classics', 'Literary Fiction']);
});


test('the Days triangle counts only between dates you set yourself', () => {
    const base = { id: 1, title: 'T', author: 'A', pages: 300, dateRead: '2026-03-20', started: '2026-03-15' };
    const mine = square({ ...base, finishedSet: 1 });
    assert.deepEqual([mine.ended, mine.cells[3]], ['2026-03-20', 1]);
    const goodreadsOnly = square({ ...base, finishedSet: 0 });
    assert.deepEqual([goodreadsOnly.ended, goodreadsOnly.cells[3], goodreadsOnly.cells[2]], [null, null, 2]);
});

test('the genre list is the Goodreads one, and shelves named like a genre count', () => {
    assert.equal(GENRES.length, 49);
    assert.equal(new Set(GENRES).size, 49);
    for (const g of ['Classics', 'Historical Fiction', 'History', 'Nonfiction', 'Young Adult', "Children's"]) assert.ok(GENRES.includes(g), g);
    assert.equal(shelfGenre(['read', 'sci-fi']), 'Science Fiction');
    assert.equal(shelfGenre(['historical-fiction']), 'Historical Fiction');
    assert.equal(shelfGenre(['childrens']), "Children's");
    assert.equal(shelfGenre(['indian-literature']), 'Indian Literature');
    assert.equal(shelfGenre(['young-adult', 'fantasy']), 'Young Adult');
    assert.equal(shelfGenre(['read', 'tbr', 'currently-reading']), null);
});

test('Hardcover genres: most voted first, mapped to Goodreads genres, and a failed ask is retried later', async () => {
    const { fetchGenres, genreNames, toGenre } = require('../lib/tracker/hardcover');
    const tags = { Genre: [{ tag: 'Mystery', count: 5 }, { tag: 'Epic Fantasy', count: 90 }], Mood: [{ tag: 'Dark', count: 3 }] };
    assert.deepEqual(genreNames(tags), ['Epic Fantasy', 'Mystery']);
    assert.deepEqual(genreNames(JSON.stringify(tags)), ['Epic Fantasy', 'Mystery']);
    assert.deepEqual(genreNames(null), []);
    const cases = [[['Epic Fantasy', 'Mystery'], 'Fantasy'], [['Classics', 'Literary Fiction'], 'Classics'], [['Historical Fiction'], 'Historical Fiction'],
        [['History', ' Medieval', 'War'], 'History'], [['Science fiction'], 'Science Fiction'], [['Non-fiction'], 'Nonfiction'],
        [['Fiction', 'Fantasy'], 'Fantasy'], [['Literary Fiction'], 'Literary Fiction'], [['greek mythology', 'Fantasy'], 'Greek Mythology'], [['Mythology'], 'Mythology'], [['Romantasy'], 'Romantasy'], [['Religion'], 'Religion'], [['Heartwarming'], null], [[], null]];
    for (const [names, genre] of cases) assert.equal(toGenre(names), genre, names.join());

    let sent;
    const ok = async (url, opts) => { sent = { url, opts }; return { ok: true, json: async () => ({ data: { editions: [{ book: { cached_tags: tags } }] } }) }; };
    assert.deepEqual(await fetchGenres('978-0-441-17271-9', 'abc', ok), ['Epic Fantasy', 'Mystery']);
    assert.equal(sent.opts.headers.Authorization, 'Bearer abc');
    assert.deepEqual(JSON.parse(sent.opts.body).variables, { isbn: '9780441172719' });
    assert.equal(await fetchGenres('9780441172719', '', ok), null, 'no token: not asked');
    assert.deepEqual(await fetchGenres('0441172717x', 'abc', ok), [], 'not an ISBN-13: not asked');
    assert.equal(await fetchGenres('9780441172719', 'abc', async () => { throw new Error('offline'); }), null);
    assert.equal(await fetchGenres('9780441172719', 'abc', async () => ({ ok: false })), null);
});

test('the summary names the top genre, pages, and the fastest and longest reads', () => {
    const { highlights } = require('../lib/tracker/mosaic');
    const sq = (title, genre, pages, started, ended) => ({ title, genre, pages, started, ended });
    assert.deepEqual(highlights([sq('A', 'Fantasy', 1000, '2026-01-01', '2026-01-01'), sq('B', 'Fantasy', 200, '2026-02-01', '2026-02-11'), sq('C', 'Poetry', null, null, null)]),
        [['Top genre', 'Fantasy, 2 books'], ['Pages read', '1,200'], ['Fastest read', 'A, 1 day'], ['Longest read', 'B, 10 days']]);
    assert.deepEqual(highlights([]), []);
});
