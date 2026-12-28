// Genres from Hardcover (hardcover.app), whose readers vote on each book's genres much as Goodreads does.
// Needs your own free Hardcover token in HARDCOVER_TOKEN. Only the book's ISBN is ever sent.
const { cleanCover, cleanIsbn } = require('./scan');
const { normalise } = require('./match');

const URL = 'https://api.hardcover.app/v1/graphql';
const QUERY = 'query ($isbn: String!) { editions(where: {isbn_13: {_eq: $isbn}}, limit: 1) { book { cached_tags } } }';

// Words in Hardcover's genre names and the Goodreads genre each means. Within one name the first match
// wins, so the longer phrases come before the words inside them ("historical fiction" before "history")
const MAP = [
    [/greek myth/, 'Greek Mythology'], [/myth/, 'Mythology'], [/romantasy|romantic fantasy/, 'Romantasy'], [/magical realism/, 'Magical Realism'],
    [/true crime/, 'True Crime'], [/historical fiction/, 'Historical Fiction'], [/science fiction|sci-?fi/, 'Science Fiction'], [/dystopia/, 'Dystopian'],
    [/graphic novel/, 'Graphic Novels'], [/young adult/, 'Young Adult'], [/comics?|manga/, 'Comics'], [/fairy ?tales?/, 'Fairy Tales'],
    [/children|juvenile|middle grade/, "Children's"], [/retelling/, 'Retellings'], [/memoir|autobiograph/, 'Memoir'], [/biograph/, 'Biography'],
    [/histor/, 'History'], [/classics?/, 'Classics'], [/paranormal|supernatural/, 'Paranormal'], [/fantasy/, 'Fantasy'], [/romance/, 'Romance'],
    [/horror/, 'Horror'], [/thriller|suspense/, 'Thriller'], [/mystery|detective/, 'Mystery'], [/crime/, 'Crime'], [/adventure/, 'Adventure'],
    [/poetry|poems/, 'Poetry'], [/\bplays?\b|drama/, 'Plays'], [/short stor/, 'Short Stories'], [/humou?r|comedy/, 'Humor'],
    [/religio/, 'Religion'], [/spiritual/, 'Spirituality'], [/philosoph/, 'Philosophy'], [/psychology/, 'Psychology'], [/self[- ]help/, 'Self Help'],
    [/\bscience\b/, 'Science'], [/\bart\b/, 'Art'], [/business/, 'Business'], [/christian/, 'Christian'], [/cook(ing|ery|books?)/, 'Cookbooks'],
    [/\bmusic\b/, 'Music'], [/sports?\b/, 'Sports'], [/travel/, 'Travel'], [/\bwar\b/, 'War'], [/indian literature/, 'Indian Literature'], [/literary/, 'Literary Fiction'],
    [/contemporary/, 'Contemporary']
];

// Genre names, most voted first, from the book's cached_tags ({ Genre: [{ tag, count }] })
function genreNames(cachedTags) {
    let tags = cachedTags;
    if (typeof tags === 'string') { try { tags = JSON.parse(tags); } catch { return []; } }
    const list = Array.isArray(tags) ? tags.filter((t) => /^genre$/i.test(t && t.category)) : tags && tags.Genre;
    if (!Array.isArray(list)) return [];
    return list.filter((t) => t && typeof t.tag === 'string').sort((a, b) => (b.count || 0) - (a.count || 0)).map((t) => t.tag);
}

// The first (most voted) name that is a Goodreads genre. "Fiction" and "Nonfiction" say the least,
// so they count only when nothing more particular was voted. Null if nothing fits.
function toGenre(names) {
    const lower = names.map((n) => n.trim().toLowerCase());
    for (const name of lower) {
        const hit = MAP.find(([pattern]) => pattern.test(name));
        if (hit) return hit[1];
    }
    if (lower.some((n) => /^non-?fiction$/.test(n))) return 'Nonfiction';
    if (lower.includes('fiction')) return 'Fiction';
    return null;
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

const SEARCH = 'query ($q: String!) { search(query: $q, query_type: "Book", per_page: 10, page: 1) { results } }';
const surname = (author) => String(author || '').trim().split(/\s+/).pop().toLowerCase();

// For books with no ISBN: search by title and author, and accept only a hit whose title is the same and
// whose author has the same surname (the most read one if several). Otherwise nothing is guessed.
async function fetchGenresByTitle(title, author, token, get = fetch) {
    const wanted = normalise(title);
    if (!token) return null;
    if (!wanted || !surname(author)) return [];
    try {
        const res = await get(URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: /^bearer /i.test(token) ? token : `Bearer ${token}`, 'User-Agent': 'MyHomeLibrary' },
            body: JSON.stringify({ query: SEARCH, variables: { q: `${wanted} ${author}` } }),
            signal: AbortSignal.timeout(10000)
        });
        if (!res.ok) return null;
        const body = await res.json();
        if (body.errors) return null;
        const hits = ((((body.data || {}).search || {}).results || {}).hits || []).map((h) => h.document || {});
        // the same title and author; of those, one that has genres, then the most read
        const hit = hits.filter((d) => normalise(d.title) === wanted && (d.author_names || []).some((n) => surname(n) === surname(author)))
            .sort((a, b) => ((b.genres || []).length > 0) - ((a.genres || []).length > 0) || (b.users_count || 0) - (a.users_count || 0))[0];
        return hit && Array.isArray(hit.genres) ? hit.genres.filter((g) => typeof g === 'string') : [];
    } catch {
        return null;
    }
}

// By ISBN when there is one, and by title and author when Hardcover does not know the ISBN or there is none
async function lookUpGenres({ isbn, title, author }, token, get = fetch) {
    const byIsbn = isbn ? await fetchGenres(isbn, token, get) : [];
    if (byIsbn === null || byIsbn.length) return byIsbn;
    return fetchGenresByTitle(title, author, token, get);
}

// The page count Hardcover has for the book of that title and author; 0 if none, null if it could not ask
async function fetchPages(title, author, token, get = fetch) {
    const wanted = normalise(title);
    if (!token) return 0;
    const ask = async (query, variables) => {
        const res = await get(URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: /^bearer /i.test(token) ? token : `Bearer ${token}`, 'User-Agent': 'MyHomeLibrary' },
            body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(10000)
        });
        const body = res.ok ? await res.json() : null;
        if (!body || body.errors) throw new Error('Hardcover did not answer');
        return body.data;
    };
    try {
        const data = await ask(SEARCH, { q: `${wanted} ${author}` });
        const hit = (((data.search || {}).results || {}).hits || []).map((h) => h.document || {})
            .filter((d) => normalise(d.title) === wanted && (d.author_names || []).some((n) => surname(n) === surname(author)))
            .sort((a, b) => (b.users_count || 0) - (a.users_count || 0))[0];
        if (!hit) return 0;
        const found = await ask('query ($id: Int!) { books(where: {id: {_eq: $id}}, limit: 1) { pages } }', { id: Number(hit.id) });
        return (found.books[0] && found.books[0].pages) || 0;
    } catch {
        return null;
    }
}

// Cover and page count from Hardcover for the book of that title and author, or null
async function fetchBook(title, author, token, get = fetch) {
    const loose = (text) => normalise(text).replace(/\b(the|a|an) /g, '');
    if (!token || !loose(title) || !surname(author)) return null;
    try {
        const res = await get(URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: /^bearer /i.test(token) ? token : `Bearer ${token}`, 'User-Agent': 'MyHomeLibrary' },
            body: JSON.stringify({ query: SEARCH, variables: { q: `${normalise(title)} ${author}` } }),
            signal: AbortSignal.timeout(10000)
        });
        const body = res.ok ? await res.json() : null;
        const hit = (((((body || {}).data || {}).search || {}).results || {}).hits || []).map((h) => h.document || {})
            .filter((d) => d.image && d.image.url && loose(d.title) === loose(title) && (d.author_names || []).some((n) => surname(n) === surname(author)))
            .sort((a, b) => (b.users_count || 0) - (a.users_count || 0))[0];
        return hit ? { cover: cleanCover(hit.image.url), pages: hit.pages || null } : null;
    } catch {
        return null;
    }
}

module.exports = { fetchBook, fetchPages, fetchGenres, fetchGenresByTitle, genreNames, lookUpGenres, toGenre };
