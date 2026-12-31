// The year's reading challenge at the top of the Book Tracker: a goal you set, and a green bar for
// the books read so far. When a new year arrives it starts over by itself.
(() => {
    const box = document.getElementById('challenge');
    const $ = (id) => document.getElementById(id);
    let year = 0;

    async function api(path, options) {
        const res = await fetch('/tracker' + path, options);
        const result = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(result.error || 'That didn’t work.');
        return result;
    }

    async function load() {
        const data = await api('/stats/data');
        const { count, goal: target, progress: p } = data;
        year = data.year;
        $('challenge-title').textContent = `${year} Reading Challenge`;
        const books = (n) => `${n} book${n === 1 ? '' : 's'}`;
        const pace = p && p.pace ? { ahead: ` · ${books(p.by)} ahead of schedule`, behind: ` · ${books(p.by)} behind schedule`, on: ' · on track' }[p.pace] : '';
        $('challenge-text').textContent = !target ? `${books(count)} read in ${year}. How many do you want to read?`
            : count >= target ? `Challenge complete: ${count} of ${books(target)} read.`
            : `${count} of ${books(target)} read${pace}`;
        const percent = target ? Math.min(100, Math.round(count / target * 100)) : 0;
        $('challenge-bar').hidden = !target;
        $('challenge-bar').setAttribute('aria-valuenow', percent);
        $('challenge-fill').style.width = `${percent}%`;
        $('challenge-percent').textContent = target ? `${percent}%` : '';
        if (document.activeElement !== $('challenge-goal')) $('challenge-goal').value = target || '';
        $('challenge-save').textContent = target ? 'Change goal' : 'Start challenge';
        box.hidden = false;
    }

    const fail = (err) => { $('challenge-text').textContent = err.message; box.hidden = false; };

    $('challenge-form').onsubmit = (event) => {
        event.preventDefault();
        api('/goal', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ year, goal: Number($('challenge-goal').value) })
        }).then(load).catch(fail);
    };

    // a page left open over New Year, or come back to later, catches up
    setInterval(() => { if (year && new Date().getFullYear() !== year) load().catch(fail); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) load().catch(fail); });
    load().catch(fail);
})();
