// Draws the reading page from /tracker/stats/data. Book details are only written as text.
(() => {
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const $ = (id) => document.getElementById(id);
    const el = (tag, className, ...children) => {
        const node = document.createElement(tag);
        node.className = className;
        node.append(...children);
        return node;
    };
    let data;

    async function api(path, options) {
        const res = await fetch('/tracker' + path, options);
        const result = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(result.error || 'That didn’t work.');
        return result;
    }

    function fail(err) {
        $('status').textContent = err.message;
        $('status').hidden = false;
    }

    function cover(book) {
        const node = el('figure', 'cover');
        node.title = `${book.title} — ${book.author}`;
        if (book.cover) {
            node.append(Object.assign(el('img', ''), { src: book.cover, alt: book.title, loading: 'lazy', referrerPolicy: 'no-referrer' }));
        } else {
            node.append(el('span', 'no-cover', book.title));
        }
        node.append(el('figcaption', '', String(Number(book.dateRead.slice(8)))));
        return node;
    }

    function goal() {
        const { count, year } = data;
        const target = data.goal;
        // not while you are typing in it
        if (document.activeElement !== $('goal')) $('goal').value = target || '';
        $('goal-bar').style.width = `${target ? Math.min(100, count / target * 100) : 0}%`;
        if (!target) {
            $('goal-text').textContent = `${count} books in ${year}. Set a goal to track it.`;
            return;
        }
        // the pace is worked out by the server, so the bookcase trophy says the same
        const p = data.progress;
        let pace = '';
        if (p && p.pace) {
            pace = { ahead: ` ${p.by} ahead of pace.`, behind: ` ${p.by} behind pace.`, on: ' Right on pace.' }[p.pace];
            if (p.projected) pace += ` At this rate: about ${p.projected} by the end of ${year}.`;
        }
        $('goal-text').textContent = count >= target
            ? `Goal reached: ${count} of ${target} books.`
            : `${count} of ${target} books, ${target - count} to go.${pace}`;
    }

    // Days in a row, up to today, with a finished book or a timed session
    function streak() {
        const days = new Set([...data.sessions.map((s) => s.day), ...data.read.map((b) => b.dateRead)]);
        const note = $('streak');
        const day = (ago) => new Date(Date.now() - ago * 86400000).toLocaleDateString('en-CA');
        let ago = days.has(day(0)) ? 0 : 1; // a streak is not broken until a whole day passes
        let length = 0;
        while (days.has(day(ago + length))) length++;
        note.hidden = length < 2 || data.year !== new Date().getFullYear();
        note.textContent = `${length}-day reading streak${ago ? ': read today to keep it going' : ''}.`;
    }

    const length = (minutes) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`);

    function readingTime() {
        const total = (list) => list.reduce((sum, s) => sum + s.minutes, 0);
        const day = (ago) => new Date(Date.now() - ago * 86400000).toLocaleDateString('en-CA');
        const all = data.sessions;
        const parts = [`${length(total(all))} in ${data.year}`];
        if (data.year === new Date().getFullYear()) {
            parts.unshift(`${length(total(all.filter((s) => s.day === day(0))))} today`,
                `${length(total(all.filter((s) => s.day > day(7))))} in the last 7 days`);
        }
        $('time-text').textContent = all.length ? parts.join(' · ') : `No sessions timed in ${data.year} yet.`;
        $('sessions').replaceChildren(...all.slice(0, 10).map((s) => {
            const remove = Object.assign(el('button', 'remove', '✕'), { type: 'button', title: 'Remove this session' });
            remove.onclick = () => {
                if (!confirm(`Remove this ${s.minutes}-minute session?`)) return;
                api(`/sessions/${s.id}`, { method: 'DELETE' }).then(() => load(data.year)).catch(fail);
            };
            return el('li', 'session', el('span', '', `${s.day} — ${length(s.minutes)}${s.title ? `, ${s.title}` : ''}`), remove);
        }));
    }

    function draw() {
        $('year').replaceChildren(...data.years.map((y) => new Option(y, y, false, y === data.year)));
        goal();
        streak();
        $('save-wrap').disabled = !data.count;
        readingTime();

        const tile = (value, label) => el('div', 'tile', el('strong', '', String(value)), el('span', '', label));
        $('tiles').replaceChildren(
            tile(data.count, 'books finished'),
            tile(data.pages.toLocaleString(), 'pages'),
            tile(data.rating ? `${data.rating} ★` : '—', 'average rating'),
            tile(data.authors[0] ? data.authors[0].name : '—', 'most read author'));

        const most = Math.max(1, ...data.months.map((m) => m.books));
        $('chart').replaceChildren(...data.months.map((month, i) => {
            const bar = el('div', 'bar');
            bar.style.height = `${month.books / most * 100}%`;
            const column = el('div', 'column', el('span', 'value', month.books ? String(month.books) : ''),
                el('div', 'track', bar), el('span', '', MONTHS[i]));
            column.title = `${month.books} books, ${month.pages} pages`;
            return column;
        }));

        const busy = data.months.map((_, i) => i).filter((i) => data.months[i].books);
        $('calendar').replaceChildren(...busy.map((i) => el('div', 'month', el('h3', '', MONTHS[i]),
            el('div', 'covers', ...data.read.filter((b) => Number(b.dateRead.slice(5, 7)) === i + 1).map(cover)))));
        if (!busy.length) $('calendar').append(el('p', '', `Nothing finished in ${data.year} yet.`));
        $('undated').textContent = data.undated ? `${data.undated} books marked read have no finish date, so they aren’t counted.` : '';

        const fact = (label, book, extra) => book && el('div', 'fact', cover(book),
            el('div', '', el('small', '', label), el('strong', '', book.title), el('span', '', extra)));
        const best = [...data.read].sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
        $('wrap').replaceChildren(...[
            fact('Longest', data.longest, data.longest && `${data.longest.pages} pages`),
            fact('Shortest', data.shortest, data.shortest && `${data.shortest.pages} pages`),
            fact('Top rated', best && best.rating ? best : null, best && '★'.repeat(best.rating || 0))
        ].filter(Boolean));

        // every year side by side, and this year against last year at the same date
        const { rows, sameTime } = data.compare;
        $('years-card').hidden = rows.length < 2;
        const peak = Math.max(1, ...rows.map((r) => r.count));
        const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        $('years').replaceChildren(...rows.map((r) => el('li', r.year === data.year ? 'year-row current' : 'year-row',
            el('strong', '', String(r.year)),
            el('div', 'progress', Object.assign(el('span', ''), { style: `width: ${r.count / peak * 100}%` })),
            el('span', '', `${r.count} ${r.count === 1 ? 'book' : 'books'} · ${r.pages.toLocaleString()} pages${r.rating ? ` · ${r.rating} ★` : ''}${r.busiest ? ` · busiest ${MONTH[r.busiest - 1]}` : ''}`))));
        if (sameTime) {
            const gap = sameTime.now - sameTime.then;
            $('years-text').textContent = `By today in ${sameTime.previous} you had finished ${sameTime.then}; this year ${sameTime.now}${gap ? ` (${gap > 0 ? '+' : ''}${gap})` : ' (the same)'}.`;
        } else {
            $('years-text').textContent = '';
        }

        // books you are part way through, from the page you last logged on the bookcase
        $('reading-card').hidden = !data.reading.length;
        $('reading-now').replaceChildren(...data.reading.map((b) => el('li', 'now',
            el('strong', '', b.title),
            el('span', '', b.text),
            b.percent === null ? '' : el('div', 'progress', Object.assign(el('span', ''), { style: `width: ${b.percent}%` })))));

        $('quote-card').hidden = !data.quotes.length;
        if (data.quotes.length) {
            const pick = data.quotes[Math.floor(Math.random() * data.quotes.length)];
            const lines = pick.quotes.split(/\n\s*\n/).filter((q) => q.trim());
            $('quote').textContent = lines[Math.floor(Math.random() * lines.length)];
            $('quote-from').textContent = `${pick.title} — ${pick.author}`;
        }
    }

    // "My 2026 in books", drawn from what is on the page and saved as a picture
    $('save-wrap').onclick = () => {
        const canvas = document.createElement('canvas');
        window.WrapUp.draw(canvas, data);
        canvas.toBlob((blob) => {
            const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `my-${data.year}-in-books.png` });
            document.body.append(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(link.href), 10000);
        });
    };

    // what is on the screen, so an open page is only redrawn when something differs
    let drawn = '';
    let asked = 0;
    async function load(year) {
        const mine = ++asked;
        const next = await api(`/stats/data${year ? `?year=${year}` : ''}`);
        if (mine !== asked) return; // another year was chosen meanwhile
        data = next;
        const state = new Date().toDateString() + JSON.stringify(next);
        if (state === drawn) return;
        drawn = state;
        draw();
    }

    $('year').onchange = (event) => load(Number(event.target.value)).catch(fail);
    $('goal-form').onsubmit = (event) => {
        event.preventDefault();
        api('/goal', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ year: data.year, goal: Number($('goal').value) })
        }).then(() => load(data.year)).catch(fail);
    };

    // An open page keeps itself current: a new year, and changes made elsewhere (a finish date, a
    // sync, another device). A past year you are looking at stays chosen.
    let thisYear = new Date().getFullYear();
    function refresh() {
        if (document.hidden || !data) return;
        const now = new Date().getFullYear();
        const following = data.year === thisYear;
        thisYear = now;
        load(following ? now : data.year).catch(() => {}); // try again next time
    }
    setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);

    load().catch(fail);
})();
