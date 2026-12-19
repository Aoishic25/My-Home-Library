const test = require('node:test');
const assert = require('node:assert/strict');
const { LEGEND, cleanExtras, daysBucket, monthBucket, pageBucket, square, tally } = require('../lib/tracker/mosaic');
const { GENRES, fetchCategories, guessGenre } = require('../lib/tracker/genres');

test('pages fall into the eleven bands of the sheet', () => {
    assert.equal(pageBucket(80), 0);
    assert.equal(pageBucket(100), 1);
    assert.equal(pageBucket(352), 3);
    assert.equal(pageBucket(999), 9);
    assert.equal(pageBucket(1000), 10);
    assert.equal(pageBucket(2400), 10);
    assert.equal(pageBucket(null), null);
});

test('days: finishing the same day is 1, and 14 or more is the last band', () => {
    assert.equal(daysBucket('2026-03-01', '2026-03-01'), 0);
    assert.equal(daysBucket('2026-03-01', '2026-03-04'), 2);
    assert.equal(daysBucket('2026-03-01', '2026-03-14'), 12);
    assert.equal(daysBucket('2026-01-01', '2026-06-01'), 13);
    assert.equal(daysBucket('2026-03-05', '2026-03-01'), null); // started after it was finished
    assert.equal(daysBucket(null, '2026-03-01'), null);
});

test('month is read from the finish date', () => {
    assert.equal(monthBucket('2026-11-04'), 10);
    assert.equal(monthBucket(null), null);
});

test('every part of the legend has a colour for each of its choices', () => {
    assert.deepEqual(LEGEND.map((p) => [p.labels.length, p.colours.length]), [[12, 12], [11, 11], [12, 12], [14, 14]]);
    for (const part of LEGEND) for (const c of part.colours) assert.match(c, /^#[0-9a-f]{6}$/);
});

test('a square uses your genre over the guess, and leaves unknown triangles empty', () => {
    const base = { id: 1, title: 'T', author: 'A', pages: 352, dateRead: '2026-07-28', started: null };
    assert.deepEqual(square({ ...base, genre: 'Fantasy', genreGuess: 'Romance' }).cells, [3, 3, 6, null]);
    assert.equal(square({ ...base, genre: null, genreGuess: 'Romance' }).cells[0], 0);
    assert.equal(square({ ...base, genre: null, genreGuess: null }).cells[0], null);
    assert.equal(square({ ...base, started: '2026-07-20' }).cells[3], 7);
});

test('tally counts each choice', () => {
    const sq = (cells) => ({ cells });
    const counts = tally([sq([0, 3, 6, null]), sq([0, 4, 6, 2])]);
    assert.equal(counts[0][0], 2);
    assert.equal(counts[2][6], 2);
    assert.equal(counts[3].reduce((a, b) => a + b, 0), 1);
});

test('what you type for a book is checked', () => {
    assert.deepEqual(cleanExtras({ genre: 'Sci Fi', started: '2026-02-03' }), { genre: 'Sci Fi', started: '2026-02-03' });
    assert.deepEqual(cleanExtras({ genre: '', started: '' }), { genre: null, started: null });
    assert.throws(() => cleanExtras({ genre: 'Cooking' }), /genres/);
    assert.throws(() => cleanExtras({ started: '3 Feb' }), /real date/);
});

test('genres are guessed from catalogue categories', () => {
    assert.equal(guessGenre(['Fiction / Fantasy / Epic']), 'Fantasy');
    assert.equal(guessGenre(['Fiction / Historical / General']), 'Historical');
    assert.equal(guessGenre(['Fiction / Thrillers / Suspense']), 'Thriller');
    assert.equal(guessGenre(['Biography & Autobiography / Personal Memoirs']), 'Memoir');
    assert.equal(guessGenre(['Fiction / Science Fiction / Space Opera']), 'Sci Fi');
    assert.equal(guessGenre(['Fiction / Romance / Contemporary']), 'Romance');
    assert.equal(guessGenre(['Fiction / Literary']), 'Contemporary');
    assert.equal(guessGenre(['Cooking']), 'Other');
    assert.equal(guessGenre([]), null);
    for (const g of ['Romance', 'Thriller', 'Horror']) assert.ok(GENRES.includes(g));
});

test('only the ISBN is sent to the catalogue, and a failed lookup is retried later', async () => {
    let asked;
    const ok = async (url) => { asked = url; return { ok: true, json: async () => ({ 'ISBN:9780441172719': { subjects: [{ name: 'Fiction' }, { name: 'Science fiction' }] } }) }; };
    assert.deepEqual(await fetchCategories('9780441172719', ok), ['Fiction', 'Science fiction']);
    assert.match(asked, /bibkeys=ISBN:9780441172719&/);
    assert.deepEqual(await fetchCategories('9780441172719', async () => ({ ok: true, json: async () => ({}) })), []);
    assert.equal(await fetchCategories('9780441172719', async () => { throw new Error('offline'); }), null);
    assert.equal(await fetchCategories('9780441172719', async () => ({ ok: false })), null);
    assert.deepEqual(await fetchCategories('not-an-isbn', ok), []);
});

test('Open Library subjects map to a genre', () => {
    assert.equal(guessGenre(['Dune (Imaginary place)', 'Fiction', 'Science fiction', 'American literature']), 'Sci Fi');
    assert.equal(guessGenre(['epic fiction', 'quests', 'heroes and heroines']), 'Fantasy');
});
