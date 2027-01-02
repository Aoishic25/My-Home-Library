# 📚 My Home Library

A personal web application for cataloguing and browsing a home library collection — books, media, anime, manga and name references — with a Goodreads-fed book tracker, a visual bookcase and a reading journal.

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
- [Discover](#discover)
- [Reading challenge](#reading-challenge)
- [Bookcase](#bookcase)
- [My Reading](#my-reading)
- [On your phone](#on-your-phone)
- [Scanning books](#scanning-books)
- [Backups](#backups)
- [Reading mosaic](#reading-mosaic)
- [Year in review](#year-in-review)
- [What next?](#what-next)
- [Features](#features)

---

## Overview

My Home Library is a Node.js web application that serves as a personal digital catalogue. It has two parts:

- **The catalogue:** four MySQL databases of books (by genre and series), media (anime, manga, movies, shows and videogames), authors and names, which you can search, browse, edit and add to.
- **The [Book Tracker](#book-tracker):** your Goodreads shelves, shown as a list, as a [bookcase](#bookcase) you arrange and decorate, and as a record of your [reading](#my-reading).

The site is behind one password, which you choose the first time you open it (**Change password** and **Sign out** are on the home page). It is still meant for your own computer, home network or private Tailscale address, not the open internet.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 18 or newer (Docker uses 20), Express 5 |
| Templating | Handlebars (`.hbs`) |
| Database | MySQL 8 |
| DB Admin | phpMyAdmin |
| Styling | Plain CSS, one stylesheet per page |
| Browser code | Plain JavaScript, no build step |
| Containers | Docker Compose |
| Live Reload | livereload + connect-livereload |
| Entry Point | `app.js` |
| Schema whitelist | `lib/schema.js` |
| Tests | Node's built-in test runner (`node --test`) |

---

## Project Structure

```
My-Home-Library/
├── app.js                  # Entry point and the catalogue's routes
├── lib/
│   ├── schema.js           # Whitelist of databases/tables/columns allowed in SQL
│   ├── auth.js             # The site password and signing in
│   ├── backups.js          # Daily backups and restore
│   ├── health.js           # The Health page
│   ├── cleanup.js          # Books with missing details
│   ├── dashboard.js        # The home page's "at a glance"
│   ├── search.js           # Search Everything
│   ├── share.js            # Quick add and sharing into the app
│   ├── anilist.js          # Your AniList Planning lists
│   ├── roulette.js         # The "What next?" picker
│   ├── shelfbook.js        # A book added to a Shelf list also goes to the Book Tracker
│   └── tracker/            # Book tracker, mounted at /tracker
│       ├── routes.js       # Tracker page, shelves, import and sync
│       ├── store.js        # The `tracker` database: tables and queries
│       ├── goodreads.js    # Reads the Goodreads CSV export
│       ├── widget.js       # Reads public shelves and covers from Goodreads
│       ├── autosync.js     # Decides when a page view should sync
│       ├── shelves.js      # Shelf kinds and smart-shelf rules
│       ├── match.js        # Marks books you also have in the catalogue
│       ├── bookcase.js     # Arrangements, looks and spine pictures
│       ├── reading.js      # Goal, wrap-up, book details and Top 12
│       ├── progress.js     # Pace through the book you are reading
│       ├── scan.js         # Barcode scanning and the wishlist
│       ├── discover.js     # The Discover page: search, genres and suggestions
│       ├── pages.js        # Fills in missing page counts
│       ├── genres.js       # The genre list
│       ├── hardcover.js    # Genres and page counts from Hardcover
│       ├── mosaic.js       # The Reading mosaic
│       └── year.js         # Year in review
├── views/                  # Handlebars templates, one per page
├── scripts/                # Browser scripts
│   ├── bookcase.js         # Draws the bookcase; drag, sort, decorate
│   ├── decor.js            # The shelf decorations
│   ├── timer.js            # The hourglass reading timer
│   ├── pickup.js           # The 3D book you lift off a shelf
│   ├── share.js            # Saves a shelf as a picture
│   ├── stats.js            # The My Reading page
│   ├── discover.js         # The Discover page
│   └── autosync.js         # Syncs while a tracker page is open
├── styles/                 # Page stylesheets; topbar.css (titles) and looks.css (each page's background)
├── assets/                 # Background images
├── test/                   # Unit tests (`npm test`)
├── .github/workflows/      # Runs the tests on GitHub
├── backup.cmd              # Double-click to save a copy of all your data
├── restore.cmd             # Drag a backup onto it to put it back
├── install-backups.cmd     # Optional: a Windows task that also copies backups to another folder
├── remove-backups.cmd      # ...and to turn that off again
├── backup-auto.ps1         # What that task runs: back up, keep the newest 14, copy elsewhere
├── Dockerfile              # Builds the Node app image
├── docker-compose.yml      # App + MySQL + phpMyAdmin, wired together
├── docker-compose.dev.yml  # Auto-update: copy saved files into the running app
├── setup-tailscale.cmd     # Windows: double-click once for the private https address (phone)
├── start.cmd               # Windows: double-click to start with auto-update
├── install-autostart.cmd   # Windows: double-click so the site starts when you sign in
├── remove-autostart.cmd    # ...and to turn that off again
├── autostart.ps1           # What runs at sign-in: waits for Docker, then starts the site
├── .env.example            # Template for the required .env values
├── docker/db/init/         # MySQL seed data (gitignored — see its own README)
├── vendor/                 # Third-party libraries (native/phpMyAdmin setup only)
└── phpmyadmin/             # Standalone phpMyAdmin (native setup only, not in git)
```

---

## Databases

The catalogue draws from four MySQL databases. The book tracker keeps its own, [`tracker`](#tracker--book-tracker).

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

### `tracker` — Book Tracker

Created automatically the first time it is needed, and not reachable through the catalogue pages.

| Table | Holds |
|---|---|
| `books` | Books from Goodreads |
| `shelves`, `shelf_books` | Shelves and what is on them |
| `layout` | Where each book and decoration stands in the bookcase |
| `spines` | Spine pictures you uploaded |
| `details` | Your notes, quotes and other details per book |
| `extras` | The mosaic's genre and start and end dates |
| `wishlist` | Books you want |
| `dismissed` | Discover suggestions you marked **Not interested** |
| `settings` | Theme, yearly goals, Goodreads link and last sync |

---

## Pages & Routes

| Route | Method | Description |
|---|---|---|
| `/` | GET | Homepage |
| `/index` | GET | Add Data: pick a list and fill it in (`?db=&table=`) |
| `/submit` | POST | Insert form data into database |
| `/setup`, `/login`, `/password` | GET, POST | Choose the site password, sign in, change it; `/logout` (POST) signs out |
| `/health` | GET | Health and backups; `/health/backup` and `/health/restore` (POST) |
| `/tracker/cleanup` | GET | Books missing a page count, ISBN or cover |
| `/tracker/scan`, `/tracker/wishlist` | GET | Scan a barcode; books you want |
| `/tracker/discover` | GET | Find new books; its data comes from `/tracker/discover/{search,genre,because,new,genres,book}` |
| `/tracker/discover/dismiss` | POST, DELETE | Hide a suggestion; `/:id` brings it back |
| `/tracker/mosaic` | GET | Reading mosaic; data from `/tracker/mosaic/data?year=` |
| `/tracker/year` | GET | Year in review; data from `/tracker/year/data?year=` |
| `/share` | GET | Quick add; `/share/add` (POST) saves it |
| `/watchlist/roulette` | GET | One random pick (`?kind=&length=`); `/watchlist/anilist` holds your AniList username |
| `/tracker` | GET | Book tracker: imported books by shelf (`?shelf=&page=`) |
| `/tracker/bookcase` | GET | The visual bookcase; its changes are saved through `/tracker/bookcase/*` |
| `/tracker/books/:bookId/spine` | PUT, DELETE | Your own spine picture (JPEG, PNG or WebP, up to 1 MB) |
| `/tracker/stats` | GET | My Reading: goal, calendar and wrap-up; data from `/tracker/stats/data?year=` |
| `/tracker/goal` | PUT | Set the goal for a year |
| `/tracker/books/:bookId/details` | GET, PUT | Your notes and details for one book |
| `/tracker/books/:bookId/top` | POST | Add a book to Top 12, or take it off |
| `/tracker/sync/auto` | POST | Sync if the last attempt was over a minute ago |
| `/tracker/sync` | POST | Pull new books and changes from your public Goodreads shelves |
| `/tracker/import` | POST | Import a Goodreads library export (`text/csv` body) |
| `/tracker/shelves` | POST | Add a shelf; `/:id/rename`, `/:id/delete`, `/:id/move` change one |
| `/tracker/books/:bookId/shelves` | POST | Add a book to your shelf; `/:id/remove` takes it off |
| `/search` | GET | Search every text column of every table, plus your tracker books and notes (`?q=`), sorted under headings |
| `/anime-manga` | GET | Anime & Manga browser (tabbed, 25 per page; `?tab=&apage=&mpage=`) |
| `/watchlist` | GET | Watchlist: Cartoons, Movies and Games (tabbed, 25 per page; `?tab=&spage=&mpage=&gpage=`) |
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

- [Node.js](https://nodejs.org/) 18 or newer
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

### Starts by itself

Double-click `install-autostart.cmd` once. From then on, signing in to Windows starts the site: it waits for Docker Desktop, then brings the library up (it takes a minute or two). It writes what it did to `autostart.log`. Docker Desktop itself must be set to start when you sign in (the script tells you if it is not). `remove-autostart.cmd` turns it off. Auto-update still needs `start.cmd`: the sign-in start runs the site as it was last built.

---

## On your phone

With the site running, connect the phone to the same Wi-Fi as the computer (or connect the computer to the phone's hotspot), and open `http://<computer address>:3000`. `ipconfig` shows the computer's **IPv4 Address**. The site asks for its password once on each device.

**On a Wi-Fi that blocks devices from reaching each other** (school or office networks do), or away from home, use the private https address. It runs as one more container, so nothing needs installing on the computer:
1. Make a free Tailscale account at tailscale.com. Under **DNS**, enable **HTTPS Certificates**.
2. Install the **Tailscale** app on the phone and sign in to the same account.
3. In the Tailscale admin page open **Settings → Keys**, generate an auth key, and double-click `setup-tailscale.cmd`. Paste the key into the window (it is kept only in `.env`, which is not in git, and cleared after use).
4. It prints an address like `https://library.<your-name>.ts.net`. Open it on the phone. Only devices signed in to your Tailscale account can reach it.

Because it is `https`, the phone now offers a real **Install app** below.

**As an app:** in Chrome on Android choose ⋮ → **Install app** (or **Add to Home Screen**); in Safari on iPhone choose Share → **Add to Home Screen**. The library then opens full screen from its own icon, on the bookcase. It needs the computer to be on and reachable; offline you only see pages you have already opened (see [On the home page](#on-the-home-page-and-offline)).

---

## Scanning books

**Scan a book** (in the Book Tracker, or a long press on the installed app icon) reads the barcode with the phone camera, or takes a typed ISBN. It tells you first whether you already have the book, in the tracker or in the physical collection, then adds it with its title, author, pages and cover. The camera needs the `https` address (see "On your phone"). Only the ISBN is sent to Open Library (or Google Books) to look the book up.

**Scan many books one after another** adds each book as soon as its barcode is read, to your library (read or not) or your wishlist, and lists what happened with an **Undo** for each. Books you already have are skipped.

**Wishlist** (linked from the tracker, the bookcase and the scan page) holds books you want, with a price and shop link. Scan one in a shop and choose **Add to wishlist**; **I bought it** moves it into your library.

Scanning a book **you already have** shows your Goodreads rating, links to the book on Goodreads and lets you note the page you are on.

**Removing on Goodreads:** Sync also removes books you have taken off your shelves, except ones with your own notes or quotes. Books added by scanning are never removed. If you move books to a brand-new exclusive shelf, import an export so the app learns about it.

**Staying in step with Goodreads:** the app syncs by itself every 2 minutes while it runs, and when you open or return to a tracker page. **My reviews** (linked from the tracker and bookcase) lists all your reviews in one place.

**Ratings and reviews come from Goodreads**: rate and review there, and the next sync brings it in. Your review shows in the book's **Details** and in search. A sync only sees how a review starts; import a Goodreads export to get the whole text, which later syncs keep.

A scanned book is kept when you import a Goodreads export that does not list it. Once it appears on Goodreads, the two are matched, so it is not added twice. It is not added to Goodreads itself, or to the physical collection tables.

---

## Backups

Your data lives in a Docker volume, and `docker compose down -v` deletes it.

- **Back up:** double-click `backup.cmd`. It saves every database to `backups\library-<date>.sql`.
- **Back up every day, by itself:** nothing to set up. While the app runs it saves a backup whenever the newest is more than 20 hours old (it checks twice an hour, so it catches up after the computer was off), checks the file is whole, and keeps the newest 14. The **Health** page (link on the home page) shows how it is going, lists the backups, downloads any of them and has a **Back up now** button. Only files named `library-<date>.sql` are ever tidied away.
- **Copy them somewhere safer:** the backups folder is the one place to copy from, such as a USB stick or a OneDrive folder. `install-backups.cmd` is the older way, a Windows task that does this from outside Docker and also copies each new backup to the folder named in `backup-copy-to.txt`. It is not needed for the daily backups any more.
- **Restore:** on the **Health** page press **Restore** beside a backup and type `RESTORE`. This replaces what is there now; a fresh copy of the current library is saved first, so it can be undone. (`restore.cmd` still works if the app itself will not start.)
- **Clean up** (linked from Health): lists books missing a page count, ISBN or cover; type the missing detail and Save, or press Look up to fill pages and cover from the ISBN (only the ISBN is sent).

Backups hold your personal library, so `backups/` is left out of git. Keep a copy somewhere else too.

---

## The ink drawing bookcase

In **Room options**, choose the theme (or wood) **Ink drawing** for a colouring-book bookcase: white paper, black outlines, a double frame with flourishes, thin shelves on brackets, and decorations redrawn in line art. Books are outlined; the ones you have read are coloured in with their spine colour (turn that off with **Colour in read books**, kept per device). The Goodreads shelf `to-read` is shown as **Want to read** everywhere.

## Reading mosaic

**Reading mosaic** (linked from the tracker and the bookcase) draws every book you finished in a year as a square split into four triangles: its genre (top), pages (right), the month you finished it (bottom) and the days it took (left).

- **Tap a square** to see the book and set its genre and dates there; the list below does the same for every book.
- **The key** lists the genres you have used that year, and every choice for the other three. Tap one to find those triangles.
- **Summary:** top genre, pages read, fastest and longest read.
- **Save as picture** makes an image of the squares, summary and colours; on a phone it opens the share sheet.

A book's genre is the one you pick by hand; else your Goodreads shelf named like a genre; else Hardcover's reader-voted genre. For Hardcover, make a free account, copy your token from Settings > API into `.env` as `HARDCOVER_TOKEN=...`, and run `docker compose up -d app`. The ISBN is sent, or the title and author for a book with no ISBN.

You set each book's start and end date. The Days triangle stays empty until both are set. Your end date also decides the month and year (Goodreads' own date is not changed).

## Year in review

**Year in review** (linked from the tracker, the bookcase and the mosaic) tells your year: books and pages, goal, hours timed, busiest month, favourite genre and author, longest, shortest and fastest read, average rating, a month-by-month chart and every cover. **Year by year** compares your years, and this year with last year by the same date. **Save as a picture** makes a tall image to keep or share.

## What next?

The **What next?** tab on **Anime & Manga** picks one anime or manga at random, by kind and length, avoiding its last few picks. Save your AniList username there and it picks from your AniList **Planning** lists (the profile must be public; only the username is sent). Without a username it uses the library's own lists.

## Quick add, share, and adding offline

**Quick add** (home page, or `/share`) adds a book to the wishlist, or an anime, manga, cartoon or movie to its list, from a title and an optional link. With the app installed on a phone, **Share** in another app (for example a book or an AniList page) offers "My Home Library" and opens Quick add filled in from the link or text; you check it and press Add. Re-install the app on the phone once so it learns it can receive shares (Android Chrome; iPhone does not support this, but Quick add still works by hand).

With no connection, Add keeps the item on the phone and sends it when the connection returns (the home page and Quick add page both do the sending). Items that turn out to be duplicates are turned down with a message.

## On the home page and offline

- **At a glance:** the home page shows the books you are reading with how far you are, how the year's goal is going, your reading streak, and a coloured dot beside **Health** (green, amber or red).
- **Offline on the phone:** every page you open is also saved on the phone. Without a connection the last copy you saw opens, with a yellow note saying when it was saved. It is read-only: nothing you change offline is kept. **Sign out** (home page) wipes everything saved on that phone. Pages are always fetched fresh when the computer can be reached.

---

## Testing

```bash
npm test
```

Runs the unit tests in `test/` with Node's built-in test runner; GitHub runs them too, on every pull request and change to `main`. There's nothing extra to install and **no database is needed**: the tests use a fake connection pool. Requires Node 18 or newer (the Docker image uses Node 20).

**What's covered**

| File | Checks |
|---|---|
| `schema`, `auth`, `search` | What SQL can reach, signing in, search |
| `tracker`, `widget`, `autosync`, `shelves`, `scan`, `pages` | Getting books in and keeping them up to date |
| `bookcase`, `reading`, `progress`, `wrapup`, `reviews` | Bookcase and reading records |
| `mosaic`, `year` | The mosaic and year in review |
| `anilist`, `roulette`, `share` | What next? and Quick add |
| `discover`, `shelfbook`, `series`, `recap`, `labels`, `wishcover`, `pages-search` | Discover, adding books, the next in a series, the recap, and covers |
| `backups`, `health`, `cleanup`, `dashboard`, `sw`, `views` | Upkeep, the home page, offline use and page templates |

**What isn't:** the Express routes, the database queries and the browser scripts.

**Adding tests:** put new `*.test.js` files in `test/`. To see a test do its job, break the code it guards and confirm it fails.

---

## Book Tracker

Open **Book Tracker** on the homepage. It shows your Goodreads shelves inside the library, with covers, page counts and ratings. Books you also have in the `Shelf` tables are marked "In library". The **read** shelf lists the most recently finished first; **Manage shelves and sort** sorts any shelf by date read, date added, title, author, your rating or pages, and remembers each shelf's choice on that device. **Edit** under a book sets its reading status, your stars and the day you finished it, and lets you upload your own cover (**Use the original cover** takes it off). Syncing keeps all of these; none of them is sent to Goodreads. The search box finds a book by title or author as you type.

**Books added by hand:** a book added with **Add Data** to any list except **Series** is also added to the Book Tracker, as **Want to read**, **Reading now** or **Already read**. Its cover and page count are looked up by title and author (Open Library, then Google Books). Changing its title or writer on the list renames it in the tracker too; deleting it there does not delete it from the tracker.

**Add your books**

1. On the Goodreads website, open **My Books**, choose **Import and export**, then **Export Library**, and download the CSV file.
2. Open the **Book Tracker**, choose the file and press **Import**.

Your books are saved in the database, so you don't need to do this again for everyday changes.

**Keep them up to date**

Paste the link to your Goodreads **My Books** page on the tracker and press **Sync**. The link is remembered, and from then on the app syncs by itself (every 2 minutes, and when you open or return to a tracker page); press **Sync** to do it at once. Sync reads your public shelves through Goodreads' shelf widget and picks up new books, shelf moves and ratings.

- Your Goodreads profile must be public.
- The widget shows at most 100 books per shelf from each end, so up to 200. It gives no page counts or ISBNs; import the export to fill those in.
- Sync removes books you have taken off your shelves (see [Scanning books](#scanning-books)), and a new custom shelf is only picked up by an import.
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

## Discover

**Discover** (on the Book Tracker, and under **Menu** on the bookcase) finds books you don't have yet.

| To | Do this |
|---|---|
| Find a book | Type a title or author and press **Search**; only the results show until you clear the box |
| Browse a genre | Tap a genre button; tap it again to close |
| See suggestions | **For you** ("Because you liked…", from books you rated 4 or 5 stars), **New releases** and **New authors** |
| Read about a book | Tap its cover: description, **Readers also enjoyed**, and a link to its ratings and reviews on Goodreads |
| Add it | **Want to read**, or the arrow beside it for **Reading now**, **Read** or **Wishlist**; **Undo** takes it back. For **Read**, you can give the date you finished it; without one it counts towards no year. **Scan a book** and **Add Data** ask the same |
| Hide a suggestion | **Not interested** under it; the **Hidden** tab lists what you hid, with **Bring back** |

Books and covers come from [Open Library](https://openlibrary.org), not Goodreads, which gives new apps no access. What is sent there: your search words, the genres and subjects being looked up, and the title and author of books you rated highly. Adding a book here does not add it to your Goodreads account. Suggestions go by the catalogue's subjects, so some will miss.

---

## Reading challenge

At the top of the **Book Tracker**: type how many books you want to read this year and press **Start challenge**. The green bar fills as books are marked read with a date in this year, and it shows whether you are ahead of or behind schedule. A new year starts a new challenge by itself; earlier goals are kept. This is the library's own goal, not your Goodreads challenge.

Dates follow the time zone of the device you are using, so "today" and the new year are yours wherever you are. `TZ` in `.env` is only what the app assumes before any device has opened it.

---

## Bookcase

Press **Bookcase** on the tracker to see your shelves as a bookcase. Spines are designed from each cover: its main colour (the strongest colour, if the cover is mostly white), a small panel of its art, and the whole title, sized to fit. Their thickness comes from the page count.

| To | Do this |
|---|---|
| Look at a book | Tap it to lift it off the shelf in 3D. Drag to turn it, or **Turn over** for the back |
| Arrange books | Drag them. On a phone, press and hold first |
| Stand, lean or stack a book, or turn its cover out | Select it, then use the bar at the bottom, or **Stand all…** for a shelf |
| Sort a shelf | **Sort by…** original order (newest added first), author, title, colour or height. **Undo** puts it back |
| Use it on a phone | **Room options** and each shelf’s **Options** show the controls |
| Move books between shelves | Drag onto one of your own shelves. From a Goodreads or smart shelf the book is added, and also stays where it was |
| Decorate | **Decorate…** (plant, lamp, sleeping cat, trailing ivy, bookend, candle, globe, cup of tea, hourglass, crystal ball, owl, framed picture, lantern, pumpkin, mantel clock), **Fairy lights** |
| Pick a ready-made look | **Theme** (dark academia, midnight sky, cottage garden and more) |
| Change the look | **Wood** (oak, walnut, painted white, metal; per shelf too), **Wall** colour and **Paper** pattern (its ink suits a light or dark wall), spines or covers |
| Use your own spine picture | Select a book, then **Spine picture…** |
| Play with the decorations | Tap a lamp, candle or lantern to switch it off or on; tap the cat to wake it; tap the crystal ball to pick your next read from your **tbr** shelf |
| Day and night | Under **Light**, choose **Day**, **Night** or **Auto** (dark from 6 pm to 7 am). At night, lamps, candles, lanterns, crystal balls and fairy lights light up what is around them |
| Time your reading | Tap an hourglass, pick a book and a length; the sand runs, a chime sounds, and the session is logged under **Reading time** in **My Reading** |
| See your reading by year | On the **read** shelf choose **Sort by… → Date read (with years)**. Year markers show while the shelf is in date order; finished books carry your rating (★5) |
| On a phone | The page links, **Jump to…** and **Room options** are under **Menu** |
| Log the page you are on | On the home page, type it under the book you are reading and choose **Save** |
| Finish a book | On the home page choose **I finished it** (it appears on the last page). Mark it read on Goodreads too, or the next sync puts it back |
| What you are watching and reading | **Anime & Manga → In progress** shows your AniList episode and chapter |
| Share your reading on Instagram | **Reading recap**: a month or a year, as a post or story; sign it, then **Share or save** |
| Next in a series | The home page names the next book of a series you have started |
| Jump to a shelf | Pick one from **Jump to…** at the top, or from the corner once you have scrolled down |
| More decorations | A **window** that shows the real time of day (tap it for snow or rain), a **Christmas tree** with twinkling lights (tap to switch them off) and a rack of **stockings**; tap the **picture frame** for a quote from your books |
| Wandering cat and sound | The cat wakes now and then, strolls to another spot on her shelf and curls up there (switch it off under Room options → Cat). Room options → **Sound** plays a crackling fireplace or falling rain, made in the browser, with a volume slider |
| Reading trophy | Add the **Reading trophy** from Decorate…: its cup fills as you work towards the year's reading goal (set on My Reading), shows a star when you reach it, and tapping it tells you how you are doing against an even pace |
| Where you are in a book | Select a book you are reading, then **Details…** and type the **page I’m on**. A red bookmark ribbon shows on it, hovering shows the percentage, and My Reading lists the book with a progress bar and, once you have logged pages on two different days, your pace and a finish date |
| Find a book | Type part of a title or author in **Find a book**; press **Enter** for the next match |
| Go back to your look | Choose **Your own** under **Theme** to return to the wood, wall and wallpaper you last set yourself |
| Keep favourites | Select a book, then **☆ Top 12**; the shelf is made for you |
| Note something about a book | Select it, then **Details…**: your Goodreads review, notes, quotes, signed, times read, spine colour |
| Save a shelf as an image | **Save picture** above the shelf |

Arrangements and looks are saved in the database, so they are the same on every device. Syncing and importing keep them.

---

## My Reading

**My Reading** (linked from the tracker and the bookcase) shows a yearly goal (with how far ahead of or behind an even pace you are, where that pace leads, and your reading streak), a calendar of the covers you finished and a wrap-up.

**Year by year** lines up every year you have finished books in (books, pages, rating, busiest month) and compares this year with last year *at the same date*, so a half-finished year is not set against a whole one.

**Save year picture** (top right) makes a "My 2026 in books" image: books, pages, average rating, a bar for each month, your busiest month, top rated and longest book, favourite author and goal. It is drawn in the browser from the numbers on the page, with no covers, and saved as a PNG for the year shown. Finish dates come from the CSV import; a sync records the day it first sees a book marked read. Your notes are never changed by syncing, but an import that no longer lists a book removes them with it.

---

## Features

- Track your Goodreads shelves, with covers, ratings and your own or rule-based shelves
- Arrange and decorate a 3D bookcase with themes, wallpapers and designed spines
- Keep a yearly goal, a reading calendar, notes and quotes
- See each year as a reading mosaic and a year in review
- Scan books by barcode, keep a wishlist, and pick what to watch or read next
- Find new books on Discover: search, browse genres and get suggestions from books you liked
- View anime and manga in a tabbed interface with Series/Movie badges and Japanese titles, with Edit and Delete
- Browse and edit your Watchlist (cartoons, movies and games) in a tabbed layout
- Names, Anime/Manga and Watchlist are paginated server-side (50, 25 and 25 per page) with Prev/Next controls
- Explore the Library of Names — filter by Male, Female, Unisex, Latin, or Japanese with AJAX table loading; Japanese names include colour-coded gender badges
- Search: one box that searches titles, authors, anime, manga, names and meanings across all four databases, and also your tracker books and notes. Results are sorted under headings (with counts to jump to), and a book links to its place on the bookcase
- Browse, edit and delete rows in any table (25 per page, sortable, filterable) — tables with a primary key get inline Edit/Delete buttons
- Safe by construction: database, table and column names are checked against the real schema (`lib/schema.js`) before they reach any SQL, so only `Shelf`, `Collection`, `Names` and `Writer` are reachable (unit-tested, see [Testing](#testing))
- Add data to any table via the dynamic form page — supports text inputs, foreign key dropdowns, and radio buttons (Type for anime, Gender for Japanese names)
- Glassmorphism UI with illustrated background art across all pages; every page title is written the same way, each in its own colour (gold is the bookcase's)
- Live reload — with `start.cmd` (Docker) or `node app.js` (native), the browser updates when you save a page, style or script