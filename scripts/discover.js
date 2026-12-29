// The Discover page: search for a book, or browse more by the authors you liked, and add in one tap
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
        const offer = () => box.replaceChildren(
            button('Want to read', () => add('/tracker/scan/add', { ...book, status: 'to-read' }, 'Added to Want to read', '/tracker/scan/books/')),
            button('Wishlist', () => add('/tracker/wishlist', book, 'On your wishlist', '/tracker/wishlist/')));
        const button = (text, onclick) => el('button', { type: 'button', textContent: text, onclick });
        async function add(url, body, done, undo) {
            box.querySelectorAll('button').forEach((b) => { b.disabled = true; });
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

    function card(book) {
        const cloth = el('div', { className: 'cloth', textContent: book.title });
        const picture = book.cover
            ? el('div', { className: 'picture' }, cloth, el('img', { src: book.cover, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onerror() { this.remove(); } }))
            : cloth;
        return el('article', { className: 'card item' }, picture,
            el('strong', { textContent: book.title }),
            el('span', { className: 'small', textContent: book.author }),
            el('span', { className: 'small', textContent: [book.year, book.pages && `${book.pages} pages`].filter(Boolean).join(' · ') }),
            actions(book));
    }

    // A block of suggestions: rows of covers under a heading, with a button for the next lot
    function suggestions({ url, list, boxId, buttonId, title, waiting, nothing }) {
        const box = document.getElementById(boxId);
        const others = document.getElementById(buttonId);
        let next = 0;
        async function show() {
            others.disabled = true;
            box.replaceChildren(el('p', { className: 'small', textContent: waiting }));
            try {
                const answer = await api(`${url}?from=${next}`);
                box.replaceChildren(...answer[list].map((a) => el('section', {},
                    el('h2', { textContent: title(a) }),
                    el('div', { className: 'shop' }, ...a.books.map(card)))));
                if (!answer[list].length) box.append(el('p', { className: 'small', textContent: nothing }));
                next = answer.next ?? 0;
                others.hidden = answer.next === null;
            } catch (err) {
                box.replaceChildren(el('p', { className: 'note', textContent: err.message }));
                others.hidden = false;
            }
            others.disabled = false;
        }
        others.onclick = show;
        show();
    }

    let asked = 0;
    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const q = form.q.value.trim();
        const mine = ++asked;
        results.replaceChildren();
        if (q.length < 2) return say('');
        say('Searching…');
        try {
            const { books } = await api(`/tracker/discover/search?${new URLSearchParams({ q })}`);
            if (mine !== asked) return;
            say(books.length ? '' : 'No books found.');
            results.replaceChildren(...books.map(card));
        } catch (err) {
            if (mine === asked) say(err.message, true);
        }
    });
    // clearing the box puts the page back
    form.q.addEventListener('input', () => { if (!form.q.value) { asked++; results.replaceChildren(); say(''); } });

    suggestions({
        url: '/tracker/discover/genres', list: 'genres', boxId: 'genres', buttonId: 'other-genres',
        title: (g) => `New authors in ${g.genre}`, waiting: 'Looking for authors new to you…',
        nothing: 'No genres to go on yet. Rate books 4 or 5 stars on Goodreads and pick their genres in the Reading mosaic.'
    });
    suggestions({
        url: '/tracker/discover/authors', list: 'authors', boxId: 'authors', buttonId: 'others',
        title: (a) => `More by ${a.author}`, waiting: 'Looking for more by authors you liked…',
        nothing: 'Nothing new to show. Rate books 4 or 5 stars on Goodreads to see more by their authors.'
    });
})();
