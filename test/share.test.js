const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanAdd, parseShared } = require('../lib/share');

test('an AniList link is read as an anime or manga with its title', () => {
    const a = parseShared({ url: 'https://anilist.co/anime/21/One-Piece' });
    assert.deepEqual([a.kind, a.title], ['anime', 'One Piece']);
    const m = parseShared({ text: 'Berserk https://anilist.co/manga/30002/Berserk/' });
    assert.deepEqual([m.kind, m.title], ['manga', 'Berserk']);
});

test('shared text becomes a title, with "by" giving a book author', () => {
    const b = parseShared({ text: 'Piranesi by Susanna Clarke' });
    assert.deepEqual([b.kind, b.title, b.author], ['book', 'Piranesi', 'Susanna Clarke']);
    const g = parseShared({ title: 'The Hobbit', url: 'https://www.goodreads.com/book/show/5907' });
    assert.deepEqual([g.kind, g.title], ['book', 'The Hobbit']);
    assert.equal(parseShared({ url: 'https://www.imdb.com/title/tt1', title: 'Up' }).kind, 'movie');
});

test('nothing shared, or an odd link, is not an error', () => {
    assert.deepEqual(parseShared(), { title: '', author: '', link: '', kind: '' });
    assert.equal(parseShared({ url: 'javascript:alert(1)', title: 'x' }).link, '');
});

test('cleanAdd checks what it is told to add', () => {
    assert.throws(() => cleanAdd({ kind: 'cd', title: 'x' }), /where/);
    assert.throws(() => cleanAdd({ kind: 'movie', title: '  ' }), /title/);
    assert.throws(() => cleanAdd({ kind: 'book', title: 'Dune' }), /author/);
    assert.deepEqual(cleanAdd({ kind: 'anime', title: '  Cells   at Work ', count: '2', link: 'https://x.test/a' }), { kind: 'anime', title: 'Cells at Work', author: '', link: 'https://x.test/a', count: 2 });
    assert.equal(cleanAdd({ kind: 'movie', title: 'a', count: '-4' }).count, 1);
});
