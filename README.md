# 📚 My Home Library

A personal web application for cataloguing and browsing a home library collection — including books, media, anime, manga, and name references — organized by genre, category, and author.

---

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Databases](#databases)
- [Pages & Routes](#pages--routes)
- [Getting Started](#getting-started)
- [Testing](#testing)
- [Book Tracker](#book-tracker)
- [Bookcase](#bookcase)
- [Features](#features)

---

## Overview

My Home Library is a Node.js web application that serves as a personal digital catalogue. It connects to multiple MySQL databases to display, search, and manage a large collection of books (organized by genre and series), media (anime, manga, movies, shows, and videogames), author information, and name references. The UI uses a glassmorphism design system with animated background art across all pages.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js |
| Templating | Handlebars (`.hbs`) |
| Database | MySQL |
| DB Admin | phpMyAdmin |
| Styling | CSS (9 stylesheets) |
| Live Reload | livereload + connect-livereload |
| Entry Point | `app.js` |
| Schema whitelist | `lib/schema.js` |
| Tests | Node's built-in test runner (`node --test`) |

---

## Project Structure

```
Sites/
├── app.js                  # Main application entry point
├── lib/
│   └── schema.js           # Whitelist of databases/tables/columns allowed in SQL
├── test/
│   └── schema.test.js      # Unit tests for lib/schema.js (`npm test`)
├── package.json            # Project dependencies and scripts
├── package-lock.json
├── Dockerfile              # Builds the Node app image
├── docker-compose.yml      # App + MySQL + phpMyAdmin, wired together
├── docker-compose.dev.yml  # Development: auto-update the running app
├── .env.example            # Template for the required .env values
├── docker/
│   └── db/init/            # MySQL seed data (gitignored — see its own README)
├── scripts/                # Browser scripts (bookcase.js, pickup.js, share.js, stats.js, autosync.js)
├── assets/                 # Background images
│   ├── bg1.jpg – bg5.jpg   # Used across existing pages
│   ├── bg6.jpg             # Anime/Manga, Watchlist pages
│   └── bg8.jpg             # Library of Names page
├── styles/                 # CSS stylesheets
│   ├── style1.css          # Homepage
│   ├── style2.css          # Index / database selector
│   ├── style3.css          # Tables view
│   ├── style4.css          # Form (data entry)
│   ├── style5.css          # Search page
│   ├── style6.css          # Anime & Manga page
│   ├── style7.css          # Watchlist page
│   ├── style8.css          # Library of Names page
│   └── style9.css          # Row browser (/rows) page
├── views/                  # Handlebars templates
│   ├── homepage.hbs        # Home page
│   ├── index.hbs           # Database selector
│   ├── tables.hbs          # Table list view
│   ├── form.hbs            # Data entry form
│   ├── search.hbs          # Search everything
│   ├── anime-manga.hbs     # Anime & Manga browser
│   ├── watchlist.hbs       # Watchlist (shows & movies)
│   ├── names.hbs           # Library of Names
│   └── rows.hbs            # Row browser (paginate, edit, delete)
├── vendor/                 # Third-party libraries (native/phpMyAdmin setup only)
├── phpmyadmin/             # Standalone phpMyAdmin install (native setup only, not tracked in git)
└── node_modules/           # npm dependencies
```

---

## Databases

The application draws from four MySQL databases.

### `shelf` — Book Collection

Organizes books by genre across 11 tables. All tables share the same structure: a primary key, a title column (`Title` or `Bname`), and a foreign key linking to the `Writer` database.

| Table | Title Column | Writer Column | Extra |
|---|---|---|---|
| `AncientEgypt` | Title | E_Writer | |
| `Anthology` | Bname | A_Writer | |
| `ArabianFantasy` | Title | Arabia_Writer | |
| `AsianFantasy` | Title | Asia_Writer | |
| `ChildhoodReads` | Title | CH_Writer | |
| `Classics` | Bname | C_Writer | |
| `IndiaBooks` | Title | I_Writer | |
| `MythsRetold` | Title | Myth_Writer | |
| `PenguinBooks` | Bname | Penguin_Writer | |
| `Series` | Title | Sr_Writer | Num_of_Books |
| `SingleNovel` | Bname | SN_Writer | |

---

### `Collection` — Media Collection

| Table | Description |
|---|---|
| `Anime` | Anime series and films (Name, Japanese, seasons, Type) |
| `Manga` | Manga volumes (Name, Japanese, Hepburn, Writer, Volumes) |
| `Movies` | Feature films |
| `Shows` | TV shows and series |
| `Videogames` | Video game titles |

---

### `Names` — Name Reference Database

| Table | Columns |
|---|---|
| `Female` | Name, Meanings |
| `Male` | Name, Meanings |
| `Unisex` | Name, Meanings |
| `Latin` | Phrase, Meanings |
| `Japanese` | No, Name, Gender, Meanings |

---

### `Writer` — Author Database

Stores author information linked to the `shelf` database via foreign keys across 12 tables: `Author`, `Arabia_Author`, `Asia_Author`, `C_Author`, `CH_Author`, `Egypt_Author`, `Folk_Author`, `India_Author`, `Myth_Author`, `Penguin_Author`, `Poet`, `Sr_Author`.

---

## Pages & Routes

| Route | Method | Description |
|---|---|---|
| `/` | GET | Homepage |
| `/index` | GET | Database selector |
| `/tables` | POST | Show tables in selected database |
| `/form` | POST | Data entry form for selected table |
| `/submit` | POST | Insert form data into database |
| `/tracker` | GET | Book tracker: imported books by shelf (`?shelf=&page=`) |
| `/tracker/bookcase` | GET | The visual bookcase; its changes are saved through `/tracker/bookcase/*` |
| `/tracker/books/:bookId/spine` | PUT, DELETE | Your own spine picture (JPEG, PNG or WebP, up to 1 MB) |
| `/tracker/sync` | POST | Pull new books and changes from your public Goodreads shelves |
| `/tracker/import` | POST | Import a Goodreads library export (`text/csv` body) |
| `/tracker/shelves` | POST | Add a shelf; `/:id/rename`, `/:id/delete`, `/:id/move` change one |
| `/tracker/books/:bookId/shelves` | POST | Add a book to your shelf; `/:id/remove` takes it off |
| `/search` | GET | Search every text column of every table (`?q=`) |
| `/anime-manga` | GET | Anime & Manga browser (tabbed, 25 per page; `?tab=&apage=&mpage=`) |
| `/watchlist` | GET | Watchlist — Shows & Movies (tabbed, 25 per page; `?tab=&spage=&mpage=`) |
| `/names` | GET | Library of Names page |
| `/fetch-names` | GET | Returns one page (50) of names as JSON: `{rows,total,page,pages,size}` (`?table=&page=`) |
| `/rows` | GET | Paginated, sortable, filterable view of any table (`?db=&table=&q=&sort=&dir=&page=`) |
| `/row` | PUT | Update one row, identified by its primary key (JSON body) |
| `/row` | DELETE | Delete one row, identified by its primary key (JSON body) |
| `/global-search` | GET | Redirects to `/search` (old URL) |

---

## Getting Started

There are two ways to run this project: **Docker** (recommended — works the same on macOS, Windows, and Linux, no local MySQL/PHP install needed) or **native** (Node + a local MySQL server).

### Option A: Docker (recommended, especially for Windows)

**Prerequisites:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) only.

1. Clone the repository:

```bash
git clone https://github.com/Aoishic25/My-Home-Library.git
cd My-Home-Library
```

2. Copy the env template and set a password:

```bash
cp .env.example .env
```

Edit `.env` and set `DATABASE_PASSWORD` (this becomes the MySQL root password too — leave `DATABASE_USER=root` and `DATABASE_HOST=db` as-is).

3. Bring your data with you: `docker/db/init/*.sql` is gitignored (this repo is public, and the dump contains your personal library data), so it doesn't come with `git clone`. Copy your seed file into `docker/db/init/` on the new machine yourself — privately, via USB/AirDrop/cloud drive, not through the repo. See [`docker/db/init/README.md`](docker/db/init/README.md) for how to (re)generate it from an existing MySQL install.

4. Start everything:

```bash
docker compose up
```

This builds the Node app, starts MySQL seeded from any `.sql` file in `docker/db/init/` (your existing library data), and starts phpMyAdmin — all three linked together.

5. Open:
   - App: `http://localhost:3000`
   - phpMyAdmin: `http://localhost:8000` (log in as `root` / the password you set)

Once the databases are seeded (first run), they persist in a Docker volume across restarts — the seed file is only used the first time.

#### Everyday use

On Windows, double-click `start.cmd` (Docker Desktop must be running). It starts the site and copies your saved files into it while the window stays open.

After the first-time setup above, running it again on any machine is just:

```bash
docker compose up
```

To stop it: `Ctrl+C`, or from another terminal, `docker compose down`.

| Want to... | Run |
|---|---|
| Update the running site as you save files | `docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build --watch` |
| Run in the background (no terminal tied up) | `docker compose up -d` |
| Pick up code changes | `docker compose up` (it rebuilds each time) |
| Reset the database back to the seed file | `docker compose down -v` then `docker compose up` |
| View logs while running in the background | `docker compose logs -f` |

#### Troubleshooting

- **"port is already allocated"** — something else on your machine (a local MySQL/XAMPP install, another project) is already using that port. `docker-compose.yml` doesn't publish MySQL's port to the host by default for this reason; if you hit this for port 3000 or 8000 instead, either stop the other process or change the host-side port in `docker-compose.yml` (the left number in `"3000:3000"`).
- **phpMyAdmin login says access denied, or you changed `DATABASE_PASSWORD` and it didn't take effect** — MySQL only reads `MYSQL_ROOT_PASSWORD` (sourced from `DATABASE_PASSWORD`) the *first* time it initializes its data volume. Editing `.env` afterward doesn't retroactively change the running database's password. To apply a new password, either run `docker compose down -v` (wipes and reinitializes — you'll lose anything added since the seed) or log in with the *old* password and run `ALTER USER 'root'@'%' IDENTIFIED BY 'new_password'; FLUSH PRIVILEGES;` in phpMyAdmin's SQL tab.
- **Adding a book fails with a foreign key error, or the `db` container exits with "different lower_case_table_names"** — the seed's foreign keys mix upper/lower case, so the MySQL container runs with `--lower-case-table-names=1` (set in `docker-compose.yml`). MySQL only accepts that setting when it first creates the data volume. If you have a volume from before this setting existed, run `docker compose down -v` then `docker compose up` to recreate it from the seed (anything added since the seed is lost). With this setting, Docker shows database and table names in lowercase (e.g. `shelf`, `classics`); the app matches them case-insensitively.
- **phpMyAdmin 404s** — go to `http://localhost:8000/` (the root path). The official phpMyAdmin image serves itself there, not at `/phpmyadmin`.
- Passwords are case-sensitive — double-check exact casing between what you typed and what's in `.env`.
- Stopping/starting individual containers from the Docker Desktop app's UI does **not** recreate them or re-read `.env` — use the `docker compose` commands above when you've changed configuration.

### Option B: Native (Node.js + local MySQL)

**Prerequisites:**

- [Node.js](https://nodejs.org/) (v14 or higher recommended)
- MySQL server running locally
- phpMyAdmin (optional, included in project as `phpmyadmin/`, not tracked in git)

1. Clone the repository:

```bash
git clone https://github.com/Aoishic25/My-Home-Library.git
cd My-Home-Library
```

2. Install dependencies:

```bash
npm install
```

3. Set up your MySQL databases (`Shelf`, `Collection`, `Names`, `Writer`) and import your data — if you have a seed dump (see [`docker/db/init/README.md`](docker/db/init/README.md)), restore it with:

```bash
mysql -u root -p < docker/db/init/01-seed.sql
```

4. Create a `.env` file in the root directory:

```
DATABASE_HOST=localhost
DATABASE_USER=your_username
DATABASE_PASSWORD=your_password
DATABASE=Shelf
```

Optional: `DATABASE_PORT` (default 3306), `PORT` (default 3000), and `NODE_ENV=production` to disable live reload.

5. Start the application:

```bash
node app.js
```

6. Open your browser and navigate to `http://localhost:3000`.

---

## Testing

```bash
npm test
```

Runs the unit tests in `test/` with Node's built-in test runner. There's nothing extra to install and **no database is needed**: the tests use a fake connection pool. Requires Node 18 or newer (the Docker image uses Node 20); Node 14 is fine for running the app but can't run the tests.

**What's covered** — `test/schema.test.js` exercises `lib/schema.js`, the whitelist that every database/table name passes through before it reaches SQL:

- only `Shelf`, `Collection`, `Names` and `Writer` are ever queried for and resolved; `mysql`, `information_schema` and other databases are rejected
- names match case-insensitively and resolve to their real spelling (needed with `--lower-case-table-names=1`)
- injection attempts (`Classics; DROP TABLE …`, backticks, quotes, comments), object-prototype keys (`constructor`, `__proto__`) and non-string input all resolve to `null`
- primary-key (single, composite, none), auto-increment and text-column detection
- schema caching: reuse within 30 seconds, reload after `invalidate()` or expiry, and load errors surface instead of resolving anything
- `qualified()` quotes identifiers and escapes embedded backticks

**What isn't:** the Express routes themselves and the queries they run need a live MySQL and aren't covered yet.

**Adding tests:** put new `*.test.js` files in `test/`. To see a test do its job, break the code it guards and confirm it fails.

---

## Book Tracker

Shows your Goodreads shelves inside the library, with covers, page counts and ratings. Books you also have in the `Shelf` tables are marked "In library".

**Add your books**

1. On the Goodreads website, open **My Books**, choose **Import and export**, then **Export Library**, and download the CSV file.
2. Open the **Book Tracker**, choose the file and press **Import**.

Your books are saved in the database, so you don't need to do this again for everyday changes.

**Keep them up to date**

Paste the link to your Goodreads **My Books** page on the tracker and press **Sync**. The link is remembered, and from then on opening the tracker or the bookcase syncs by itself, at most once every 3 hours; press **Sync** to do it at once. Sync reads your public shelves through Goodreads' shelf widget and picks up new books, shelf moves and ratings.

- Your Goodreads profile must be public.
- The widget shows at most 100 books per shelf from each end, so up to 200. It gives no page counts or ISBNs; import the export to fill those in.
- Sync never deletes books, and a new custom shelf is only picked up by an import.
- Goodreads doesn't offer the widget as an API, so it could stop working. (Its RSS feeds were retired in October 2026.)

The app reads the file and doesn't keep a copy. Don't add it to the repo: it lists your whole library. Covers are Goodreads' own and arrive with **Sync**; after an import the app syncs automatically if it already knows your link.

**Shelves**

Open **Manage shelves** to add, rename, reorder or delete shelves. There are three kinds:

| Kind | Filled by | What you can change here |
|---|---|---|
| Goodreads | Syncing or importing | Order only |
| Your own | The **Add** menu under each book | Name, order, books, or delete it |
| Smart (✦) | A rule: reading status, Goodreads tag, minimum rating, "in library" (all must match) | Name, order, or delete it |

Importing never changes your own or smart shelves, except that a book you remove on Goodreads leaves your shelves too. If Goodreads gains a shelf with the same name as one of yours, yours is renamed to "name (mine)".

Both are one-way (Goodreads to here). An import replaces the previous one, so books missing from the file are removed. Data is stored in its own `tracker` database, created automatically, so existing installs don't need `docker compose down -v`.

---

## Bookcase

Open **Book Tracker** on the homepage, then **Bookcase**, to see your shelves as a bookcase. Spines are designed from each cover: its main colour (the strongest colour, if the cover is mostly white), a small panel of its art, and the whole title, sized to fit. Their thickness comes from the page count.

| To | Do this |
|---|---|
| Look at a book | Tap it to lift it off the shelf in 3D. Drag to turn it, or **Turn over** for the back |
| Arrange books | Drag them. On a phone, press and hold first |
| Stand, lean or stack a book, or turn its cover out | Select it, then use the bar at the bottom, or **Stand all…** for a shelf |
| Sort a shelf | **Sort by…** author, title, colour or height |
| Move books between shelves | Drag onto one of your own shelves. From a Goodreads or smart shelf the book is added, and also stays where it was |
| Decorate | **Decorate…** (plant, lamp, sleeping cat, trailing ivy, bookend, candle, globe, cup of tea, hourglass, crystal ball, owl, framed picture, lantern, pumpkin, mantel clock), **Fairy lights** |
| Pick a ready-made look | **Theme** (dark academia, midnight sky, cottage garden and more) |
| Change the look | **Wood** (oak, walnut, painted white, metal; per shelf too), **Wall** colour and **Paper** pattern (its ink suits a light or dark wall), spines or covers |
| Use your own spine picture | Select a book, then **Spine picture…** |
| Keep favourites | Select a book, then **☆ Top 12**; the shelf is made for you |
| Note something about a book | Select it, then **Details…**: review, quotes, lent to, signed, times read, spine colour |
| Save a shelf as an image | **Save picture** above the shelf |

**My Reading** (linked from the tracker and the bookcase) shows a yearly goal, a calendar of the covers you finished, a wrap-up, and the books you have lent out. Finish dates come from the CSV import; a sync records the day it first sees a book marked read. Your notes are never changed by syncing, but an import that no longer lists a book removes them with it.

Arrangements and looks are saved in the database, so they are the same on every device. Syncing and importing keep them.

---

## Features

- View anime and manga in a tabbed interface with Series/Movie badges and Japanese titles
- Browse your Watchlist (shows and movies) in a tabbed layout
- Names, Anime/Manga and Watchlist are paginated server-side (50, 25 and 25 per page) with Prev/Next controls
- Explore the Library of Names — filter by Male, Female, Unisex, Latin, or Japanese with AJAX table loading; Japanese names include colour-coded gender badges
- Search: one box that searches titles, authors, anime, manga, names and meanings across all four databases
- Browse, edit and delete rows in any table (25 per page, sortable, filterable) — tables with a primary key get inline Edit/Delete buttons
- Safe by construction: database, table and column names are checked against the real schema (`lib/schema.js`) before they reach any SQL, so only `Shelf`, `Collection`, `Names` and `Writer` are reachable (unit-tested, see [Testing](#testing))
- Add data to any table via the dynamic form page — supports text inputs, foreign key dropdowns, and radio buttons (Type for anime, Gender for Japanese names)
- Glassmorphism UI with illustrated background art across all pages
- Live reload — the browser refreshes automatically when any `.hbs`, `.css`, or `.js` file is saved