// The "What should I watch or read next?" card on the watchlist and anime & manga pages
(function () {
    const $ = (id) => document.getElementById(id);
    const recent = []; // what was just picked, so asking again gives something new

    const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
    const select = (id, options) => el('select', { id }, ...options.map(([value, textContent]) => el('option', { value, textContent })));

    const box = $('roulette');
    box.setAttribute('aria-label', 'What should I watch or read next?');
    box.append(
        el('strong', { textContent: 'What should I watch or read next?' }),
        el('label', {}, 'Kind', select('kind', [['any', 'Anything'], ['show', 'Cartoons and shows'], ['movie', 'Movies'], ['anime', 'Anime'], ['manga', 'Manga']])),
        el('label', {}, 'Length', select('length', [['any', 'Any'], ['short', 'A quick one'], ['medium', 'In between'], ['long', 'A long binge']])),
        el('button', { type: 'button', id: 'pick', textContent: 'Pick for me' }),
        el('p', { id: 'result' }),
        el('div', { className: 'anilist' },
            el('label', {}, 'AniList username', el('input', { id: 'anilist-user', maxLength: 80, autocomplete: 'off' })),
            el('button', { type: 'button', id: 'anilist-save', textContent: 'Use my Planning lists' }),
            el('span', { id: 'anilist-status' })));
    $('result').setAttribute('aria-live', 'polite');
    // the anime & manga page starts on anime
    if (location.pathname === '/anime-manga') $('kind').value = 'anime';

    async function api(url, options) {
        const res = await fetch(url, { cache: 'no-store', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, ...options });
        const reply = await res.json();
        if (!res.ok) throw new Error(reply.error);
        return reply;
    }

    async function spin() {
        $('pick').disabled = true;
        $('result').textContent = 'Spinning…';
        try {
            const query = new URLSearchParams({ kind: $('kind').value, length: $('length').value, skip: recent.join(',') });
            const pick = await api(`/watchlist/roulette?${query}`);
            if (pick.none) { $('result').textContent = 'Nothing on the list fits that. Try a different kind or length.'; return; }
            recent.unshift(pick.key);
            recent.length = Math.min(recent.length, 6);
            $('result').replaceChildren(el('strong', { textContent: pick.title }),
                el('span', { textContent: `${pick.label} · ${pick.detail}${pick.fits > 1 ? ` · picked from ${pick.fits}` : ''}` }));
        } catch (err) {
            $('result').textContent = err.message || 'Could not pick something.';
        } finally {
            $('pick').disabled = false;
        }
    }

    const using = (user) => (user ? `Anime and manga come from ${user}’s Planning lists on AniList.` : 'Enter your username to pick from your AniList Planning lists.');

    $('pick').onclick = spin;
    $('anilist-save').onclick = async () => {
        $('anilist-status').textContent = 'Checking AniList…';
        try {
            const saved = await api('/watchlist/anilist', { method: 'POST', body: JSON.stringify({ user: $('anilist-user').value }) });
            recent.length = 0;
            $('anilist-user').value = saved.user;
            $('anilist-status').textContent = saved.user ? `${using(saved.user)} ${saved.anime} anime and ${saved.manga} manga planned.` : using('');
        } catch (err) {
            $('anilist-status').textContent = err.message;
        }
    };
    api('/watchlist/anilist').then(({ user }) => { $('anilist-user').value = user; $('anilist-status').textContent = using(user); }).catch(() => {});
})();
