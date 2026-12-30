// Reads shelves, with their covers, from Goodreads' public shelf widget.
// Goodreads doesn't offer this as an API, so its markup could change.
const { ImportError } = require('./goodreads');

const SHELF_LIMIT = 100; // the most books the widget returns for one shelf
const TIMEOUT_MS = 20 * 1000;

// The user number, from a number or any profile / "My Books" link
function parseProfile(value) {
    const found = /^\s*(?:(?:https?:\/\/)?(?:www\.)?goodreads\.com\/(?:review\/list|user\/show)\/)?(\d{1,12})(?=$|[-?/.#\s])/i
        .exec(String(value || ''));
    if (!found) throw new ImportError('Paste the link to your Goodreads “My Books” page.');
    return found[1];
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

const { plainReview } = require('./reviews');
const decode = (text) => text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code) => {
    if (code[0] !== '#') return ENTITIES[code.toLowerCase()] || whole;
    const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return n <= 0x10ffff ? String.fromCodePoint(n) : whole;
}).trim();

// A Goodreads cover, or null for their "no photo" picture. It is asked for at most 600 pixels tall:
// a huge original shrunk by the browser gets ragged outlines. Smaller ones are not enlarged.
function coverUrl(src) {
    const url = String(src || '').replace(/\._[A-Za-z0-9_,]+_(?=\.\w+$)/, '');
    const real = /^https:\/\/(?:i\.gr-assets\.com|m\.media-amazon\.com)\/[^"'\s<>]*\/books\/[^"'\s<>]+$/;
    return real.test(url) && !url.includes('nophoto') ? url.replace(/(?=\.\w+$)/, '._SY600_') : null;
}

// The widget is a script holding the HTML in a quoted string
function parseWidget(script, shelf) {
    const found = /var widget_code = '((?:\\[\s\S]|[^'\\])*)'/.exec(script);
    if (!found) throw new ImportError('Goodreads did not return your shelf. Is your profile public?');
    const html = found[1].replace(/\\([\s\S])/g, (_, c) => (c === 'n' ? '\n' : c));

    const books = html.split(/<div class="gr_custom_each_container_/).slice(1).map((block) => {
        const src = (/<img [^>]*src="([^"]+)"/.exec(block) || [])[1] || '';
        const title = (/<a title="([^"]*)"/.exec(block) || [])[1] || '';
        const author = (/gr_custom_author_[^>]*>\s*by\s*<a [^>]*>([^<]*)</.exec(block) || [])[1] || '';
        const review = (/<div class="gr_custom_review_[^>]*>([\s\S]*?)<\/div>/.exec(block) || [])[1] || '';
        const words = plainReview(review, decode);
        return {
            ...(words ? { review: words } : {}),
            goodreadsId: (/\/books\/\d+[a-z]\/(\d+)/.exec(src) || [])[1] || null,
            title: decode(title).slice(0, 500),
            author: decode(author).replace(/\s+/g, ' ').slice(0, 255),
            coverUrl: coverUrl(src),
            myRating: (block.match(/red_star_active/g) || []).length || null
        };
    }).filter((book) => book.title);

    // Goodreads has been seen to ignore the shelf and answer with "read" instead
    // An empty shelf is checked too, because books are removed on the strength of it
    if (!html.includes(`shelf=${encodeURIComponent(shelf)}&`)) {
        throw new ImportError(`Goodreads returned the wrong shelf for “${shelf}”. Try again.`);
    }
    return books;
}

async function get(url, fetchImpl) {
    try {
        const res = await fetchImpl(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
        return res.ok ? await res.text() : null;
    } catch {
        return null;
    }
}

// order: 'd' for the newest books on the shelf, 'a' for the oldest
async function fetchShelf(profile, shelf, fetchImpl = fetch, order = 'd') {
    const url = new URL(`https://www.goodreads.com/review/custom_widget/${profile}`);
    url.search = new URLSearchParams({
        shelf,
        num_books: SHELF_LIMIT,
        sort: 'date_added',
        order,
        show_author: 1,
        show_cover: 1,
        show_rating: 1,
        show_review: 1,
        // Without a fresh widget_id Goodreads ignores the other settings
        widget_id: Date.now()
    });
    const script = await get(url.href, fetchImpl);
    if (script === null) throw new ImportError('Could not reach Goodreads. Check your profile link and try again.');
    return parseWidget(script, shelf);
}

module.exports = { SHELF_LIMIT, parseProfile, parseWidget, coverUrl, fetchShelf };
