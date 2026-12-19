const test = require('node:test');
const assert = require('node:assert/strict');
const { choose, toItems } = require('../lib/roulette');

const items = toItems({
    shows: [{ No: 1, Title: 'Scooby-Doo', Seasons: 2, Year_running: '1969-1970' }, { No: 2, Title: 'Big Bang', Seasons: 12, Year_running: '2007-2019' }],
    movies: [{ No: 1, Title: 'Onward', Num_of_Movies: 1 }, { No: 2, Title: 'Bad Boys', Num_of_Movies: 4 }],
    anime: [{ No: 1, Name: 'Cells at Work!', Japanese: 'Hataraku Saibou', seasons: 2, Type: 'Series' }, { No: 2, Name: 'Perfect Blue', Japanese: 'Pafekuto Buru', seasons: null, Type: 'Movie' }]
});

test('every row becomes an item with a kind, a size and a line of detail', () => {
    assert.equal(items.length, 6);
    assert.deepEqual(items.find((i) => i.key === 'show-2'), { key: 'show-2', kind: 'show', title: 'Big Bang', detail: '12 seasons · 2007-2019', size: 'long' });
    assert.equal(items.find((i) => i.key === 'movie-2').detail, '4 films');
    assert.equal(items.find((i) => i.key === 'anime-2').size, 'short');
    assert.equal(items.find((i) => i.key === 'anime-2').detail, 'Pafekuto Buru · Movie');
});

test('filters by kind and length', () => {
    for (let i = 0; i < 20; i++) {
        assert.equal(choose(items, { kind: 'movie' }).kind, 'movie');
        assert.equal(choose(items, { kind: 'any', length: 'long' }).size, 'long');
    }
    assert.equal(choose(items, { kind: 'show', length: 'medium' }), null);
});

test('it avoids what was just picked, but still answers when nothing else fits', () => {
    for (let i = 0; i < 20; i++) assert.notEqual(choose(items, { kind: 'movie', skip: ['movie-1'] }).key, 'movie-1');
    assert.equal(choose(items, { kind: 'show', length: 'long', skip: ['show-2'] }).key, 'show-2');
});

test('the random number picks the item, and the count it was picked from is reported', () => {
    const first = choose(items, { kind: 'anime' }, () => 0);
    const last = choose(items, { kind: 'anime' }, () => 0.999);
    assert.deepEqual([first.key, last.key, first.fits], ['anime-1', 'anime-2', 2]);
});
