// Series and next read: what to pick up, the gaps in your series, and which shelves you enjoy
(function () {
    const $ = (id) => document.getElementById(id);

    const el = (tag, props = {}, ...children) => {
        const node = Object.assign(document.createElement(tag), props);
        node.append(...children);
        return node;
    };

    const say = (text, bad) => {
        $('status').textContent = text;
        $('status').className = bad ? 'bad' : '';
    };

    async function wish(series, number, button) {
        const name = `${series.name}, book ${number}`;
        const res = await fetch('/tracker/wishlist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: `${name} (${series.name}, #${number})`, author: series.author })
        });
        const reply = await res.json().catch(() => ({}));
        if (!res.ok) return say(reply.error || 'That didn’t work.', true);
        button.disabled = true;
        button.textContent = `#${number} on wishlist`;
        say(`Added ${name} to your wishlist.`);
    }

    function seriesRow(s) {
        const read = s.have.filter((b) => b.read).length;
        const buttons = [...s.gaps.slice(0, 6), s.next].map((n) => {
            const listed = s.wished.includes(n);
            const button = el('button', { type: 'button', disabled: listed, textContent: listed ? `#${n} on wishlist` : `+ #${n}${n === s.next ? ' (if there is one)' : ''}` });
            button.onclick = () => wish(s, n, button).catch((err) => say(err.message, true));
            return button;
        });
        return el('div', { className: 'series' },
            el('strong', { textContent: s.name }),
            el('span', { className: 'small', textContent: `${s.author} · you have #${s.have.map((b) => b.number).join(', #')} · ${read} read${s.gaps.length ? ` · missing #${s.gaps.join(', #')}` : ''}` }),
            el('div', { className: 'row' }, ...buttons));
    }

    function pick(book) {
        const node = el('div', { className: 'wish' });
        if (book.cover) node.append(el('img', { src: book.cover, alt: '', referrerPolicy: 'no-referrer' }));
        node.append(el('div', {},
            el('strong', { textContent: book.title }),
            el('span', { className: 'small', textContent: book.author }),
            el('span', { className: 'small', textContent: book.why }),
            el('a', { href: `/tracker/bookcase?find=${encodeURIComponent(book.title)}`, textContent: 'Find on the bookcase' })));
        return node;
    }

    function genreRow(g, most) {
        return el('div', { className: 'series' },
            el('strong', { textContent: g.name }),
            el('div', { className: 'bar' }, el('span', { style: `width: ${g.books / most * 100}%` })),
            el('span', { className: 'small', textContent: `${g.books} ${g.books === 1 ? 'book' : 'books'} · ${g.read} read${g.rating ? ` · ${g.rating} ★` : ''}` }));
    }

    const fill = (id, nodes, empty) => $(id).replaceChildren(...(nodes.length ? nodes : [el('p', { textContent: empty })]));

    async function load() {
        const res = await fetch('/tracker/next/data');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        fill('picks', data.picks.map(pick), 'Nothing to suggest yet. Rate some books and list some you haven’t read.');
        fill('series', data.series.map(seriesRow), 'No series found in your book titles.');
        const most = Math.max(1, ...data.genres.map((g) => g.books));
        fill('genres', data.genres.map((g) => genreRow(g, most)), 'No shelves of your own on Goodreads yet.');
    }

    load().catch((err) => say(err.message, true));
})();
