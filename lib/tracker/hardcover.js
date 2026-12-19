// Genres from Hardcover (hardcover.app), whose readers vote on each book's genres much as Goodreads does.
// Needs your own free Hardcover token in HARDCOVER_TOKEN. Only the book's ISBN is ever sent.
const { cleanIsbn } = require('./scan');
const { GENRES } = require('./genres');

const URL = 'https://api.hardcover.app/v1/graphql';
const QUERY = 'query ($isbn: String!) { editions(where: {isbn_13: {_eq: $isbn}}, limit: 1) { book { cached_tags } } }';

// Hardcover's genre names (lower case) and the mosaic genre each belongs to
const MAP = [
    ['true crime', 'True Crime'], ['romance', 'Romance'], ['thriller', 'Thriller'], ['mystery', 'Thriller'], ['suspense', 'Thriller'], ['crime', 'Thriller'],
    ['horror', 'Horror'], ['fantasy', 'Fantasy'], ['science fiction', 'Sci Fi'], ['sci-fi', 'Sci Fi'], ['dystopia', 'Sci Fi'],
    ['historical', 'Historical'], ['history', 'Historical'], ['memoir', 'Memoir'], ['biography', 'Memoir'], ['autobiography', 'Memoir'], ['poetry', 'Poetry'],
    ['contemporary', 'Contemporary'], ['literary', 'Contemporary'], ['realistic', 'Realism'], ['realism', 'Realism']
];

// Genre names, most voted first, from the book's cached_tags ({ Genre: [{ tag, count }] })
function genreNames(cachedTags) {
    let tags = cachedTags;
    if (typeof tags === 'string') { try { tags = JSON.parse(tags); } catch { return []; } }
    const list = Array.isArray(tags) ? tags.filter((t) => /^genre$/i.test(t && t.category)) : tags && tags.Genre;
    if (!Array.isArray(list)) return [];
    return list.filter((t) => t && typeof t.tag === 'string').sort((a, b) => (b.count || 0) - (a.count || 0)).map((t) => t.tag);
}

// The first (most voted) genre that has a mosaic genre; null if none does
function toGenre(names) {
    for (const name of names) {
        const lower = name.toLowerCase();
        const hit = MAP.find(([word]) => lower.includes(word));
        if (hit && GENRES.includes(hit[1])) return hit[1];
    }
    return names.length ? 'Other' : null;
}

// Returns the genre names (maybe none), or null when it could not ask (no token, offline, refused)
async function fetchGenres(isbn, token, get = fetch) {
    const code = cleanIsbn(isbn);
    if (!token) return null;
    if (!/^978\d{10}$/.test(code)) return [];
    try {
        const res = await get(URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: /^bearer /i.test(token) ? token : `Bearer ${token}`, 'User-Agent': 'MyHomeLibrary' },
            body: JSON.stringify({ query: QUERY, variables: { isbn: code } }),
            signal: AbortSignal.timeout(10000)
        });
        if (!res.ok) return null;
        const body = await res.json();
        if (body.errors) return null;
        const edition = body.data && body.data.editions && body.data.editions[0];
        return edition && edition.book ? genreNames(edition.book.cached_tags) : [];
    } catch {
        return null;
    }
}

module.exports = { fetchGenres, genreNames, toGenre };
