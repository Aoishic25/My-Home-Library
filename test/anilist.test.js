const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanUser, createAniList } = require('../lib/anilist');
const { choose, fromAniList } = require('../lib/roulette');

const media = (id, extra) => ({ id, title: { english: null, romaji: `R${id}` }, format: 'TV', episodes: null, chapters: null, volumes: null, ...extra });

test('a username or a profile address is accepted', () => {
    assert.equal(cleanUser(' Some_One '), 'Some_One');
    assert.equal(cleanUser('https://anilist.co/user/Some_One/animelist'), 'Some_One');
    assert.equal(cleanUser('https://anilist.co/home'), '');
    assert.equal(cleanUser('a b'), '');
});

test('the Planning lists are asked for once, without repeats, and a missing user is said plainly', async () => {
    const asked = [];
    const get = async (url, opts) => {
        const { variables } = JSON.parse(opts.body);
        asked.push(variables);
        const entry = { media: media(variables.type === 'ANIME' ? 1 : 2) };
        return { ok: true, status: 200, json: async () => ({ data: { MediaListCollection: { lists: [{ entries: [entry] }, { entries: [entry] }] } } }) };
    };
    const anilist = createAniList(get, () => 0);
    const lists = await anilist.planning('me');
    await anilist.planning('me');
    assert.deepEqual([lists.anime.length, lists.manga.length, asked.length], [1, 1, 2]);
    await assert.rejects(createAniList(async () => ({ ok: false, status: 404 })).planning('nobody'), /no user called/);
    await assert.rejects(createAniList(async () => { throw new Error('offline'); }).planning('me'), /could not be reached/);
});

test('planned anime and manga are sized and can be picked', () => {
    const items = fromAniList({ anime: [media(1, { episodes: 12 }), media(2, { format: 'MOVIE' }), media(3, { episodes: 500 })], manga: [media(4, { volumes: 20 }), media(5, { chapters: 10 }), media(6)] });
    assert.deepEqual(items.map((i) => i.size), ['short', 'short', 'long', 'long', 'short', 'long']);
    assert.equal(items[0].detail, '12 episodes');
    assert.equal(choose(items, { kind: 'manga', length: 'short' }).title, 'R5');
});

test('current lists ask for what you are in the middle of, keep your progress, and are cached apart from Planning', async () => {
    const { createAniList } = require('../lib/anilist');
    const asked = [];
    const get = async (url, options) => {
        const { variables } = JSON.parse(options.body);
        asked.push(variables.status.join());
        return { ok: true, status: 200, json: async () => ({ data: { MediaListCollection: { lists: [{ entries: [{ progress: 7, media: { id: 1, title: { romaji: 'A' }, episodes: 12 } }] }] } } }) };
    };
    const anilist = createAniList(get);
    const now = await anilist.current('someone');
    assert.equal(now.anime[0].progress, 7);
    await anilist.planning('someone');
    await anilist.current('someone');
    assert.deepEqual(asked, ['CURRENT,REPEATING', 'CURRENT,REPEATING', 'PLANNING', 'PLANNING']);
});
