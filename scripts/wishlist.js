// The books you want: change a price or link, mark one as bought, or take it off.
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

    async function api(url, method = 'GET', body) {
        const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
        const reply = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(reply.error || 'That didn’t work.');
        return reply;
    }

    // runs a change, then shows the list as it now is
    async function change(work, done) {
        try {
            await work();
            await load();
            say(done);
        } catch (err) {
            say(err.message, true);
        }
    }

    function card(wish) {
        const price = el('input', { value: wish.price, maxLength: 30, placeholder: 'Price', ariaLabel: `Price of ${wish.title}` });
        const link = el('input', { type: 'url', value: wish.link, maxLength: 500, placeholder: 'Shop link', ariaLabel: `Shop link for ${wish.title}` });
        const save = () => change(() => api(`/tracker/wishlist/${wish.id}`, 'PUT', { price: price.value, link: link.value }), 'Saved.');
        price.onchange = link.onchange = save;
        const body = el('div', {},
            el('strong', { textContent: wish.title }),
            el('span', { className: 'small', textContent: wish.author }),
            price, link);
        if (wish.link) body.append(el('a', { href: wish.link, target: '_blank', rel: 'noopener noreferrer', textContent: 'Open the shop page' }));
        body.append(el('div', { className: 'row' },
            el('button', { type: 'button', textContent: 'I bought it', onclick: () => change(
                () => api(`/tracker/wishlist/${wish.id}/bought`, 'POST'), `“${wish.title}” is now in your library.`) }),
            el('button', { type: 'button', textContent: 'Remove', onclick: () => {
                if (confirm(`Take “${wish.title}” off your wishlist?`)) change(() => api(`/tracker/wishlist/${wish.id}`, 'DELETE'), 'Removed.');
            } })));
        const node = el('article', { className: 'card wish' });
        if (wish.cover) node.append(el('img', { src: wish.cover, alt: '', referrerPolicy: 'no-referrer' }));
        node.append(body);
        return node;
    }

    async function load() {
        const { wishes } = await api('/tracker/wishlist/data');
        $('wishes').replaceChildren(...wishes.map(card));
        if (!wishes.length) $('wishes').append(el('p', { textContent: 'Nothing on your wishlist yet. Scan a book in a shop and choose “Add to wishlist”.' }));
    }

    $('new').onsubmit = (event) => {
        event.preventDefault();
        const form = event.target;
        const values = Object.fromEntries(new FormData(form));
        change(async () => {
            await api('/tracker/wishlist', 'POST', values);
            form.reset();
        }, `Added “${values.title}”.`);
    };

    load().catch((err) => say(err.message, true));
})();
