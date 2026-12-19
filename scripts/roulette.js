// The "What should I watch tonight?" card on the watchlist page
(function () {
    const $ = (id) => document.getElementById(id);
    const recent = []; // what was just picked, so spinning again gives something new

    async function spin() {
        $('pick').disabled = true;
        $('result').textContent = 'Spinning…';
        try {
            const query = new URLSearchParams({ kind: $('kind').value, length: $('length').value, skip: recent.join(',') });
            const res = await fetch(`/watchlist/roulette?${query}`);
            const pick = await res.json();
            if (!res.ok) throw new Error(pick.error);
            if (pick.none) { $('result').textContent = 'Nothing on the list fits that. Try a different kind or length.'; return; }
            recent.unshift(pick.key);
            recent.length = Math.min(recent.length, 6);
            const title = Object.assign(document.createElement('strong'), { textContent: pick.title });
            const detail = Object.assign(document.createElement('span'), { textContent: `${pick.label} · ${pick.detail}${pick.fits > 1 ? ` · picked from ${pick.fits}` : ''}` });
            $('result').replaceChildren(title, detail);
        } catch (err) {
            $('result').textContent = err.message || 'Could not pick something.';
        } finally {
            $('pick').disabled = false;
        }
    }

    $('pick').onclick = spin;
})();
