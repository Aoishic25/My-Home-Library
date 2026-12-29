// The Discover page: search for a book, or browse more by the authors you liked, and add in one tap
(function () {
    const form = document.getElementById('find');
    const status = document.getElementById('status');
    const results = document.getElementById('results');
    const authors = document.getElementById('authors');
    const others = document.getElementById('others');
    let next = 0;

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

    async function showAuthors() {
        others.disabled = true;
        authors.replaceChildren(el('p', { className: 'small', textContent: 'Looking for more by authors you liked…' }));
        try {
            const answer = await api(`/tracker/discover/authors?from=${next}`);
            authors.replaceChildren(...answer.authors.map((a) => el('section', {},
                el('h2', { textContent: `More by ${a.author}` }),
                el('div', { className: 'shop' }, ...a.books.map(card)))));
            if (!answer.authors.length) authors.append(el('p', { className: 'small', textContent: 'Nothing new to show. Rate books 4 or 5 stars on Goodreads to see more by their authors.' }));
            next = answer.next ?? 0;
            others.hidden = answer.next === null;
        } catch (err) {
            authors.replaceChildren(el('p', { className: 'note', textContent: err.message }));
            others.hidden = false;
        }
        others.disabled = false;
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

    others.onclick = showAuthors;
    showAuthors();
})();
