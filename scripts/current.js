// The In progress tab: what you are watching and reading on AniList, and how far you are.
// Titles are only ever written with textContent, never as HTML.
(() => {
    const panel = document.getElementById('current');
    const el = (tag, props = {}, ...children) => {
        const node = Object.assign(document.createElement(tag), props);
        node.append(...children);
        return node;
    };

    function row(item) {
        const far = item.total ? `${item.unit} ${item.progress} of ${item.total}` : `${item.unit} ${item.progress}`;
        const node = el('div', { className: 'row' }, el('strong', { textContent: item.title }), el('span', { textContent: far }));
        if (item.total) {
            const fill = el('i');
            fill.style.width = `${Math.min(100, Math.round(item.progress / item.total * 100))}%`;
            node.append(el('div', { className: 'bar' }, fill));
        }
        return node;
    }

    async function load() {
        panel.replaceChildren(el('strong', { textContent: 'Asking AniList…' }));
        try {
            const res = await fetch('/watchlist/anilist/current');
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            if (!data.user) return panel.replaceChildren(el('strong', { textContent: 'Add your AniList username under What next?' }));
            const part = (title, list, none) => [el('strong', { textContent: title }),
                ...(list.length ? list.map(row) : [el('div', { className: 'row' }, el('span', { textContent: none }))])];
            panel.replaceChildren(...part('WATCHING', data.anime, 'Nothing on your Watching list.'),
                ...part('READING', data.manga, 'Nothing on your Reading list.'));
        } catch (err) {
            panel.replaceChildren(el('strong', { textContent: err.message || 'That didn’t work.' }));
        }
    }

    document.getElementById('now-tab').addEventListener('click', load);
})();
