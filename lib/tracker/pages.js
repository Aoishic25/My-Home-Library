// Page counts for books Goodreads sent without one: by ISBN first (the lookup barcode scanning uses),
// else by title and author on Open Library, accepting only the same title by the same author.
const { cleanCover, cleanIsbn, lookUp } = require('./scan');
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

// Cover, page count and ISBN for a book known only by title and author: Open Library, then Google
// Books. Only the title and author are sent. Null unless a catalogue has that title by that author.
async function findBook({ title, author }, get = fetch) {
    const name = bare(title);
    if (!name || !surname(author)) return null;
    const ask = async (url) => {
        try {
            const res = await get(url, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'MyHomeLibrary' } });
            return res.ok ? await res.json() : null;
        } catch {
            return null;
        }
    };
    const same = (t, authors) => plain(normalise(t)) === plain(normalise(name)) && (authors || []).some((a) => surname(a) === surname(author));
    const pick = (codes) => codes.find((c) => /^978[01]/.test(c)) || codes[0] || '';

    const query = new URLSearchParams({ title: name, author, fields: 'title,author_name,cover_i,number_of_pages_median,isbn', limit: '10' });
    const open = await ask(`https://openlibrary.org/search.json?${query}`);
    const docs = ((open && open.docs) || []).filter((d) => same(d.title, d.author_name));
    const doc = docs.find((d) => d.cover_i) || docs[0];
    const found = {
        cover: doc && doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
        pages: (doc && doc.number_of_pages_median) || null,
        isbn: pick(((doc && doc.isbn) || []).map(cleanIsbn).filter(Boolean))
    };
    if (!found.cover) {
        const google = await ask(`https://www.googleapis.com/books/v1/volumes?${new URLSearchParams({ q: `intitle:${name} inauthor:${author}`, maxResults: '10' })}`);
        const hit = ((google && google.items) || []).map((i) => i.volumeInfo || {}).find((v) => v.imageLinks && same(v.title, v.authors));
        if (hit) {
            found.cover = cleanCover(hit.imageLinks.thumbnail);
            found.pages = found.pages || hit.pageCount || null;
        }
    }
    return found.cover || found.pages || found.isbn ? found : null;
}

// The book with its missing cover, page count and ISBN filled in, where a catalogue has them
async function complete(book, find = findBook) {
    if (book.coverUrl && book.pages) return book;
    const found = await find(book).catch(() => null);
    if (!found) return book;
    return { ...book, coverUrl: book.coverUrl || found.cover || null, pages: book.pages || found.pages || null, isbn: book.isbn || found.isbn || null };
}

module.exports = { bare, complete, findBook, findIsbn, findPages };
