// Fix books that are missing pages, an ISBN or a cover
(function () {
    const $ = (id) => document.getElementById(id);
    const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
    const say = (text, bad) => { $('status').textContent = text; $('status').className = bad ? 'small bad' : 'small'; };

    async function api(url, method, body) {
        const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
        const reply = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(reply.error || 'That did not work.');
        return reply;
    }

    function card(book) {
        const pages = el('input', { type: 'number', min: 1, max: 99999, placeholder: 'Pages', ariaLabel: `Pages in ${book.title}`, hidden: !book.missing.includes('pages') });
        const isbn = el('input', { maxLength: 17, placeholder: 'ISBN', ariaLabel: `ISBN of ${book.title}`, value: book.isbn || '', hidden: !book.missing.includes('isbn') });
        const cover = el('input', { type: 'url', maxLength: 500, placeholder: 'Cover picture address', ariaLabel: `Cover of ${book.title}`, hidden: !book.missing.includes('cover') });
        const run = async (work, done) => {
            try { await work(); say(done); await load(); } catch (err) { say(err.message, true); }
        };
        const save = el('button', { type: 'button', textContent: 'Save', onclick: () => run(
            () => api(`/tracker/cleanup/books/${book.id}`, 'PUT', { pages: pages.value, isbn: isbn.hidden ? '' : isbn.value, cover: cover.value }), `Saved “${book.title}”.`) });
        const look = el('button', { type: 'button', textContent: 'Look up', onclick: () => run(
            async () => {
                if (!isbn.hidden && isbn.value && isbn.value !== book.isbn) await api(`/tracker/cleanup/books/${book.id}`, 'PUT', { isbn: isbn.value });
                await api(`/tracker/cleanup/books/${book.id}/lookup`, 'POST');
            }, `Filled in “${book.title}”.`) });
        return el('article', { className: 'card' },
            el('strong', { textContent: book.title }),
            el('span', { className: 'small', textContent: `${book.author} · missing ${book.missing.join(', ')}` }),
            pages, isbn, cover,
            el('div', { className: 'row' }, save, look));
    }

    async function load() {
        const { books } = await api('/tracker/cleanup/data');
        $('books').replaceChildren(...(books.length ? books.map(card) : [el('p', { className: 'card', textContent: 'Nothing is missing. Every book has pages, an ISBN and a cover.' })]));
    }

    load().catch((err) => say(err.message, true));
})();
