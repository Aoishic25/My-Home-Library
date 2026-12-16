// Helpers for the Search page: results from every database are sorted into a few plain headings
const CATEGORIES = [
    { id: 'mine', title: 'Your reading', note: 'books and notes from the Book Tracker' },
    { id: 'shelf', title: 'Books on your shelves', note: 'the physical collection' },
    { id: 'collection', title: 'Anime, manga, shows and games' },
    { id: 'names', title: 'Names and phrases' },
    { id: 'writer', title: 'Authors' }
];

// Puts table results (each with a `db`) under their headings, in a fixed order, with counts
function organise(groups, mine = []) {
    const by = (id) => (id === 'mine' ? mine : groups.filter((g) => String(g.db).toLowerCase() === id));
    return CATEGORIES.map((c) => ({ ...c, groups: c.id === 'mine' ? [] : by(c.id), items: c.id === 'mine' ? mine : [] }))
        .map((c) => ({ ...c, count: c.id === 'mine' ? mine.length : c.groups.reduce((n, g) => n + g.rows.length, 0) }))
        .filter((c) => c.count > 0);
}

// A short piece of `text` around the first place `term` appears, for showing why a note matched
function snippet(text, term, radius = 60) {
    const flat = String(text || '').replace(/\s+/g, ' ').trim();
    const at = flat.toLowerCase().indexOf(String(term).toLowerCase());
    if (at < 0) return flat.slice(0, radius * 2) + (flat.length > radius * 2 ? '…' : '');
    const from = Math.max(0, at - radius);
    const to = Math.min(flat.length, at + term.length + radius);
    return (from > 0 ? '…' : '') + flat.slice(from, to) + (to < flat.length ? '…' : '');
}

module.exports = { CATEGORIES, organise, snippet };
