// The Discover page, laid out like Goodreads: search, browse genres, suggestions in tabs, and a page
// for each book with "Want to read" and the other shelves
(function () {
    const form = document.getElementById('find');
    const status = document.getElementById('status');
    const results = document.getElementById('results');

    const el = (tag, props, ...kids) => {
        const node = Object.assign(document.createElement(tag), props);
        node.append(...kids.filter(Boolean));
        return node;
    };
    const say = (text, bad) => { status.textContent = text; status.className = bad ? 'bad' : ''; };

    async function api(url, method = 'GET', body) {
        const res = await fetch(url, { method, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
        const answer = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(answer.error || 'That didn’t work.');
        return answer;
    }

    // The two buttons under a book; after adding, one to take it back
    function actions(book) {
        const box = el('div', { className: 'do' });
        const offer = () => {
            const other = el('select', { ariaLabel: 'Put it on another shelf' },
                new Option('▾', ''), new Option('Reading now', 'currently-reading'), new Option('Read', 'read'), new Option('Wishlist', 'wishlist'));
            other.onchange = () => {
                const choice = other.selectedOptions[0];
                if (choice.value === 'wishlist') add('/tracker/wishlist', book, 'On your wishlist', '/tracker/wishlist/');
                else if (choice.value === 'read') askDate();
                else if (choice.value) shelve(choice.value, choice.text);
            };
            box.replaceChildren(button('Want to read', () => shelve('to-read', 'Want to read')), other);
        };
        const shelve = (status, name, finished) => add('/tracker/scan/add', { ...book, status, finished }, `Added to ${name}`, '/tracker/scan/books/');
        // a book already read can be given the day it was finished, or left without one
        const askDate = () => {
            const day = el('input', { type: 'date', min: '1900-01-01', max: new Date().toLocaleDateString('en-CA') });
            box.replaceChildren(el('label', { className: 'when small' }, el('span', { textContent: 'Finished on (optional)' }), day),
                button('Add as Read', () => { if (day.reportValidity()) shelve('read', 'Read', day.value); }), button('Cancel', offer));
        };
        const button = (text, onclick) => el('button', { type: 'button', textContent: text, onclick });
        async function add(url, body, done, undo) {
            box.querySelectorAll('button, select').forEach((b) => { b.disabled = true; });
            try {
                const { id } = await api(url, 'POST', body);
                say('');
                box.replaceChildren(el('span', { className: 'small', textContent: `✓ ${done}` }), button('Undo', async () => {
                    try { await api(undo + id, 'DELETE'); offer(); } catch (err) { say(err.message, true); }
                }));
            } catch (err) {
                say(err.message, true);
                offer();
            }
        }
        if (book.have) box.append(el('span', { className: 'small', textContent: `✓ ${book.have}` }));
        else offer();
        return box;
    }

    function cover(book) {
        const cloth = el('div', { className: 'cloth', textContent: book.title });
        const picture = book.cover
            ? el('div', { className: 'picture' }, cloth, el('img', { src: book.cover, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onerror() { this.remove(); } }))
            : cloth;
        return picture;
    }

    function card(book, suggested) {
        const view = el('button', { type: 'button', className: 'view', ariaLabel: `About ${book.title}`, onclick: () => open(book) }, cover(book));
        const item = el('article', { className: 'card item' }, view,
            el('strong', { textContent: book.title }),
            el('span', { className: 'small', textContent: book.author }),
            el('span', { className: 'small', textContent: [book.year, book.pages && `${book.pages} pages`].filter(Boolean).join(' · ') }),
            actions(book));
        if (suggested && !book.have) item.append(notInterested(book, item));
        return item;
    }

    // Hides a suggestion for good, with a way back
    function notInterested(book, item) {
        const no = el('button', { type: 'button', className: 'no', textContent: 'Not interested' });
        no.onclick = async () => {
            no.disabled = true;
            try {
                const { id } = await api('/tracker/discover/dismiss', 'POST', { title: book.title, author: book.author });
                const undo = el('button', { type: 'button', textContent: 'Undo' });
                const gone = el('article', { className: 'card item gone' }, el('span', { className: 'small', textContent: `Hidden: ${book.title}` }), undo);
                undo.onclick = async () => {
                    try { await api(`/tracker/discover/dismiss/${id}`, 'DELETE'); gone.replaceWith(item); no.disabled = false; } catch (err) { say(err.message, true); }
                };
                item.replaceWith(gone);
            } catch (err) {
                say(err.message, true);
                no.disabled = false;
            }
        };
        return no;
    }

    const shop = (books) => el('div', { className: 'shop' }, ...books.map((b) => card(b, true)));

    // A book's own page
    const page = document.getElementById('page');
    const about = document.getElementById('about');
    document.getElementById('shut').onclick = () => page.close();
    let showing = 0;
    async function open(book) {
        const mine = ++showing;
        const words = el('p', { className: 'words small', textContent: book.work ? 'Looking up…' : 'No description.' });
        const also = el('div');
        const goodreads = el('a', {
            href: `https://www.goodreads.com/search?${new URLSearchParams({ q: book.isbn || `${book.title} ${book.author}` })}`,
            target: '_blank', rel: 'noopener noreferrer', textContent: 'Ratings and reviews on Goodreads'
        });
        about.replaceChildren(
            el('div', { className: 'head' }, cover(book), el('div', {},
                el('h2', { textContent: book.title }),
                el('span', { textContent: book.author }),
                el('span', { className: 'small', textContent: [book.year && `First published ${book.year}`, book.pages && `${book.pages} pages`].filter(Boolean).join(' · ') }),
                actions(book), goodreads)),
            words, also);
        if (!page.open) page.showModal();
        page.scrollTop = 0;
        if (!book.work) return;
        try {
            const answer = await api(`/tracker/discover/book?work=${book.work}`);
            if (mine !== showing) return;
            words.textContent = answer.description || 'No description.';
            if (answer.also.length) also.replaceChildren(el('h2', { textContent: 'Readers also enjoyed' }), shop(answer.also));
        } catch (err) {
            if (mine === showing) words.textContent = err.message;
        }
    }

    // One tab of suggestions, asked for when it is first opened
    function suggestions(name, { url, title, waiting, nothing, rows }) {
        const panel = document.getElementById(`panel-${name}`);
        const box = document.getElementById(name);
        const others = panel.querySelector('.other');
        let next = 0;
        let asked = false;
        async function show() {
            asked = true;
            others.disabled = true;
            box.replaceChildren(el('p', { className: 'small', textContent: waiting }));
            try {
                if (rows) {
                    await showRows();
                    others.disabled = false;
                    return;
                }
                const answer = await api(`${url}?from=${next}`);
                box.replaceChildren(...answer[name].map((a) => el('section', {}, el('h2', { textContent: title(a) }), shop(a.books))));
                if (!answer[name].length) box.append(el('p', { className: 'small', textContent: nothing }));
                next = answer.next ?? 0;
                others.hidden = answer.next === null;
            } catch (err) {
                box.replaceChildren(el('p', { className: 'note', textContent: err.message }));
                others.hidden = false;
            }
            others.disabled = false;
        }
        // Rows asked for all at once, each put in its place as it arrives
        async function showRows() {
            const note = el('p', { className: 'small', textContent: waiting });
            const slots = Array.from({ length: rows }, () => el('div'));
            box.replaceChildren(note, ...slots);
            const used = new Set();
            let after = null;
            const done = await Promise.allSettled(slots.map(async (slot, at) => {
                const answer = await api(`${url}?from=${next}&at=${at}`);
                after = answer.next;
                const books = (answer.row ? answer.row.books : []).filter((b) => !used.has(b.work || b.title)).slice(0, 6);
                books.forEach((b) => used.add(b.work || b.title));
                if (!books.length) return;
                note.remove();
                slot.replaceWith(el('section', {}, el('h2', { textContent: title(answer.row) }), shop(books)));
            }));
            const failed = done.find((d) => d.status === 'rejected');
            note.remove();
            if (!box.querySelector('section')) {
                if (failed) throw failed.reason; // nothing at all arrived: say why
                box.replaceChildren(el('p', { className: 'small', textContent: nothing }));
            }
            next = after ?? 0;
            others.hidden = after === null;
        }
        others.onclick = show;
        return () => { if (!asked) show(); };
    }

    // Books you marked "Not interested", each with a way back. Read again every time it is opened.
    async function hidden() {
        const box = document.getElementById('hidden-books');
        const none = () => el('p', { className: 'small', textContent: 'Nothing hidden. “Not interested” under a suggestion puts a book here.' });
        try {
            const { books } = await api('/tracker/discover/hidden');
            box.replaceChildren(...books.map((b) => {
                const back = el('button', { type: 'button', textContent: 'Bring back' });
                const row = el('article', { className: 'card hidden-book' }, el('div', {}, el('strong', { textContent: b.title }), el('span', { className: 'small', textContent: b.author })), back);
                back.onclick = async () => {
                    back.disabled = true;
                    try {
                        await api(`/tracker/discover/dismiss/${b.id}`, 'DELETE');
                        // the other tabs were drawn without it, so the page is loaded afresh next time they are wanted
                        restored = true;
                        row.remove();
                        if (!box.children.length) box.append(none());
                    } catch (err) {
                        say(err.message, true);
                        back.disabled = false;
                    }
                };
                return row;
            }));
            if (!books.length) box.append(none());
        } catch (err) {
            box.replaceChildren(el('p', { className: 'note', textContent: err.message }));
        }
    }
    let restored = false;

    const panels = {
        hidden,
        liked: suggestions('liked', {
            url: '/tracker/discover/because', rows: 3, title: (g) => `Because you liked ${g.title}`, waiting: 'Finding books for you…',
            nothing: 'Nothing to go on yet. Rate books 4 or 5 stars on Goodreads.'
        }),
        recent: suggestions('recent', {
            url: '/tracker/discover/new', title: (g) => `New in ${g.genre}`, waiting: 'Looking for new releases…',
            nothing: 'No new releases found. Press “Show more” for other genres.'
        }),
        genres: suggestions('genres', {
            url: '/tracker/discover/genres', title: (g) => `New authors in ${g.genre}`, waiting: 'Looking for authors new to you…',
            nothing: 'No genres to go on yet. Rate books 4 or 5 stars on Goodreads.'
        })
    };
    const tabs = [...document.querySelectorAll('#tabs button')];
    function pick(tab) {
        for (const t of tabs) {
            t.setAttribute('aria-selected', String(t === tab));
            document.getElementById(`panel-${t.dataset.panel}`).hidden = t !== tab;
        }
        panels[tab.dataset.panel]();
    }
    for (const tab of tabs) {
        tab.onclick = () => {
            // bringing a book back shows it again once the page is reloaded
            if (restored && tab.dataset.panel !== 'hidden') return location.reload();
            pick(tab);
        };
    }
    pick(tabs[0]);

    // Search and genre browsing share the results at the top
    const chips = [...document.querySelectorAll('#browse button')];
    const main = document.querySelector('main');
    let asked = 0;
    async function fill(url, heading) {
        const mine = ++asked;
        results.replaceChildren();
        say(`${heading}…`);
        try {
            const { books } = await api(url);
            if (mine !== asked) return;
            say(books.length ? '' : 'No books found.');
            // a genre's books are suggestions; what you searched for is not
            results.replaceChildren(...books.map((b) => card(b, url.includes('/genre?'))));
        } catch (err) {
            if (mine === asked) say(err.message, true);
        }
    }
    function clear() {
        asked++;
        main.classList.remove('searching', 'browsing');
        results.replaceChildren();
        say('');
        chips.forEach((c) => c.classList.remove('on'));
    }
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const q = form.q.value.trim();
        clear();
        if (q.length < 2) return;
        main.classList.add('searching'); // a search shows only what it finds
        fill(`/tracker/discover/search?${new URLSearchParams({ q })}`, 'Searching');
    });
    form.q.addEventListener('input', () => { if (!form.q.value) clear(); });
    for (const chip of chips) {
        chip.onclick = () => {
            const wasOn = chip.classList.contains('on');
            clear();
            form.q.value = '';
            if (wasOn) return;
            chip.classList.add('on');
            main.classList.add('browsing');
            fill(`/tracker/discover/genre?${new URLSearchParams({ name: chip.textContent })}`, `Opening ${chip.textContent}`);
        };
    }
})();
