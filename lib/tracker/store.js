// Storage for the book tracker. It lives in its own `Tracker` database, created
// on first use, so existing installs don't need their data volume reset. It is
// deliberately outside the schema whitelist: the generic row browser can't see it.
const { createHash } = require('crypto');
const { ShelfError, fromShelf } = require('./shelves');

const TABLES = [
    'CREATE DATABASE IF NOT EXISTS tracker CHARACTER SET utf8mb4',
    `CREATE TABLE IF NOT EXISTS tracker.books (
        id INT AUTO_INCREMENT PRIMARY KEY,
        goodreads_id VARCHAR(20) NOT NULL UNIQUE,
        title VARCHAR(500) NOT NULL,
        author VARCHAR(255) NOT NULL,
        isbn VARCHAR(20),
        pages INT,
        cover_url VARCHAR(500),
        my_rating TINYINT,
        avg_rating DECIMAL(3,2),
        status VARCHAR(32) NOT NULL,
        date_read DATE,
        date_added DATE,
        library_table VARCHAR(64)
    )`,
    `CREATE TABLE IF NOT EXISTS tracker.shelves (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        position INT NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS tracker.shelf_books (
        shelf_id INT NOT NULL,
        book_id INT NOT NULL,
        position INT NOT NULL DEFAULT 0,
        PRIMARY KEY (shelf_id, book_id),
        FOREIGN KEY (shelf_id) REFERENCES tracker.shelves (id) ON DELETE CASCADE,
        FOREIGN KEY (book_id) REFERENCES tracker.books (id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS tracker.settings (
        name VARCHAR(32) PRIMARY KEY,
        value VARCHAR(255) NOT NULL
    )`
];

// Columns added after phase 1; existing tables get them on the next start
const SHELF_COLUMNS = {
    kind: "VARCHAR(10) NOT NULL DEFAULT 'goodreads'",
    rule_status: 'VARCHAR(32)',
    rule_tag: 'VARCHAR(100)',
    rule_rating: 'TINYINT',
    rule_owned: 'TINYINT NOT NULL DEFAULT 0'
};

const COLUMNS = ['goodreads_id', 'title', 'author', 'isbn', 'pages', 'cover_url', 'my_rating',
    'avg_rating', 'status', 'date_read', 'date_added', 'library_table'];

function createStore(db) {
    let ready = null;

    async function migrate() {
        for (const sql of TABLES) await db.query(sql);
        const [existing] = await db.query(
            "SELECT column_name AS name FROM information_schema.columns WHERE table_schema = 'tracker' AND table_name = 'shelves'"
        );
        const have = new Set(existing.map((c) => c.name.toLowerCase()));
        for (const [name, type] of Object.entries(SHELF_COLUMNS)) {
            if (!have.has(name)) await db.query(`ALTER TABLE tracker.shelves ADD COLUMN ${name} ${type}`);
        }
        // Covers now come from Goodreads only
        await db.query("UPDATE tracker.books SET cover_url = NULL WHERE cover_url LIKE 'https://covers.openlibrary.org/%'");
    }

    function ensure() {
        if (!ready) {
            ready = migrate().catch((err) => {
                ready = null; // try again on the next request
                throw err;
            });
        }
        return ready;
    }

    async function transaction(work) {
        await ensure();
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();
            await work(conn);
            await conn.commit();
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }

    // New shelves go last, but stay alphabetical until something has been reordered
    function insertShelf(conn, fields) {
        const names = Object.keys(fields);
        return conn.query(
            `INSERT INTO tracker.shelves (${names.join(', ')}, position)
             SELECT ${names.map(() => '?').join(', ')}, IF(COALESCE(MAX(position), 0) = 0, 0, MAX(position) + 1)
             FROM tracker.shelves`,
            Object.values(fields)
        );
    }

    async function findShelf(conn, column, value) {
        const [rows] = await conn.query(`SELECT * FROM tracker.shelves WHERE ${column} = ?`, [value]);
        return rows[0] || null;
    }

    // The id of the Goodreads shelf with this name, creating it if needed. A shelf
    // of yours that already has the name is renamed so the two never mix.
    async function goodreadsShelfId(conn, name) {
        let shelf = await findShelf(conn, 'name', name);
        if (shelf && shelf.kind !== 'goodreads') {
            let free;
            for (let n = 1; !free; n++) {
                const suffix = n === 1 ? ' (mine)' : ` (mine ${n})`;
                const candidate = shelf.name.slice(0, 100 - suffix.length) + suffix;
                if (!(await findShelf(conn, 'name', candidate))) free = candidate;
            }
            await conn.query('UPDATE tracker.shelves SET name = ? WHERE id = ?', [free, shelf.id]);
            shelf = null;
        }
        if (shelf) return shelf.id;
        const [result] = await insertShelf(conn, { name, kind: 'goodreads' });
        return result.insertId;
    }

    // Turns MySQL's duplicate-name error into one the user can read
    async function named(work) {
        try {
            return await work();
        } catch (err) {
            if (err.code === 'ER_DUP_ENTRY') throw new ShelfError('There is already a shelf with that name.');
            throw err;
        }
    }

    // The shelf with this id, if the user is allowed to change it that way
    async function editable(id, kinds) {
        await ensure();
        const shelf = await findShelf(db, 'id', id);
        if (!shelf) throw new ShelfError('That shelf no longer exists.');
        if (!kinds.includes(shelf.kind)) {
            throw new ShelfError(shelf.kind === 'goodreads'
                ? 'Goodreads shelves can only be changed on Goodreads.'
                : 'Smart shelves fill themselves.');
        }
        return shelf;
    }

    return {
        ensure,

        // Mirrors the Goodreads books in one transaction. Books that are gone from
        // the export are removed only when it holds the whole library. Your own
        // shelves are never touched, apart from losing books removed that way.
        async save(books, complete) {
            await transaction(async (conn) => {
                const shelfIds = new Map();

                for (const book of books) {
                    const values = [book.goodreadsId, book.title, book.author, book.isbn, book.pages, book.coverUrl,
                        book.myRating, book.avgRating, book.status, book.dateRead, book.dateAdded, book.libraryTable];
                    // The export has no covers, so keep the ones already found
                    const update = COLUMNS.slice(1)
                        .map((c) => (c === 'cover_url' ? `${c} = COALESCE(VALUES(${c}), ${c})` : `${c} = VALUES(${c})`))
                        .join(', ');
                    await conn.query(
                        `INSERT INTO tracker.books (${COLUMNS.join(', ')}) VALUES (?)
                         ON DUPLICATE KEY UPDATE ${update}`,
                        [values]
                    );
                    const [[{ id }]] = await conn.query('SELECT id FROM tracker.books WHERE goodreads_id = ?', [book.goodreadsId]);

                    const wanted = [];
                    for (const name of book.shelves) {
                        if (!shelfIds.has(name)) shelfIds.set(name, await goodreadsShelfId(conn, name));
                        wanted.push(shelfIds.get(name));
                    }
                    // Keeps the position of memberships that still exist
                    await conn.query(
                        `DELETE FROM tracker.shelf_books WHERE book_id = ? AND shelf_id NOT IN (?)
                         AND shelf_id IN (SELECT id FROM tracker.shelves WHERE kind = 'goodreads')`,
                        [id, wanted]
                    );
                    await conn.query('INSERT IGNORE INTO tracker.shelf_books (shelf_id, book_id) VALUES ?', [wanted.map((s) => [s, id])]);
                }

                if (complete && books.length) {
                    await conn.query('DELETE FROM tracker.books WHERE goodreads_id NOT IN (?)', [books.map((b) => b.goodreadsId)]);
                    await conn.query(
                        "DELETE FROM tracker.shelves WHERE kind = 'goodreads' AND id NOT IN (SELECT shelf_id FROM tracker.shelf_books)"
                    );
                }
            });
        },

        async setting(name) {
            await ensure();
            const [rows] = await db.query('SELECT value FROM tracker.settings WHERE name = ?', [name]);
            return rows.length ? rows[0].value : '';
        },

        async saveSetting(name, value) {
            await ensure();
            await db.query('INSERT INTO tracker.settings (name, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)',
                [name, value]);
        },

        // Goodreads shelves seen so far, and which of them are reading statuses
        async goodreadsShelves() {
            await ensure();
            const [shelves] = await db.query("SELECT name FROM tracker.shelves WHERE kind = 'goodreads'");
            const [statuses] = await db.query('SELECT DISTINCT status FROM tracker.books');
            return { names: shelves.map((s) => s.name), statuses: statuses.map((s) => s.status) };
        },

        // Adds and updates books read from the shelf widget. It never deletes a
        // book, because the widget may not show every one.
        async merge(books, statuses) {
            await transaction(async (conn) => {
                const shelfIds = new Map();

                for (const book of books) {
                    const status = book.shelves.find((s) => statuses.includes(s));
                    const [found] = await conn.query(
                        'SELECT id FROM tracker.books WHERE goodreads_id = ? OR (? IS NULL AND title = ? AND author = ?) LIMIT 1',
                        [book.goodreadsId, book.goodreadsId, book.title, book.author]
                    );
                    let id = found.length ? found[0].id : null;
                    if (id) {
                        await conn.query(
                            `UPDATE tracker.books SET cover_url = COALESCE(?, cover_url), my_rating = ?,
                             status = COALESCE(?, status) WHERE id = ?`,
                            [book.coverUrl, book.myRating, status || null, id]
                        );
                    } else {
                        const [result] = await conn.query(
                            `INSERT INTO tracker.books (goodreads_id, title, author, cover_url, my_rating, status, date_added, library_table)
                             VALUES (?, ?, ?, ?, ?, ?, CURDATE(), ?)`,
                            [book.goodreadsId || `w${createHash('sha1').update(`${book.title}|${book.author}`).digest('hex').slice(0, 19)}`,
                                book.title, book.author, book.coverUrl, book.myRating, status || 'read', book.libraryTable]
                        );
                        id = result.insertId;
                    }

                    for (const name of book.shelves) {
                        if (!shelfIds.has(name)) shelfIds.set(name, await goodreadsShelfId(conn, name));
                        await conn.query('INSERT IGNORE INTO tracker.shelf_books (shelf_id, book_id) VALUES (?, ?)',
                            [shelfIds.get(name), id]);
                    }
                    // A book has one reading status, so take it off the others
                    if (status) {
                        await conn.query(
                            `DELETE FROM tracker.shelf_books WHERE book_id = ? AND shelf_id IN
                             (SELECT id FROM tracker.shelves WHERE kind = 'goodreads' AND name IN (?) AND name <> ?)`,
                            [id, statuses, status]
                        );
                    }
                }
            });
        },

        async withoutCover() {
            await ensure();
            const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM tracker.books WHERE cover_url IS NULL');
            return total;
        },

        // Every shelf in order, with how many books it holds
        async shelves() {
            await ensure();
            const [rows] = await db.query(
                `SELECT s.*, (SELECT COUNT(*) FROM tracker.shelf_books sb WHERE sb.shelf_id = s.id) AS total
                 FROM tracker.shelves s ORDER BY s.position, s.name`
            );
            for (const shelf of rows) {
                if (shelf.kind === 'smart') shelf.total = await this.count(shelf);
            }
            return rows;
        },

        async count(shelf) {
            await ensure();
            const { from, params } = fromShelf(shelf);
            const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total ${from}`, params);
            return total;
        },

        async books(shelf, limit, offset) {
            await ensure();
            const { from, params } = fromShelf(shelf);
            const [rows] = await db.query(
                `SELECT b.* ${from} ORDER BY b.date_added DESC, b.id LIMIT ? OFFSET ?`,
                [...params, limit, offset]
            );
            return rows;
        },

        async createShelf(name, kind, rules = {}) {
            await ensure();
            await named(() => insertShelf(db, { name, kind, ...rules }));
        },

        async renameShelf(id, name) {
            const shelf = await editable(id, ['custom', 'smart']);
            await named(() => db.query('UPDATE tracker.shelves SET name = ? WHERE id = ?', [name, id]));
            return shelf.name;
        },

        async deleteShelf(id) {
            const shelf = await editable(id, ['custom', 'smart']);
            await db.query('DELETE FROM tracker.shelves WHERE id = ?', [id]);
            return shelf.name;
        },

        // Swaps a shelf with its neighbour; step is -1 (earlier) or 1 (later)
        async moveShelf(id, step) {
            await transaction(async (conn) => {
                const [rows] = await conn.query('SELECT id FROM tracker.shelves ORDER BY position, name FOR UPDATE');
                const ids = rows.map((r) => r.id);
                const from = ids.indexOf(id);
                const to = from + step;
                if (from < 0 || to < 0 || to >= ids.length) return;
                [ids[from], ids[to]] = [ids[to], ids[from]];
                for (let i = 0; i < ids.length; i++) {
                    await conn.query('UPDATE tracker.shelves SET position = ? WHERE id = ?', [i + 1, ids[i]]);
                }
            });
        },

        async addBook(shelfId, bookId) {
            const shelf = await editable(shelfId, ['custom']);
            await db.query(
                'INSERT IGNORE INTO tracker.shelf_books (shelf_id, book_id) SELECT ?, id FROM tracker.books WHERE id = ?',
                [shelfId, bookId]
            );
            return shelf.name;
        },

        async removeBook(shelfId, bookId) {
            const shelf = await editable(shelfId, ['custom']);
            await db.query('DELETE FROM tracker.shelf_books WHERE shelf_id = ? AND book_id = ?', [shelfId, bookId]);
            return shelf.name;
        }
    };
}

module.exports = { createStore };
