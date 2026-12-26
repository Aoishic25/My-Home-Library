// "What should I watch or read next?": picks one anime or manga at random, from your AniList
// Planning lists once your username is saved (from the library's own lists until then).
const express = require('express');
const { AniListError, cleanUser, createAniList } = require('./anilist');

const KINDS = ['any', 'anime', 'manga'];
const LENGTHS = ['any', 'short', 'medium', 'long'];
const NAMES = { show: 'Cartoon / show', movie: 'Movie', anime: 'Anime', manga: 'Manga' };

const seasons = (n) => `${n} season${n === 1 ? '' : 's'}`;
const sizeBySeasons = (n) => (n <= 1 ? 'short' : n <= 3 ? 'medium' : 'long');
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const bySize = (n, short, medium) => (n <= short ? 'short' : n <= medium ? 'medium' : 'long');
const title = (m) => m.title.english || m.title.romaji;
const romaji = (m) => (m.title.english && m.title.romaji !== m.title.english ? m.title.romaji : '');

// AniList entries as the same kind of thing
function fromAniList({ anime = [], manga = [] }) {
    return [
        ...anime.map((m) => ({ key: `anime-${m.id}`, kind: 'anime', title: title(m),
            detail: [romaji(m), m.format === 'MOVIE' ? 'Movie' : m.episodes ? count(m.episodes, 'episode') : 'still airing'].filter(Boolean).join(' · '),
            size: m.format === 'MOVIE' ? 'short' : m.episodes ? bySize(m.episodes, 13, 26) : 'long' })),
        ...manga.map((m) => ({ key: `manga-${m.id}`, kind: 'manga', title: title(m),
            detail: [romaji(m), m.volumes ? count(m.volumes, 'volume') : m.chapters ? count(m.chapters, 'chapter') : 'still running'].filter(Boolean).join(' · '),
            size: m.volumes ? bySize(m.volumes, 3, 10) : m.chapters ? bySize(m.chapters, 30, 100) : 'long' }))
    ];
}

// Every row from the three tables as one kind of thing, with a size to filter by
function toItems({ shows = [], movies = [], anime = [], manga = [] }) {
    return [
        ...shows.map((r) => ({ key: `show-${r.No}`, kind: 'show', title: r.Title, detail: `${seasons(r.Seasons)}${r.Year_running ? ` · ${r.Year_running}` : ''}`, size: r.Seasons <= 2 ? 'short' : r.Seasons <= 5 ? 'medium' : 'long' })),
        ...movies.map((r) => ({ key: `movie-${r.No}`, kind: 'movie', title: r.Title, detail: r.Num_of_Movies > 1 ? `${r.Num_of_Movies} films` : '1 film', size: r.Num_of_Movies <= 1 ? 'short' : r.Num_of_Movies <= 3 ? 'medium' : 'long' })),
        ...anime.map((r) => {
            const n = r.seasons || 1;
            return { key: `anime-${r.No}`, kind: 'anime', title: r.Name, detail: [r.Japanese, /movie/i.test(r.Type) ? 'Movie' : seasons(n)].filter(Boolean).join(' · '), size: /movie/i.test(r.Type) ? 'short' : sizeBySeasons(n) };
        }),
        ...manga.map((r) => ({ key: `manga-${r.No}`, kind: 'manga', title: r.Name, detail: [r.Writer, count(r.Volumes, 'volume')].filter(Boolean).join(' · '), size: bySize(r.Volumes, 3, 10) }))
    ];
}

// One of the items that fit, not one of the `skip` keys unless nothing else fits; null if none fit at all
function choose(items, { kind = 'any', length = 'any', skip = [] } = {}, random = Math.random) {
    const fits = items.filter((i) => (kind === 'any' || i.kind === kind) && (length === 'any' || i.size === length));
    const fresh = fits.filter((i) => !skip.includes(i.key));
    const pool = fresh.length ? fresh : fits;
    return pool.length ? { ...pool[Math.floor(random() * pool.length)], fits: fits.length } : null;
}

function createRouletteRouter({ db, store, anilist = createAniList() }) {
    const router = express.Router();
    const fail = (res, err, fallback) => {
        const known = err instanceof AniListError;
        if (!known) console.error('Error picking something:', err);
        res.status(known ? 400 : 500).json({ error: known ? err.message : fallback });
    };

    router.get('/watchlist/roulette', async (req, res) => {
        try {
            const kind = KINDS.includes(req.query.kind) ? req.query.kind : 'any';
            const length = LENGTHS.includes(req.query.length) ? req.query.length : 'any';
            const skip = String(req.query.skip || '').split(',').filter((k) => /^(anime|manga)-\d{1,10}$/.test(k)).slice(0, 20);
            const user = await store.setting('anilist_user');
            const planned = user ? fromAniList(await anilist.planning(user)) : null;
            let items = planned;
            if (!items) {
                const [[anime], [manga]] = await Promise.all([db.query('SELECT * FROM Collection.Anime'), db.query('SELECT * FROM Collection.Manga')]);
                items = toItems({ anime, manga });
            }
            const pick = choose(items, { kind, length, skip });
            res.json(pick ? { ...pick, label: NAMES[pick.kind] } : { none: true });
        } catch (err) {
            fail(res, err, 'Could not pick something. See the app log.');
        }
    });

    // What you are part way through, with how far you have got
    router.get('/watchlist/anilist/current', async (req, res) => {
        try {
            const user = await store.setting('anilist_user');
            if (!user) return res.json({ user: '' });
            const lists = await anilist.current(user);
            const rows = (list, unit, total) => list.map((m) => ({
                title: m.title.english || m.title.romaji || 'Untitled', unit, progress: m.progress, total: m[total] || null
            })).sort((a, b) => a.title.localeCompare(b.title));
            res.json({ user, anime: rows(lists.anime, 'Episode', 'episodes'), manga: rows(lists.manga, 'Chapter', 'chapters') });
        } catch (err) {
            fail(res, err, 'Could not read your AniList lists. See the app log.');
        }
    });

    router.get('/watchlist/anilist', async (req, res) => {
        try {
            res.json({ user: await store.setting('anilist_user') });
        } catch (err) {
            fail(res, err, 'Could not read the setting.');
        }
    });

    // Checked against AniList before it is saved; an empty name goes back to the library's own lists
    router.post('/watchlist/anilist', express.json(), async (req, res) => {
        try {
            const typed = String((req.body || {}).user || '').trim();
            const user = cleanUser(typed);
            if (typed && !user) throw new AniListError('That is not an AniList username.');
            const lists = user ? await anilist.planning(user) : null;
            await store.saveSetting('anilist_user', user);
            res.json({ user, anime: lists ? lists.anime.length : 0, manga: lists ? lists.manga.length : 0 });
        } catch (err) {
            fail(res, err, 'Could not save that. See the app log.');
        }
    });

    return router;
}

module.exports = { choose, createRouletteRouter, fromAniList, toItems };
