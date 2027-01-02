// Storage for the book tracker. It lives in its own `Tracker` database, created
// on first use, so existing installs don't need their data volume reset. It is
// deliberately outside the schema whitelist: the generic row browser can't see it.
const { createHash } = require('crypto');
const { STATUSES, ShelfError, fromSearch, fromShelf, orderBy } = require('./shelves');
const { sameBook } = require('./scan');
const { startsWith } = require('./reviews');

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
    )`,
    // The bookcase: what stands where on each shelf
    `CREATE TABLE IF NOT EXISTS tracker.layout (
        shelf_id INT NOT NULL,
        position INT NOT NULL,
        book_id INT,
        decor VARCHAR(16),
        orientation VARCHAR(8) NOT NULL DEFAULT 'upright',
        PRIMARY KEY (shelf_id, position),
        FOREIGN KEY (shelf_id) REFERENCES tracker.shelves (id) ON DELETE CASCADE,
        FOREIGN KEY (book_id) REFERENCES tracker.books (id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS tracker.spines (
        book_id INT PRIMARY KEY,
        mime VARCHAR(32) NOT NULL,
        image MEDIUMBLOB NOT NULL,
        FOREIGN KEY (book_id) REFERENCES tracker.books (id) ON DELETE CASCADE
    )`,
    // The reading status and stars you set here, which a Goodreads sync must not undo
    `CREATE TABLE IF NOT EXISTS tracker.choices (
        book_id INT PRIMARY KEY,
        status VARCHAR(100),
        rating TINYINT,
        FOREIGN KEY (book_id) REFERENCES tracker.books (id) ON DELETE CASCADE
    )`,
    // Covers you uploaded yourself, and what each one replaced
    `CREATE TABLE IF NOT EXISTS tracker.covers (
        book_id INT PRIMARY KEY,
        mime VARCHAR(32) NOT NULL,
        image MEDIUMBLOB NOT NULL,
        previous VARCHAR(500),
        FOREIGN KEY (book_id) REFERENCES tracker.books (id) ON DELETE CASCADE
    )`,
    // What you note about a book yourself. Syncing and importing never write here.
    `CREATE TABLE IF NOT EXISTS tracker.details (
        book_id INT PRIMARY KEY,
        note TEXT,
        quotes TEXT,
        lent_to VARCHAR(100),
        due DATE,
        signed TINYINT NOT NULL DEFAULT 0,
        times_read TINYINT UNSIGNED NOT NULL DEFAULT 0,
        colour CHAR(7),
        FOREIGN KEY (book_id) REFERENCES tracker.books (id) ON DELETE CASCADE
    )`,
    // Things for the Reading Mosaic: the genre (yours, or a guess from a book catalogue) and the day you started
    `CREATE TABLE IF NOT EXISTS tracker.extras (
        book_id INT PRIMARY KEY,
        genre VARCHAR(20),
        genre_guess VARCHAR(20),
        guessed TINYINT NOT NULL DEFAULT 0,
        started DATE,
        FOREIGN KEY (book_id) REFERENCES tracker.books (id) ON DELETE CASCADE
    )`,
    // The page you are on in a book, and where you first logged one (to work out your pace)
    `CREATE TABLE IF NOT EXISTS tracker.progress (
        book_id INT PRIMARY KEY,
        page INT UNSIGNED NOT NULL,
        start_page INT UNSIGNED NOT NULL,
        started DATE NOT NULL,
        FOREIGN KEY (book_id) REFERENCES tracker.books (id) ON DELETE CASCADE
    )`,
    // Your Goodreads reviews. "whole" is 0 when the sync has only seen how one starts.
    `CREATE TABLE IF NOT EXISTS tracker.reviews (
        book_id INT PRIMARY KEY,
        review TEXT NOT NULL,
        whole TINYINT NOT NULL,
        FOREIGN KEY (book_id) REFERENCES tracker.books (id) ON DELETE CASCADE
    )`,
    // Books you want but don't have. Kept apart from tracker.books, so imports never touch it.
    `CREATE TABLE IF NOT EXISTS tracker.wishlist (
        id INT AUTO_INCREMENT PRIMARY KEY,
        isbn VARCHAR(20),
        title VARCHAR(500) NOT NULL,
        author VARCHAR(255) NOT NULL,
        pages INT,
        cover_url VARCHAR(500),
        price VARCHAR(30) NOT NULL DEFAULT '',
        link VARCHAR(500) NOT NULL DEFAULT '',
        added DATE NOT NULL
    )`,
    // Suggestions on Discover you said you are not interested in
    `CREATE TABLE IF NOT EXISTS tracker.dismissed (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(500) NOT NULL,
        author VARCHAR(255) NOT NULL
    )`,
    // Reading sessions timed with the hourglass
    `CREATE TABLE IF NOT EXISTS tracker.sessions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        book_id INT,
        day DATE NOT NULL,
        minutes SMALLINT UNSIGNED NOT NULL,
        FOREIGN KEY (book_id) REFERENCES tracker.books (id) ON DELETE SET NULL
    )`
];

// Columns added after phase 1; existing tables get them on the next start
const ADDED_COLUMNS = {
    shelves: {
        kind: "VARCHAR(10) NOT NULL DEFAULT 'goodreads'",
        rule_status: 'VARCHAR(32)',
        rule_tag: 'VARCHAR(100)',
        rule_rating: 'TINYINT',
        rule_owned: 'TINYINT NOT NULL DEFAULT 0',
        wood: 'VARCHAR(8)',
        lights: 'TINYINT NOT NULL DEFAULT 0',
        hidden: 'TINYINT NOT NULL DEFAULT 0'
    },
    extras: {
        finished: 'DATE'
    },
    books: {
        colour: 'CHAR(7)',
        aspect: 'DECIMAL(4,2)'
    }
};

const COLUMNS = ['goodreads_id', 'title', 'author', 'isbn', 'pages', 'cover_url', 'my_rating',
    'avg_rating', 'status', 'date_read', 'date_added', 'library_table'];

// today, where you are (see lib/timezone)
const todayHere = () => new Date().toLocaleDateString('en-CA');

function createStore(db) {
    let ready = null;

    async function migrate() {
        for (const sql of TABLES) await db.query(sql);
        for (const [table, columns] of Object.entries(ADDED_COLUMNS)) {
            const [existing] = await db.query(
                "SELECT column_name AS name FROM information_schema.columns WHERE table_schema = 'tracker' AND table_name = ?",
                [table]
            );
            const have = new Set(existing.map((c) => c.name.toLowerCase()));
            for (const [name, type] of Object.entries(columns)) {
                if (!have.has(name)) await db.query(`ALTER TABLE tracker.${table} ADD COLUMN ${name} ${type}`);
            }
        }
        // Spine colours are measured by the page; clearing them after the rule
        // changes makes it measure every cover again
        const [[rule]] = await db.query("SELECT value FROM tracker.settings WHERE name = 'colour_rule'");
        if (!rule || rule.value !== '2') {
            await db.query('UPDATE tracker.books SET colour = NULL');
            await db.query("REPLACE INTO tracker.settings (name, value) VALUES ('colour_rule', '2')");
        }
        // Covers from Open Library were cleared once, when Goodreads took over. Those looked up since are kept.
        const [[purged]] = await db.query("SELECT value FROM tracker.settings WHERE name = 'covers_cleared'");
        if (!purged) {
            await db.query("UPDATE tracker.books SET cover_url = NULL WHERE cover_url LIKE 'https://covers.openlibrary.org/%'");
            await db.query("REPLACE INTO tracker.settings (name, value) VALUES ('covers_cleared', '1')");
        }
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

    // A book added by barcode has a made-up Goodreads id starting "s". When the same book later
    // arrives from Goodreads, it takes the real id, so it is updated rather than added twice.
    async function adoptScanned(conn, book) {
        if (!book.goodreadsId) return;
        const [scanned] = await conn.query("SELECT id, title, author, isbn FROM tracker.books WHERE goodreads_id LIKE 's%'");
        const mine = scanned.find((row) => sameBook(row, book));
        if (!mine) return;
        const [taken] = await conn.query('SELECT id FROM tracker.books WHERE goodreads_id = ?', [book.goodreadsId]);
        if (!taken.length) await conn.query('UPDATE tracker.books SET goodreads_id = ? WHERE id = ?', [book.goodreadsId, mine.id]);
    }

    // Notes what you chose; a null leaves the earlier choice as it was
    function choose(conn, id, status, rating) {
        return conn.query(
            `INSERT INTO tracker.choices (book_id, status, rating) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE status = COALESCE(VALUES(status), status), rating = COALESCE(VALUES(rating), rating)`,
            [id, status, rating]);
    }

    // What you set here stands over what Goodreads sends, until Goodreads says the same
    async function yours(conn, id, status, rating) {
        const [[mine]] = await conn.query('SELECT status, rating FROM tracker.choices WHERE book_id = ?', [id]);
        if (!mine) return { status, rating, kept: false };
        const ownStatus = mine.status !== null && mine.status !== status ? mine.status : null;
        const ownRating = mine.rating !== null && mine.rating !== (rating || 0) ? mine.rating : null;
        if (ownStatus === null && ownRating === null) await conn.query('DELETE FROM tracker.choices WHERE book_id = ?', [id]);
        else await conn.query('UPDATE tracker.choices SET status = ?, rating = ? WHERE book_id = ?', [ownStatus, ownRating, id]);
        return { status: ownStatus ?? status, rating: ownRating ?? rating, kept: ownStatus !== null || ownRating !== null };
    }

    // The shelves Goodreads sent, with its reading status swapped for yours
    const moved = (shelves, from, to, statuses) => (to === from ? shelves : [...shelves.filter((s) => s !== from && s !== to && !statuses.includes(s)), to]);

    // From the export the review is complete (and an empty one means you removed it). From the sync
    // only its opening arrives, which must not replace the complete text it came from.
    async function saveReview(conn, id, review, whole) {
        if (review === undefined) return;
        if (!review) {
            if (whole) await conn.query('DELETE FROM tracker.reviews WHERE book_id = ?', [id]);
            return;
        }
        if (!whole) {
            const [[old]] = await conn.query('SELECT review, whole FROM tracker.reviews WHERE book_id = ?', [id]);
            if (old && old.whole && startsWith(old.review, review)) return;
        }
        await conn.query('REPLACE INTO tracker.reviews (book_id, review, whole) VALUES (?, ?, ?)', [id, review.slice(0, 16000), whole ? 1 : 0]);
    }

    return {
        ensure,
        // After a restore the tables may be older than this version: set them up again on the next request
        forget() { ready = null; },

        // The review of a book and what is needed to link to it on Goodreads
        async goodreadsFor(id) {
            await ensure();
            const [[row]] = await db.query(
                `SELECT b.goodreads_id, b.isbn, b.title, b.author, b.my_rating AS rating, r.review, r.whole
                 FROM tracker.books b LEFT JOIN tracker.reviews r ON r.book_id = b.id WHERE b.id = ?`, [id]);
            return row || null;
        },

        // A book added by barcode isn't on Goodreads, so this app decides that you are reading it
        async startReading(id) {
            await transaction(async (conn) => {
                const [result] = await conn.query(
                    "UPDATE tracker.books SET status = 'currently-reading' WHERE id = ? AND goodreads_id LIKE 's%' AND status <> 'currently-reading'", [id]);
                if (!result.affectedRows) return;
                await conn.query(
                    `DELETE FROM tracker.shelf_books WHERE book_id = ? AND shelf_id IN
                     (SELECT id FROM tracker.shelves WHERE kind = 'goodreads' AND name IN ('read', 'to-read'))`, [id]);
                const shelf = await goodreadsShelfId(conn, 'currently-reading');
                await conn.query('INSERT IGNORE INTO tracker.shelf_books (shelf_id, book_id) VALUES (?, ?)', [shelf, id]);
            });
        },

        // "I finished it" on the home page: moves the book you are reading to the read shelf, dated today
        async finishBook(id, today) {
            await transaction(async (conn) => {
                const [result] = await conn.query(
                    "UPDATE tracker.books SET status = 'read', date_read = ? WHERE id = ? AND status = 'currently-reading'", [today, id]);
                if (!result.affectedRows) throw new ShelfError('You are not reading that book.');
                await conn.query(
                    `DELETE FROM tracker.shelf_books WHERE book_id = ? AND shelf_id IN
                     (SELECT id FROM tracker.shelves WHERE kind = 'goodreads' AND name IN ('currently-reading', 'to-read'))`, [id]);
                const shelf = await goodreadsShelfId(conn, 'read');
                await conn.query('INSERT IGNORE INTO tracker.shelf_books (shelf_id, book_id) VALUES (?, ?)', [shelf, id]);
                // an end date left from an earlier reading would otherwise hide today's
                await conn.query('UPDATE tracker.extras SET finished = ? WHERE book_id = ? AND finished IS NOT NULL', [today, id]);
                await conn.query('DELETE FROM tracker.progress WHERE book_id = ?', [id]);
                await choose(conn, id, 'read', null);
            });
        },

        // All your reviews, the most recently read book first
        async reviews() {
            await ensure();
            const [rows] = await db.query(
                `SELECT b.title, b.author, b.cover_url AS cover, b.my_rating AS rating, r.review, r.whole
                 FROM tracker.reviews r JOIN tracker.books b ON b.id = r.book_id
                 ORDER BY b.date_read IS NULL, b.date_read DESC, b.title`);
            return rows.map((r) => ({ ...r, whole: !!r.whole, stars: r.rating ? '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating) : '' }));
        },

        async allBooks() {
            await ensure();
            const [rows] = await db.query('SELECT id, goodreads_id, title, author, isbn, status, my_rating, library_table, cover_url AS cover FROM tracker.books');
            return rows;
        },

        // Takes back a book added by barcode. Books from Goodreads can't be removed this way.
        // Books lacking pages, an ISBN or a cover, for the clean-up page
        async incompleteBooks() {
            await ensure();
            const [rows] = await db.query(
                `SELECT id, title, author, isbn, pages, cover_url AS cover FROM tracker.books
                 WHERE pages IS NULL OR pages = 0 OR isbn IS NULL OR isbn = '' OR cover_url IS NULL OR cover_url = ''
                 ORDER BY title LIMIT 300`);
            return rows;
        },

        // Sets only what is given; the Goodreads sync keeps these because it never blanks them
        async fixBook(id, { pages, isbn, cover }) {
            await ensure();
            const sets = [], values = [];
            if (pages) { sets.push('pages = ?'); values.push(pages); }
            if (isbn) { sets.push('isbn = ?'); values.push(isbn); }
            if (cover) { sets.push('cover_url = ?'); values.push(cover); }
            if (!sets.length) return;
            await db.query(`UPDATE tracker.books SET ${sets.join(', ')} WHERE id = ?`, [...values, id]);
        },

        async removeScanned(id) {
            await ensure();
            const [result] = await db.query("DELETE FROM tracker.books WHERE id = ? AND goodreads_id LIKE 's%'", [id]);
            if (!result.affectedRows) throw new ShelfError('Only a book you scanned in can be removed here.');
        },

        // A new title or writer for a book added here. Goodreads books are left alone: a sync would undo it.
        async renameAdded(id, { title, author }) {
            await ensure();
            await db.query("UPDATE tracker.books SET title = ?, author = ? WHERE id = ? AND goodreads_id LIKE 's%'", [title, author, id]);
        },

        async wishlist() {
            await ensure();
            const [rows] = await db.query(
                `SELECT id, isbn, title, author, pages, cover_url AS cover, price, link,
                 DATE_FORMAT(added, '%Y-%m-%d') AS added FROM tracker.wishlist ORDER BY added DESC, id DESC`);
            return rows;
        },

        async addWish(wish) {
            await ensure();
            const [result] = await db.query(
                'INSERT INTO tracker.wishlist (isbn, title, author, pages, cover_url, price, link, added) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [wish.isbn, wish.title, wish.author, wish.pages, wish.coverUrl, wish.price, wish.link, todayHere()]);
            return result.insertId;
        },

        async updateWish(id, { price, link }) {
            await ensure();
            await db.query('UPDATE tracker.wishlist SET price = ?, link = ? WHERE id = ?', [price, link, id]);
        },

        async removeWish(id) {
            await ensure();
            await db.query('DELETE FROM tracker.wishlist WHERE id = ?', [id]);
        },

        async dismissed() {
            await ensure();
            const [rows] = await db.query('SELECT id, title, author FROM tracker.dismissed');
            return rows;
        },

        async dismiss(title, author) {
            await ensure();
            const [result] = await db.query('INSERT INTO tracker.dismissed (title, author) VALUES (?, ?)', [title, author]);
            return result.insertId;
        },

        async restore(id) {
            await ensure();
            await db.query('DELETE FROM tracker.dismissed WHERE id = ?', [id]);
        },

        async addScanned(book) {
            let id;
            await transaction(async (conn) => {
                const key = book.isbn || `${book.title}|${book.author}`;
                const [result] = await conn.query(
                    `INSERT INTO tracker.books (goodreads_id, title, author, isbn, pages, cover_url, status, date_added, library_table, date_read)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, IF(? = 'read', ?, NULL)))`,
                    [`s${createHash('sha1').update(key).digest('hex').slice(0, 19)}`, book.title, book.author, book.isbn,
                        book.pages, book.coverUrl, book.status, todayHere(), book.libraryTable, book.finished || null, book.undated ? '' : book.status, todayHere()]);
                id = result.insertId;
                const shelf = await goodreadsShelfId(conn, book.status);
                await conn.query('INSERT IGNORE INTO tracker.shelf_books (shelf_id, book_id) VALUES (?, ?)', [shelf, id]);
            });
            return id;
        },

        // Mirrors the Goodreads books in one transaction. Books that are gone from
        // the export are removed only when it holds the whole library. Your own
        // shelves are never touched, apart from losing books removed that way.
        async save(books, complete) {
            await transaction(async (conn) => {
                const shelfIds = new Map();

                for (const book of books) {
                    await adoptScanned(conn, book);
                    const values = [book.goodreadsId, book.title, book.author, book.isbn, book.pages, book.coverUrl,
                        book.myRating, book.avgRating, book.status, book.dateRead, book.dateAdded, book.libraryTable];
                    // The export has no covers, so keep the ones already found
                    const update = COLUMNS.slice(1)
                        .map((c) => (['cover_url', 'date_read', 'isbn', 'pages'].includes(c) ? `${c} = COALESCE(VALUES(${c}), ${c})`
                            : c === 'library_table' ? `${c} = IF(VALUES(${c}) IS NULL AND ${c} = 'my copy', ${c}, VALUES(${c}))`
                                : `${c} = VALUES(${c})`))
                        .join(', ');
                    await conn.query(
                        `INSERT INTO tracker.books (${COLUMNS.join(', ')}) VALUES (?)
                         ON DUPLICATE KEY UPDATE ${update}`,
                        [values]
                    );
                    const [[{ id }]] = await conn.query('SELECT id FROM tracker.books WHERE goodreads_id = ?', [book.goodreadsId]);
                    await saveReview(conn, id, book.review, true);

                    const now = await yours(conn, id, book.status, book.myRating);
                    if (now.kept) await conn.query('UPDATE tracker.books SET status = ?, my_rating = ? WHERE id = ?', [now.status, now.rating, id]);

                    const wanted = [];
                    for (const name of moved(book.shelves, book.status, now.status, [])) {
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
                    await conn.query('DELETE FROM tracker.books WHERE goodreads_id NOT IN (?) AND goodreads_id NOT LIKE \'s%\'', [books.map((b) => b.goodreadsId)]);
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

        // Everything a sync can change, to tell whether one did
        async snapshot() {
            await ensure();
            const [books] = await db.query('SELECT id, status, my_rating, cover_url FROM tracker.books ORDER BY id');
            const [places] = await db.query('SELECT shelf_id, book_id FROM tracker.shelf_books ORDER BY shelf_id, book_id');
            const [words] = await db.query('SELECT book_id, review FROM tracker.reviews ORDER BY book_id');
            return JSON.stringify([books, places, words]);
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

        // Adds and updates books read from the shelf widget. "complete" names the shelves that were
        // read in full: books gone from those are taken off. A book is deleted only when every
        // reading-status shelf was read in full and it is on none of them. Returns how many were.
        async merge(books, statuses, complete = []) {
            let removed = 0;
            await transaction(async (conn) => {
                const shelfIds = new Map();
                const seen = [];
                const onShelf = new Map(complete.map((name) => [name, [0]]));

                for (const book of books) {
                    const status = book.shelves.find((s) => statuses.includes(s));
                    await adoptScanned(conn, book);
                    const [found] = await conn.query(
                        'SELECT id FROM tracker.books WHERE goodreads_id = ? OR (? IS NULL AND title = ? AND author = ?) LIMIT 1',
                        [book.goodreadsId, book.goodreadsId, book.title, book.author]
                    );
                    let id = found.length ? found[0].id : null;
                    let now = { status, rating: book.myRating };
                    let shelves = book.shelves;
                    if (id) {
                        now = await yours(conn, id, status, book.myRating);
                        shelves = moved(shelves, status, now.status, statuses);
                        await conn.query(
                            // a large Open Library cover was put there for being sharper than Goodreads', so it stays
                            // date_read comes first, while status still holds the old value
                            `UPDATE tracker.books SET
                             date_read = IF(? = 'read' AND status <> 'read',
                                 IF(status = 'currently-reading', ?, COALESCE(date_read, ?)), date_read),
                             cover_url = IF(cover_url LIKE 'https://covers.openlibrary.org/%-L.jpg' OR cover_url LIKE '/tracker/covers/%', cover_url, COALESCE(?, cover_url)), my_rating = ?,
                             status = COALESCE(?, status) WHERE id = ?`,
                            [now.status || null, todayHere(), todayHere(), book.coverUrl, now.rating, now.status || null, id]
                        );
                    } else {
                        const [result] = await conn.query(
                            // one already on the read shelf when first seen counts as finished today, so it shows up in the mosaic
                            `INSERT INTO tracker.books (goodreads_id, title, author, cover_url, my_rating, status, date_added, library_table, date_read)
                             VALUES (?, ?, ?, ?, ?, ?, ?, ?, IF(? = 'read', ?, NULL))`,
                            [book.goodreadsId || `w${createHash('sha1').update(`${book.title}|${book.author}`).digest('hex').slice(0, 19)}`,
                                book.title, book.author, book.coverUrl, book.myRating, status || 'read', todayHere(), book.libraryTable, status || 'read', todayHere()]
                        );
                        id = result.insertId;
                    }

                    seen.push(id);
                    for (const name of shelves) onShelf.get(name)?.push(id);
                    await saveReview(conn, id, book.review, false);

                    for (const name of shelves) {
                        if (!shelfIds.has(name)) shelfIds.set(name, await goodreadsShelfId(conn, name));
                        await conn.query('INSERT IGNORE INTO tracker.shelf_books (shelf_id, book_id) VALUES (?, ?)',
                            [shelfIds.get(name), id]);
                    }
                    // A book has one reading status, so take it off the others
                    if (now.status) {
                        await conn.query(
                            `DELETE FROM tracker.shelf_books WHERE book_id = ? AND shelf_id IN
                             (SELECT id FROM tracker.shelves WHERE kind = 'goodreads' AND name IN (?) AND name <> ?)`,
                            [id, statuses, now.status]
                        );
                    }
                }

                // Only books that came from Goodreads (their ids are numbers); scanned ones stay
                for (const [name, ids] of onShelf) {
                    await conn.query(
                        `DELETE sb FROM tracker.shelf_books sb
                         JOIN tracker.shelves s ON s.id = sb.shelf_id JOIN tracker.books b ON b.id = sb.book_id
                         WHERE s.kind = 'goodreads' AND s.name = ? AND b.goodreads_id REGEXP '^[0-9]+$' AND b.id NOT IN (?)`,
                        [name, ids]);
                }
                if (seen.length && statuses.every((s) => onShelf.has(s))) {
                    // anything you have written about a book keeps it
                    const [result] = await conn.query(
                        `DELETE FROM tracker.books WHERE goodreads_id REGEXP '^[0-9]+$' AND id NOT IN (?)
                         AND id NOT IN (SELECT book_id FROM tracker.details
                             WHERE COALESCE(note, '') <> '' OR COALESCE(quotes, '') <> '')`,
                        [seen]);
                    removed = result.affectedRows;
                }
            });
            return removed;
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

        async count(shelf, q) {
            await ensure();
            const { from, params } = fromSearch(shelf, q);
            const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total ${from}`, params);
            return total;
        },

        async books(shelf, limit, offset, q, chosen) {
            await ensure();
            const { from, params } = fromSearch(shelf, q);
            const [rows] = await db.query(
                `SELECT b.* ${from} ORDER BY ${orderBy(shelf, chosen)} LIMIT ? OFFSET ?`,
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
        },

        async moveBook(bookId, from, to) {
            await this.addBook(to, bookId);
            if (from && from !== to) {
                await db.query(
                    `DELETE FROM tracker.shelf_books WHERE shelf_id = ? AND book_id = ?
                     AND shelf_id IN (SELECT id FROM tracker.shelves WHERE kind = 'custom')`,
                    [from, bookId]
                );
            }
        },

        // Every shelf with its books and saved arrangement, and every book once
        async bookcase() {
            const shelves = [];
            for (const shelf of await this.shelves()) {
                const { from, params } = fromShelf(shelf);
                const [ids] = await db.query(`SELECT b.id ${from} ORDER BY b.date_added DESC, b.id`, params);
                const [layout] = await db.query(
                    'SELECT book_id, decor, orientation FROM tracker.layout WHERE shelf_id = ? ORDER BY position',
                    [shelf.id]
                );
                shelves.push({ shelf, bookIds: ids.map((r) => r.id), layout });
            }
            const [rows] = await db.query(
                `SELECT b.id, b.title, b.author, b.pages, b.cover_url AS cover, b.colour, b.aspect, b.my_rating AS rating, b.status,
                 DATE_FORMAT(COALESCE(e.finished, b.date_read), '%Y-%m-%d') AS finished,
                 (s.book_id IS NOT NULL) AS spine, d.colour AS custom, d.signed,
                 IF(b.status = 'currently-reading', p.page, NULL) AS page
                 FROM tracker.books b LEFT JOIN tracker.spines s ON s.book_id = b.id
                 LEFT JOIN tracker.details d ON d.book_id = b.id
                 LEFT JOIN tracker.progress p ON p.book_id = b.id
                 LEFT JOIN tracker.extras e ON e.book_id = b.id`
            );
            const books = Object.fromEntries(rows.map((b) => [b.id, { ...b, aspect: Number(b.aspect) || 0, spine: !!b.spine, signed: !!b.signed }]));
            return { shelves, books };
        },

        // Replaces one shelf's arrangement. Books that aren't on it are ignored.
        async saveLayout(shelfId, items) {
            await transaction(async (conn) => {
                const shelf = await findShelf(conn, 'id', shelfId);
                if (!shelf) throw new ShelfError('That shelf no longer exists.');
                const { from, params } = fromShelf(shelf);
                const [ids] = await conn.query(`SELECT b.id ${from}`, params);
                const on = new Set(ids.map((r) => r.id));
                const rows = items.filter((i) => i.decor || on.has(i.book))
                    .map((i, position) => [shelfId, position, i.book || null, i.decor || null, i.o || 'upright']);
                await conn.query('DELETE FROM tracker.layout WHERE shelf_id = ?', [shelfId]);
                if (rows.length) {
                    await conn.query('INSERT INTO tracker.layout (shelf_id, position, book_id, decor, orientation) VALUES ?', [rows]);
                }
            });
        },

        async shelfOptions(id, { wood, lights, hidden }) {
            await ensure();
            await db.query('UPDATE tracker.shelves SET wood = ?, lights = ?, hidden = ? WHERE id = ?', [wood, lights, hidden, id]);
        },

        async saveLooks(books) {
            await ensure();
            for (const b of books) {
                await db.query('UPDATE tracker.books SET colour = ?, aspect = ? WHERE id = ?', [b.colour, b.aspect, b.id]);
            }
        },

        // The stars and reading status you set in the Edit box
        async setChoice(bookId, status, rating) {
            await transaction(async (conn) => {
                const [[book]] = await conn.query('SELECT status, my_rating FROM tracker.books WHERE id = ?', [bookId]);
                const newStatus = status !== book.status;
                const newRating = rating !== (book.my_rating || 0);
                if (!newStatus && !newRating) return;
                const finished = book.status === 'currently-reading' && status === 'read' ? todayHere() : null;
                await conn.query('UPDATE tracker.books SET status = ?, my_rating = ?, date_read = COALESCE(?, date_read) WHERE id = ?',
                    [status, rating || null, finished, bookId]);
                await choose(conn, bookId, newStatus ? status : null, newRating ? rating : null);
                if (!newStatus) return;
                if (finished) await conn.query('UPDATE tracker.extras SET finished = ? WHERE book_id = ? AND finished IS NOT NULL', [finished, bookId]);
                if (status === 'read') await conn.query('DELETE FROM tracker.progress WHERE book_id = ?', [bookId]);
                const [all] = await conn.query('SELECT DISTINCT status FROM tracker.books');
                await conn.query(
                    `DELETE FROM tracker.shelf_books WHERE book_id = ? AND shelf_id IN
                     (SELECT id FROM tracker.shelves WHERE kind = 'goodreads' AND name IN (?))`,
                    [bookId, [...STATUSES, book.status, ...all.map((s) => s.status)]]);
                const shelf = await goodreadsShelfId(conn, status);
                await conn.query('INSERT IGNORE INTO tracker.shelf_books (shelf_id, book_id) VALUES (?, ?)', [shelf, bookId]);
            });
        },

        // What the Edit box shows for a book
        async editable(bookId) {
            await ensure();
            const [rows] = await db.query(
                `SELECT b.id, b.title, b.status, COALESCE(b.my_rating, 0) AS rating, DATE_FORMAT(COALESCE(e.finished, b.date_read), '%Y-%m-%d') AS finished,
                 DATE_FORMAT(e.started, '%Y-%m-%d') AS started, (c.book_id IS NOT NULL) AS own
                 FROM tracker.books b LEFT JOIN tracker.extras e ON e.book_id = b.id
                 LEFT JOIN tracker.covers c ON c.book_id = b.id WHERE b.id = ?`, [bookId]);
            return rows.length ? { ...rows[0], own: !!rows[0].own } : null;
        },

        // Your date stands over Goodreads' one; with none of yours, theirs shows again
        async setFinished(bookId, day) {
            await ensure();
            await db.query('INSERT INTO tracker.extras (book_id, finished) VALUES (?, ?) ON DUPLICATE KEY UPDATE finished = VALUES(finished)', [bookId, day]);
        },

        async saveCover(bookId, mime, image) {
            await transaction(async (conn) => {
                const [[book]] = await conn.query('SELECT cover_url FROM tracker.books WHERE id = ?', [bookId]);
                // a second upload keeps the first one's note of what was there before
                await conn.query(
                    `INSERT INTO tracker.covers (book_id, mime, image, previous) VALUES (?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE mime = VALUES(mime), image = VALUES(image)`,
                    [bookId, mime, image, book.cover_url]);
                await conn.query('UPDATE tracker.books SET cover_url = ? WHERE id = ?', [`/tracker/covers/${bookId}?v=${Date.now()}`, bookId]);
            });
        },

        async deleteCover(bookId) {
            await transaction(async (conn) => {
                const [[mine]] = await conn.query('SELECT previous FROM tracker.covers WHERE book_id = ?', [bookId]);
                if (!mine) return;
                await conn.query('UPDATE tracker.books SET cover_url = ? WHERE id = ?', [mine.previous, bookId]);
                await conn.query('DELETE FROM tracker.covers WHERE book_id = ?', [bookId]);
            });
        },

        async cover(bookId) {
            await ensure();
            const [rows] = await db.query('SELECT mime, image FROM tracker.covers WHERE book_id = ?', [bookId]);
            return rows[0] || null;
        },

        async saveSpine(bookId, mime, image) {
            await ensure();
            const [[book]] = await db.query('SELECT id FROM tracker.books WHERE id = ?', [bookId]);
            if (!book) throw new ShelfError('That book no longer exists.');
            await db.query(
                `INSERT INTO tracker.spines (book_id, mime, image) VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE mime = VALUES(mime), image = VALUES(image)`,
                [bookId, mime, image]
            );
        },

        async spine(bookId) {
            await ensure();
            const [rows] = await db.query('SELECT mime, image FROM tracker.spines WHERE book_id = ?', [bookId]);
            return rows[0] || null;
        },

        async readBooks() {
            await ensure();
            const [rows] = await db.query(
                `SELECT b.id, b.title, b.author, b.pages, b.cover_url AS cover, b.my_rating AS rating,
                 DATE_FORMAT(COALESCE(e.finished, b.date_read), '%Y-%m-%d') AS dateRead
                 FROM tracker.books b LEFT JOIN tracker.extras e ON e.book_id = b.id WHERE b.status = 'read'`
            );
            return rows;
        },

        async quotes() {
            await ensure();
            const [rows] = await db.query(
                `SELECT b.title, b.author, d.quotes FROM tracker.details d
                 JOIN tracker.books b ON b.id = d.book_id WHERE d.quotes <> ''`
            );
            return rows;
        },

        async addSession({ book, day, minutes }) {
            await ensure();
            // a book that has gone meanwhile leaves the session without one
            await db.query('INSERT INTO tracker.sessions (book_id, day, minutes) VALUES ((SELECT id FROM tracker.books WHERE id = ?), ?, ?)',
                [book, day, minutes]);
        },

        async sessions(year) {
            await ensure();
            const [rows] = await db.query(
                `SELECT s.id, DATE_FORMAT(s.day, '%Y-%m-%d') AS day, s.minutes, b.title
                 FROM tracker.sessions s LEFT JOIN tracker.books b ON b.id = s.book_id
                 WHERE YEAR(s.day) = ? ORDER BY s.day DESC, s.id DESC`,
                [year]
            );
            return rows;
        },

        async deleteSession(sessionId) {
            await ensure();
            await db.query('DELETE FROM tracker.sessions WHERE id = ?', [sessionId]);
        },

        // Where you are in a book, or null
        async progress(bookId) {
            await ensure();
            const [rows] = await db.query(
                `SELECT p.page, p.start_page AS startPage, DATE_FORMAT(p.started, '%Y-%m-%d') AS started, b.pages
                 FROM tracker.books b LEFT JOIN tracker.progress p ON p.book_id = b.id WHERE b.id = ?`, [bookId]);
            if (!rows[0]) throw new ShelfError('That book no longer exists.');
            return rows[0].page === null ? { pages: rows[0].pages, page: null } : rows[0];
        },

        // Logs the page you are on (0 clears it). The first page logged is where the pace is measured from;
        // going back to an earlier page starts the measuring again.
        async saveProgress(bookId, page, today) {
            await ensure();
            const [[book]] = await db.query('SELECT id FROM tracker.books WHERE id = ?', [bookId]);
            if (!book) throw new ShelfError('That book no longer exists.');
            if (!page) {
                await db.query('DELETE FROM tracker.progress WHERE book_id = ?', [bookId]);
                return;
            }
            const [[old]] = await db.query('SELECT page, start_page AS startPage FROM tracker.progress WHERE book_id = ?', [bookId]);
            if (old && page >= old.page) {
                await db.query('UPDATE tracker.progress SET page = ? WHERE book_id = ?', [page, bookId]);
            } else {
                await db.query('REPLACE INTO tracker.progress (book_id, page, start_page, started) VALUES (?)', [[bookId, page, page, today]]);
            }
        },

        // Every book you are reading now, whether or not a page has been logged yet (for the home page)
        async currentBooks() {
            await ensure();
            const [rows] = await db.query(
                `SELECT b.id, b.title, b.author, b.pages, b.cover_url AS cover, p.page, p.start_page AS startPage,
                 DATE_FORMAT(p.started, '%Y-%m-%d') AS started
                 FROM tracker.books b LEFT JOIN tracker.progress p ON p.book_id = b.id
                 WHERE b.status = 'currently-reading' ORDER BY p.page IS NULL, b.title`);
            return rows;
        },

        // Books you are reading now, with the page you are on
        async reading() {
            await ensure();
            const [rows] = await db.query(
                `SELECT b.id, b.title, b.author, b.pages, b.cover_url AS cover, p.page, p.start_page AS startPage,
                 DATE_FORMAT(p.started, '%Y-%m-%d') AS started
                 FROM tracker.books b JOIN tracker.progress p ON p.book_id = b.id WHERE b.status = 'currently-reading' ORDER BY b.title`);
            return rows;
        },

        // Every book, for working out what comes next in a series
        async seriesBooks() {
            await ensure();
            const [rows] = await db.query("SELECT id, title, author, status, DATE_FORMAT(date_read, '%Y-%m-%d') AS dateRead FROM tracker.books");
            return rows;
        },

        // The books you gave 4 or 5 stars with what is known of their genre, the latest read first
        async likedGenreRows() {
            await ensure();
            const [rows] = await db.query(
                `SELECT b.title, b.author, b.my_rating, e.genre, e.genre_guess AS hardcover,
                 (SELECT GROUP_CONCAT(s.name SEPARATOR 0x1f) FROM tracker.shelf_books sb JOIN tracker.shelves s ON s.id = sb.shelf_id WHERE sb.book_id = b.id AND s.kind = 'goodreads') AS shelves
                 FROM tracker.books b LEFT JOIN tracker.extras e ON e.book_id = b.id WHERE b.my_rating >= 4 ORDER BY b.date_read DESC, b.id DESC`);
            return rows;
        },

        // The books finished in a year, each with its genre and start day, oldest first
        async mosaicBooks(year) {
            await ensure();
            const [rows] = await db.query(
                `SELECT b.id, b.title, b.author, b.pages, b.cover_url AS cover, b.my_rating AS rating, DATE_FORMAT(COALESCE(e.finished, b.date_read), '%Y-%m-%d') AS dateRead, e.finished IS NOT NULL AS finishedSet,
                 e.genre, (SELECT GROUP_CONCAT(s.name SEPARATOR 0x1f) FROM tracker.shelf_books sb JOIN tracker.shelves s ON s.id = sb.shelf_id WHERE sb.book_id = b.id AND s.kind = 'goodreads') AS shelves, e.genre_guess AS hardcover,
                 DATE_FORMAT(e.started, '%Y-%m-%d') AS started
                 FROM tracker.books b LEFT JOIN tracker.extras e ON e.book_id = b.id
                 WHERE b.status = 'read' AND YEAR(COALESCE(e.finished, b.date_read)) = ? ORDER BY COALESCE(e.finished, b.date_read), b.id`, [year]);
            return rows;
        },

        async mosaicYears() {
            await ensure();
            const [rows] = await db.query("SELECT DISTINCT YEAR(COALESCE(e.finished, b.date_read)) AS year FROM tracker.books b LEFT JOIN tracker.extras e ON e.book_id = b.id WHERE b.status = 'read' AND COALESCE(e.finished, b.date_read) IS NOT NULL");
            return rows.map((r) => r.year);
        },

        async saveExtras(bookId, { genre, started, finished }) {
            await ensure();
            const [[book]] = await db.query('SELECT id FROM tracker.books WHERE id = ?', [bookId]);
            if (!book) throw new ShelfError('That book no longer exists.');
            await db.query(
                'INSERT INTO tracker.extras (book_id, genre, started, finished) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE genre = VALUES(genre), started = VALUES(started), finished = VALUES(finished)',
                [bookId, genre, started, finished]);
        },

        // Books not yet looked up on Hardcover (the genre_guess column holds Hardcover's answer)
        async genreWork(limit) {
            await ensure();
            const [rows] = await db.query(
                `SELECT b.id, b.isbn, b.title, b.author FROM tracker.books b LEFT JOIN tracker.extras e ON e.book_id = b.id
                 WHERE COALESCE(e.guessed, 0) = 0 ORDER BY b.status = 'read' DESC, b.id LIMIT ?`, [limit]);
            return rows;
        },

        async saveHardcover(bookId, genre) {
            await ensure();
            await db.query(
                'INSERT INTO tracker.extras (book_id, genre_guess, guessed) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE genre_guess = VALUES(genre_guess), guessed = 1',
                [bookId, genre]);
        },

        async details(bookId) {
            await ensure();
            const [rows] = await db.query(
                `SELECT note, quotes, signed, times_read AS 'reads', colour
                 FROM tracker.details WHERE book_id = ?`,
                [bookId]
            );
            const found = rows[0] || { note: '', quotes: '', signed: 0, reads: 0, colour: null };
            return { ...found, signed: !!found.signed };
        },

        async saveDetails(bookId, d) {
            await ensure();
            const [[book]] = await db.query('SELECT id FROM tracker.books WHERE id = ?', [bookId]);
            if (!book) throw new ShelfError('That book no longer exists.');
            await db.query(
                'REPLACE INTO tracker.details (book_id, note, quotes, signed, times_read, colour) VALUES (?)',
                [[bookId, d.note, d.quotes, d.signed ? 1 : 0, d.reads, d.colour]]
            );
        },

        // Puts the book on the favourites shelf, or takes it off. The shelf is made
        // on first use and placed above the others.
        async toggleTop(bookId, name, limit) {
            await ensure();
            const [[book]] = await db.query('SELECT id FROM tracker.books WHERE id = ?', [bookId]);
            if (!book) throw new ShelfError('That book no longer exists.');
            let shelf = await findShelf(db, 'name', name);
            if (shelf && shelf.kind !== 'custom') throw new ShelfError(`Rename your “${name}” shelf first.`);
            if (!shelf) {
                await db.query(
                    `INSERT INTO tracker.shelves (name, kind, position)
                     SELECT ?, 'custom', COALESCE(MIN(position), 0) - 1 FROM tracker.shelves`,
                    [name]
                );
                shelf = await findShelf(db, 'name', name);
            }
            const [on] = await db.query('SELECT 1 FROM tracker.shelf_books WHERE shelf_id = ? AND book_id = ?', [shelf.id, bookId]);
            if (on.length) {
                await this.removeBook(shelf.id, bookId);
                return false;
            }
            const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM tracker.shelf_books WHERE shelf_id = ?', [shelf.id]);
            if (total >= limit) throw new ShelfError(`${name} is full. Take a book off it first.`);
            await this.addBook(shelf.id, bookId);
            return true;
        },

        async deleteSpine(bookId) {
            await ensure();
            await db.query('DELETE FROM tracker.spines WHERE book_id = ?', [bookId]);
        }
    };
}

module.exports = { createStore };
