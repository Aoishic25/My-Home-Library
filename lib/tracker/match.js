// Matches Goodreads books to the books already catalogued in the Shelf tables.

// "The Hobbit (Middle-earth, #0)" and "the hobbit" should compare equal
function normalise(title) {
    return String(title || '')
        .replace(/\s*\([^)]*\)\s*$/, '')
        .split(':')[0]
        .normalize('NFKD')
        .toLowerCase()
        .replace(/&/g, 'and')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim()
        .replace(/^(the|a|an) /, '');
}

// Map of normalised title -> the Shelf table that holds it
async function libraryTitles(db, schema, qualified) {
    const titles = new Map();
    for (const table of await schema.allTables()) {
        if (table.db.toLowerCase() !== 'shelf') continue;
        const column = table.columns.find((c) => ['title', 'bname'].includes(c.name.toLowerCase()));
        if (!column) continue;
        const [rows] = await db.query(`SELECT \`${column.name}\` AS title FROM ${qualified(table)}`);
        for (const row of rows) {
            const key = normalise(row.title);
            if (key) titles.set(key, table.name);
        }
    }
    return titles;
}

module.exports = { normalise, libraryTitles };
