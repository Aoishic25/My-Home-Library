// Rules for shelves. There are three kinds:
//   goodreads  mirrored from your Goodreads export, so only their order can be changed here
//   custom     filled by hand
//   smart      filled by a saved rule, worked out every time it is viewed

const STATUSES = ['read', 'currently-reading', 'to-read'];
const MAX_NAME = 100;

// What a shelf is called on screen. Goodreads calls the shelf to-read; you call it Want to read.
const LABELS = { 'to-read': 'Want to read' };
const shelfLabel = (name) => LABELS[name] || name;

// An error whose message is safe to show to the user
class ShelfError extends Error {}

function cleanName(value) {
    const name = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
    if (!name) throw new ShelfError('Give the shelf a name.');
    if (name.length > MAX_NAME) throw new ShelfError(`Shelf names can be up to ${MAX_NAME} characters.`);
    return name;
}

// A smart shelf's rule, taken from form fields. At least one condition is needed.
function cleanRules(form) {
    const tag = typeof form.tag === 'string' ? form.tag.trim().slice(0, MAX_NAME) : '';
    const rating = Number(form.rating);
    const rules = {
        rule_status: STATUSES.includes(form.status) ? form.status : null,
        rule_tag: tag || null,
        rule_rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null,
        rule_owned: form.owned ? 1 : 0
    };
    if (!rules.rule_status && !rules.rule_tag && !rules.rule_rating && !rules.rule_owned) {
        throw new ShelfError('Choose at least one condition for a smart shelf.');
    }
    return rules;
}

// The FROM/WHERE part of a query for the books on a shelf (no shelf = every book)
function fromShelf(shelf) {
    if (!shelf) return { from: 'FROM tracker.books b', params: [] };

    if (shelf.kind !== 'smart') {
        return {
            from: 'FROM tracker.books b JOIN tracker.shelf_books sb ON sb.book_id = b.id AND sb.shelf_id = ?',
            params: [shelf.id]
        };
    }

    const where = [];
    const params = [];
    if (shelf.rule_status) {
        where.push('b.status = ?');
        params.push(shelf.rule_status);
    }
    if (shelf.rule_rating) {
        where.push('b.my_rating >= ?');
        params.push(shelf.rule_rating);
    }
    if (shelf.rule_owned) where.push('b.library_table IS NOT NULL');
    if (shelf.rule_tag) {
        where.push(`EXISTS (SELECT 1 FROM tracker.shelf_books x JOIN tracker.shelves t ON t.id = x.shelf_id
                    WHERE x.book_id = b.id AND t.kind = 'goodreads' AND t.name = ?)`);
        params.push(shelf.rule_tag);
    }
    // A smart shelf with no conditions matches nothing rather than everything
    return { from: `FROM tracker.books b WHERE ${where.join(' AND ') || 'FALSE'}`, params };
}

// The same, narrowed to the books whose title or author has these words
function fromSearch(shelf, q) {
    const found = fromShelf(shelf);
    if (!q) return found;
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    // only a smart shelf has conditions of its own already
    const joiner = shelf && shelf.kind === 'smart' ? 'AND' : 'WHERE';
    return { from: `${found.from} ${joiner} (b.title LIKE ? OR b.author LIKE ?)`, params: [...found.params, like, like] };
}

// One line describing a smart shelf's rule
function describeRules(shelf) {
    const parts = [];
    if (shelf.rule_status) parts.push(shelf.rule_status);
    if (shelf.rule_tag) parts.push(`tagged ${shelf.rule_tag}`);
    if (shelf.rule_rating) parts.push(`rated ${shelf.rule_rating}+`);
    if (shelf.rule_owned) parts.push('in library');
    return parts.join(', ');
}

module.exports = { shelfLabel, STATUSES, ShelfError, cleanName, cleanRules, fromSearch, fromShelf, describeRules };
