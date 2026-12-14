// Storage for the book tracker. It lives in its own `Tracker` database, created
// on first use, so existing installs don't need their data volume reset. It is
// deliberately outside the schema whitelist: the generic row browser can't see it.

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
    )`
];

const COLUMNS = ['goodreads_id', 'title', 'author', 'isbn', 'pages', 'cover_url', 'my_rating',
    'avg_rating', 'status', 'date_read', 'date_added', 'library_table'];

function createStore(db) {
    let ready = null;

    function ensure() {
        if (!ready) {
            ready = (async () => {
                for (const sql of TABLES) await db.query(sql);
            })().catch((err) => {
                ready = null; // try again on the next request
                throw err;
            });
        }
        return ready;
    }

    return {
        ensure,

        // Mirrors the Goodreads books in one transaction. Books that are gone from
        // Goodreads are removed only when the whole feed was read.
        async save(books, complete) {
            await ensure();
            const conn = await db.getConnection();
            try {
                await conn.beginTransaction();
                const shelfIds = new Map();

                for (const book of books) {
                    const values = [book.goodreadsId, book.title, book.author, book.isbn, book.pages, book.coverUrl,
                        book.myRating, book.avgRating, book.status, book.dateRead, book.dateAdded, book.libraryTable];
                    const update = COLUMNS.slice(1).map((c) => `${c} = VALUES(${c})`).join(', ');
                    await conn.query(
                        `INSERT INTO tracker.books (${COLUMNS.join(', ')}) VALUES (?)
                         ON DUPLICATE KEY UPDATE ${update}`,
                        [values]
                    );
                    const [[{ id }]] = await conn.query('SELECT id FROM tracker.books WHERE goodreads_id = ?', [book.goodreadsId]);

                    const wanted = [];
                    for (const name of book.shelves) {
                        if (!shelfIds.has(name)) {
                            await conn.query('INSERT IGNORE INTO tracker.shelves (name) VALUES (?)', [name]);
                            const [[shelf]] = await conn.query('SELECT id FROM tracker.shelves WHERE name = ?', [name]);
                            shelfIds.set(name, shelf.id);
                        }
                        wanted.push(shelfIds.get(name));
                    }
                    // Keeps the position of memberships that still exist
                    await conn.query('DELETE FROM tracker.shelf_books WHERE book_id = ? AND shelf_id NOT IN (?)', [id, wanted]);
                    await conn.query('INSERT IGNORE INTO tracker.shelf_books (shelf_id, book_id) VALUES ?', [wanted.map((s) => [s, id])]);
                }

                if (complete && books.length) {
                    await conn.query('DELETE FROM tracker.books WHERE goodreads_id NOT IN (?)', [books.map((b) => b.goodreadsId)]);
                    await conn.query('DELETE FROM tracker.shelves WHERE id NOT IN (SELECT shelf_id FROM tracker.shelf_books)');
                }
                await conn.commit();
            } catch (err) {
                await conn.rollback();
                throw err;
            } finally {
                conn.release();
            }
        },

        async shelves() {
            await ensure();
            const [rows] = await db.query(
                `SELECT s.name, COUNT(sb.book_id) AS total FROM tracker.shelves s
                 JOIN tracker.shelf_books sb ON sb.shelf_id = s.id
                 GROUP BY s.id ORDER BY s.position, s.name`
            );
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
        }
    };
}

function fromShelf(shelf) {
    if (!shelf) return { from: 'FROM tracker.books b', params: [] };
    return {
        from: `FROM tracker.books b
               JOIN tracker.shelf_books sb ON sb.book_id = b.id
               JOIN tracker.shelves s ON s.id = sb.shelf_id AND s.name = ?`,
        params: [shelf]
    };
}

module.exports = { createStore };
