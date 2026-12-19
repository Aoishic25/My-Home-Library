// The quick add form
(function () {
    const $ = (id) => document.getElementById(id);
    const NAMES = { book: 'book wishlist', anime: 'anime list', manga: 'manga list', show: 'watchlist', movie: 'watchlist' };

    function layout() {
        const kind = $('kind').value;
        $('author-row').hidden = !['book', 'manga'].includes(kind);
        $('author').required = kind === 'book';
        $('count-row').hidden = kind === 'book';
        $('count-row').firstChild.textContent = { anime: 'Seasons', manga: 'Volumes', show: 'Seasons', movie: 'Films' }[kind] || 'Count';
    }

    function waiting() {
        const items = window.Outbox.list();
        $('waiting').hidden = !items.length;
        $('queue').replaceChildren(...items.map((i) => Object.assign(document.createElement('li'), { textContent: `${i.title} → ${NAMES[i.kind]}` })));
    }

    const say = (text, bad) => { $('status').textContent = text; $('status').className = bad ? 'small bad' : 'small'; };

    $('kind').onchange = layout;
    $('quick').onsubmit = async (event) => {
        event.preventDefault();
        $('add').disabled = true;
        const entry = { kind: $('kind').value, title: $('title').value, author: $('author').value, link: $('link').value, count: $('count').value };
        try {
            const result = await window.Outbox.add(entry);
            say(result.sent ? `Added “${entry.title}” to ${result.where}.` : `No connection. “${entry.title}” is kept on this phone and will be added when you are back online.`);
            $('title').value = $('author').value = $('link').value = '';
        } catch (err) {
            say(err.message, true);
        } finally {
            $('add').disabled = false;
            waiting();
        }
    };
    window.addEventListener('outbox', (event) => {
        for (const { item, reply } of event.detail.added) say(`Added “${item.title}” to ${reply.where}.`);
        for (const { item, reply } of event.detail.refused) say(`“${item.title}”: ${reply.error}`, true);
        waiting();
    });

    layout();
    waiting();
})();
