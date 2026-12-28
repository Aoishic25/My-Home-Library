// Page counts for books Goodreads sent without one: by ISBN first (the lookup barcode scanning uses),
// else by title and author on Open Library, accepting only the same title by the same author.
const { cleanIsbn, lookUp } = require('./scan');
const { normalise } = require('./match');
const { fetchPages } = require('./hardcover');

const plain = (text) => String(text || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const surname = (author) => plain(author).trim().split(/\s+/).pop();
// "Title (Series, #1) by Somebody(2015-09-04)" is searched as "Title"
const bare = (title) => String(title || '').split(' (')[0].replace(/\s+by\s+[^:]*\(\d{4}[^)]*\)\s*$/i, '').trim();

// The page count, 0 if neither knows it, or null when it could not ask (offline)
async function findPages({ isbn, title, author }, get = fetch, token = process.env.HARDCOVER_TOKEN) {
    if (isbn) {
        const found = await lookUp(isbn, get);
        if (found && found.pages > 0) return found.pages;
    }
    const name = bare(title);
    if (!name || !surname(author)) return 0;
    try {
        const query = new URLSearchParams({ title: name, author, fields: 'title,author_name,number_of_pages_median', limit: '10' });
        const res = await get(`https://openlibrary.org/search.json?${query}`, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'MyHomeLibrary' } });
        if (!res.ok) return null;
        const hit = ((await res.json()).docs || []).find((d) => d.number_of_pages_median > 0
            && plain(normalise(d.title)) === plain(normalise(name)) && (d.author_name || []).some((a) => surname(a) === surname(author)));
        return hit ? hit.number_of_pages_median : await fetchPages(name, author, token, get);
    } catch {
        return null;
    }
}

// An ISBN for a book Goodreads sent without one: the same title by the same author on Open Library.
// It may be another printing than yours. '' if not found.
async function findIsbn({ title, author }, get = fetch) {
    const name = bare(title);
    if (!name || !surname(author)) return '';
    try {
        const query = new URLSearchParams({ title: name, author, fields: 'title,author_name,isbn', limit: '10' });
        const res = await get(`https://openlibrary.org/search.json?${query}`, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'MyHomeLibrary' } });
        if (!res.ok) return '';
        const hit = ((await res.json()).docs || []).find((d) => d.isbn && plain(normalise(d.title)) === plain(normalise(name))
            && (d.author_name || []).some((a) => surname(a) === surname(author)));
        // English-language ISBNs (9780, 9781) before translations
        const codes = hit ? hit.isbn.map(cleanIsbn).filter(Boolean) : [];
        return codes.find((c) => /^978[01]/.test(c)) || codes[0] || '';
    } catch {
        return '';
    }
}

module.exports = { bare, findIsbn, findPages };
