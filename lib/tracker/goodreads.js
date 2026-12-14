// Reads a Goodreads shelf through its RSS feed (GOODREADS_RSS_URL).
// The link carries a private key, so it must never be logged or shown on a page.

const MAX_PAGES = 100; // the feed serves up to 100 books per page
const TIMEOUT_MS = 20 * 1000;

// An error whose message is safe to show to the user (never contains the link)
class SyncError extends Error {}

// Validates the configured link and points it at every shelf
function feedUrl(configured) {
    let url;
    try {
        url = new URL(String(configured).trim());
    } catch {
        throw new SyncError('GOODREADS_RSS_URL is not a valid link.');
    }
    if (url.protocol !== 'https:' || url.hostname !== 'www.goodreads.com' || !url.pathname.startsWith('/review/list_rss/')) {
        throw new SyncError('GOODREADS_RSS_URL must start with https://www.goodreads.com/review/list_rss/');
    }
    url.searchParams.set('shelf', '#ALL#');
    return url;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decode(text) {
    return text
        .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1')
        .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code) => {
            if (code[0] !== '#') return ENTITIES[code.toLowerCase()] || whole;
            const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
            return n <= 0x10ffff ? String.fromCodePoint(n) : whole;
        })
        .trim();
}

// Text of the first <name>...</name> inside an item, or '' if absent or empty
function field(item, name) {
    const found = item.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
    return found ? decode(found[1].trim()) : '';
}

function date(text) {
    const d = new Date(text);
    return text && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : null;
}

// Goodreads lists custom shelves in <user_shelves>; "read" is usually left out
function statusFrom(shelves) {
    if (shelves.includes('currently-reading')) return 'currently-reading';
    if (shelves.includes('to-read')) return 'to-read';
    return 'read';
}

function parseFeed(xml) {
    if (!/<rss[\s>]/.test(xml)) throw new SyncError('Goodreads did not return a feed.');

    return (xml.match(/<item>[\s\S]*?<\/item>/g) || []).map((item) => {
        const shelves = field(item, 'user_shelves').split(',').map((s) => s.trim()).filter(Boolean);
        const status = statusFrom(shelves);
        if (!shelves.includes(status)) shelves.unshift(status);
        const cover = field(item, 'book_large_image_url');

        return {
            goodreadsId: field(item, 'book_id'),
            title: field(item, 'title'),
            author: field(item, 'author_name').replace(/\s+/g, ' '),
            isbn: field(item, 'isbn') || null,
            pages: parseInt(field(item, 'num_pages'), 10) || null,
            coverUrl: /^https:\/\//.test(cover) && !cover.includes('nophoto') ? cover : null,
            myRating: parseInt(field(item, 'user_rating'), 10) || null,
            avgRating: parseFloat(field(item, 'average_rating')) || null,
            dateRead: date(field(item, 'user_read_at')),
            dateAdded: date(field(item, 'user_date_added')),
            status,
            shelves
        };
    }).filter((book) => book.goodreadsId && book.title);
}

// Every book on every shelf. `complete` is false if the page limit cut it short.
async function fetchBooks(configured, fetchImpl = fetch) {
    const url = feedUrl(configured);
    const books = new Map();

    for (let page = 1; page <= MAX_PAGES; page++) {
        url.searchParams.set('page', String(page));
        let xml;
        try {
            const res = await fetchImpl(url.href, { signal: AbortSignal.timeout(TIMEOUT_MS) });
            if (!res.ok) throw new SyncError(`Goodreads answered ${res.status}. Check that the RSS link is current.`);
            xml = await res.text();
        } catch (err) {
            if (err instanceof SyncError) throw err;
            throw new SyncError('Could not reach Goodreads. Check your connection and try again.');
        }

        const before = books.size;
        for (const book of parseFeed(xml)) books.set(book.goodreadsId, book);
        // An empty page, or one that only repeats books, is the end of the feed
        if (books.size === before) return { books: [...books.values()], complete: true };
    }
    return { books: [...books.values()], complete: false };
}

module.exports = { SyncError, feedUrl, parseFeed, fetchBooks };
