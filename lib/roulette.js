// "What should I watch tonight?": picks one title at random from the watchlist and the anime list
const express = require('express');

const KINDS = ['any', 'show', 'movie', 'anime'];
const LENGTHS = ['any', 'short', 'medium', 'long'];
const NAMES = { show: 'Cartoon / show', movie: 'Movie', anime: 'Anime' };

const seasons = (n) => `${n} season${n === 1 ? '' : 's'}`;
const sizeBySeasons = (n) => (n <= 1 ? 'short' : n <= 3 ? 'medium' : 'long');

// Every row from the three tables as one kind of thing, with a size to filter by
function toItems({ shows = [], movies = [], anime = [] }) {
    return [
        ...shows.map((r) => ({ key: `show-${r.No}`, kind: 'show', title: r.Title, detail: `${seasons(r.Seasons)}${r.Year_running ? ` · ${r.Year_running}` : ''}`, size: r.Seasons <= 2 ? 'short' : r.Seasons <= 5 ? 'medium' : 'long' })),
        ...movies.map((r) => ({ key: `movie-${r.No}`, kind: 'movie', title: r.Title, detail: r.Num_of_Movies > 1 ? `${r.Num_of_Movies} films` : '1 film', size: r.Num_of_Movies <= 1 ? 'short' : r.Num_of_Movies <= 3 ? 'medium' : 'long' })),
        ...anime.map((r) => {
            const n = r.seasons || 1;
            return { key: `anime-${r.No}`, kind: 'anime', title: r.Name, detail: [r.Japanese, /movie/i.test(r.Type) ? 'Movie' : seasons(n)].filter(Boolean).join(' · '), size: /movie/i.test(r.Type) ? 'short' : sizeBySeasons(n) };
        })
    ];
}

// One of the items that fit, not one of the `skip` keys unless nothing else fits; null if none fit at all
function choose(items, { kind = 'any', length = 'any', skip = [] } = {}, random = Math.random) {
    const fits = items.filter((i) => (kind === 'any' || i.kind === kind) && (length === 'any' || i.size === length));
    const fresh = fits.filter((i) => !skip.includes(i.key));
    const pool = fresh.length ? fresh : fits;
    return pool.length ? { ...pool[Math.floor(random() * pool.length)], fits: fits.length } : null;
}

function createRouletteRouter({ db }) {
    const router = express.Router();

    router.get('/watchlist/roulette', async (req, res) => {
        try {
            const kind = KINDS.includes(req.query.kind) ? req.query.kind : 'any';
            const length = LENGTHS.includes(req.query.length) ? req.query.length : 'any';
            const skip = String(req.query.skip || '').split(',').filter((k) => /^(show|movie|anime)-\d{1,10}$/.test(k)).slice(0, 20);
            const [[shows], [movies], [anime]] = await Promise.all([
                db.query('SELECT * FROM Collection.Shows'), db.query('SELECT * FROM Collection.Movies'), db.query('SELECT * FROM Collection.Anime')]);
            const pick = choose(toItems({ shows, movies, anime }), { kind, length, skip });
            res.json(pick ? { ...pick, label: NAMES[pick.kind] } : { none: true });
        } catch (err) {
            console.error('Error picking something to watch:', err);
            res.status(500).json({ error: 'Could not pick something. See the app log.' });
        }
    });

    return router;
}

module.exports = { choose, createRouletteRouter, toItems };
