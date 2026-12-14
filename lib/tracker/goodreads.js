// Reads the file from Goodreads' "Export Library" (My Books > Import and export).

// An error whose message is safe to show to the user
class ImportError extends Error {}

const REQUIRED = ['Book Id', 'Title', 'Author', 'Exclusive Shelf'];

// Rows of fields. Handles quoted fields holding commas, quotes and line breaks.
function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;

    for (let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; i < text.length; i++) {
        const c = text[i];
        if (quoted) {
            if (c !== '"') field += c;
            else if (text[i + 1] === '"') field += text[++i];
            else quoted = false;
        } else if (c === '"' && field === '') {
            quoted = true;
        } else if (c === ',') {
            row.push(field);
            field = '';
        } else if (c === '\n' || c === '\r') {
            if (c === '\r' && text[i + 1] === '\n') i++;
            row.push(field);
            rows.push(row);
            row = [];
            field = '';
        } else {
            field += c;
        }
    }
    // A file cut off inside a quoted field must not count as a whole library
    if (quoted) throw new ImportError('The file is incomplete. Export it again from Goodreads.');
    if (field !== '' || row.length) rows.push([...row, field]);
    return rows.filter((r) => r.length > 1 || r[0] !== '');
}

const number = (text) => parseInt(text, 10) || null;

// "2024/03/05" -> "2024-03-05"
function date(text) {
    const found = /^(\d{4})\/(\d{2})\/(\d{2})$/.exec(text);
    return found ? `${found[1]}-${found[2]}-${found[3]}` : null;
}

// The export writes ISBNs as ="0439023483" so spreadsheets keep leading zeros
function isbn(text) {
    const digits = text.replace(/[^0-9Xx]/g, '').toUpperCase();
    return digits.length === 10 || digits.length === 13 ? digits : null;
}

// Open Library answers 404 for unknown books, so the page can show a placeholder
const coverFor = (code) => (code ? `https://covers.openlibrary.org/b/isbn/${code}-M.jpg?default=false` : null);

function parseExport(text) {
    const [header, ...rows] = parseCsv(String(text || ''));
    const names = (header || []).map((h) => h.trim());
    if (!REQUIRED.every((name) => names.includes(name))) {
        throw new ImportError('That is not a Goodreads library export.');
    }

    return rows.map((row) => {
        const get = (name) => (row[names.indexOf(name)] || '').trim();
        const status = get('Exclusive Shelf').slice(0, 32) || 'read';
        const shelves = get('Bookshelves').split(',').map((s) => s.trim().slice(0, 100)).filter(Boolean);
        if (!shelves.includes(status)) shelves.unshift(status);
        const code = isbn(get('ISBN13')) || isbn(get('ISBN'));

        return {
            goodreadsId: get('Book Id').slice(0, 20),
            title: get('Title').slice(0, 500),
            author: get('Author').replace(/\s+/g, ' ').slice(0, 255),
            isbn: code,
            pages: number(get('Number of Pages')),
            coverUrl: coverFor(code),
            myRating: number(get('My Rating')),
            avgRating: parseFloat(get('Average Rating')) || null,
            dateRead: date(get('Date Read')),
            dateAdded: date(get('Date Added')),
            status,
            shelves: [...new Set(shelves)]
        };
    }).filter((book) => book.goodreadsId && book.title);
}

module.exports = { ImportError, parseCsv, parseExport };
