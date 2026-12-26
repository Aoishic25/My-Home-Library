// The year in review, and a picture of it to keep or share
(function () {
    const $ = (id) => document.getElementById(id);
    let data = null;

    const el = (tag, attrs, ...kids) => { const n = document.createElement(tag); Object.assign(n, attrs || {}); n.append(...kids); return n; };
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

    // The facts worth telling, as short lines; the page and the picture both use these
    function facts(d) {
        const lines = [];
        if (!d.count) return lines;
        lines.push([plural(d.count, 'book'), `${d.pages.toLocaleString()} pages in all, about ${d.averagePages} a book`]);
        if (d.goal) lines.push([d.goal.done ? 'Goal reached' : `${d.count} of ${d.goal.target}`, d.goal.done ? `You set out to read ${d.goal.target} and read ${d.count}` : 'books towards this year’s goal']);
        if (d.hours) lines.push([`${d.hours} hours`, 'of timed reading']);
        if (d.busiest) lines.push([d.busiest.name, `your busiest month, ${plural(d.busiest.books, 'book')}`]);
        if (d.genres[0]) lines.push([d.genres[0].name, `your favourite genre${d.genres[1] ? `, then ${d.genres[1].name}` : ''}`]);
        if (d.authors[0]) lines.push([d.authors[0].name, `most read author, ${plural(d.authors[0].count, 'book')}`]);
        if (d.longest) lines.push([d.longest.title, `longest, ${d.longest.pages.toLocaleString()} pages`]);
        if (d.shortest && d.shortest.title !== (d.longest && d.longest.title)) lines.push([d.shortest.title, `shortest, ${d.shortest.pages.toLocaleString()} pages`]);
        if (d.fastest) lines.push([d.fastest.title, `fastest read, ${plural(d.fastest.days, 'day')}`]);
        if (d.rating) lines.push([`${d.rating} ★`, 'average rating you gave']);
        return lines;
    }

    function drawCompare() {
        const { years, against } = data.comparison;
        $('compare').hidden = years.length < 2;
        const more = (n, word) => (n === 0 ? `the same number of ${word}s` : `${Math.abs(n).toLocaleString()} ${n > 0 ? 'more' : 'fewer'} ${word}${Math.abs(n) === 1 ? '' : 's'}`);
        const peak = Math.max(1, ...years.map((y) => y.books));
        $('compare').replaceChildren(
            el('h2', { textContent: 'Year by year' }),
            against ? el('p', { textContent: `${data.year} has ${more(against.books, 'book')} and ${more(against.pages, 'page')} than ${against.year}${against.soFar ? ' had by this date' : ''}.` }) : '',
            ...years.map((y) => {
                const bar = el('i');
                bar.style.width = `${Math.max(2, y.books / peak * 100)}%`;
                return el('div', { className: 'year-line' }, el('strong', { textContent: y.year }), el('span', { className: 'track' }, bar),
                    el('span', { className: 'small', textContent: `${plural(y.books, 'book')} · ${y.pages.toLocaleString()} pages` }));
            }));
    }

    function draw() {
        drawCompare();
        const lines = facts(data);
        $('story').hidden = !lines.length;
        $('shelf-card').hidden = !data.covers.length;
        $('share').disabled = !lines.length;
        $('status').textContent = lines.length ? '' : `Nothing finished in ${data.year} yet.`;
        const peak = Math.max(1, ...data.months.map((m) => m.books));
        $('story').replaceChildren(
            el('h2', { textContent: `Your ${data.year} in books` }),
            ...lines.map(([big, small]) => el('p', { className: 'fact' }, el('strong', { textContent: big }), el('span', { textContent: small }))),
            el('div', { className: 'bars', ariaLabel: 'Books finished each month' },
                ...data.months.map((m) => {
                    const bar = el('i', { title: `${m.name}: ${m.books}` });
                    bar.style.height = `${Math.max(3, m.books / peak * 100)}%`;
                    return el('span', {}, bar, el('small', { textContent: m.name[0] }));
                })));
        $('covers').replaceChildren(...data.covers.map((b) => b.cover
            ? Object.assign(el('img', { src: b.cover, alt: b.title, title: `${b.title} · ${b.author}`, loading: 'lazy' }), { referrerPolicy: 'no-referrer' })
            : el('span', { className: 'nocover', textContent: b.title })));
    }

    // A tall picture in the same colouring-page spirit, drawn on a canvas so it can be saved
    function picture() {
        const W = 1080, H = 1350;
        const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
        const g = c.getContext('2d');
        g.fillStyle = '#fffdf8'; g.fillRect(0, 0, W, H);
        g.strokeStyle = '#1b1b1b'; g.lineWidth = 4; g.strokeRect(36, 36, W - 72, H - 72);
        g.lineWidth = 1.5; g.strokeRect(52, 52, W - 104, H - 104);
        g.fillStyle = '#1b1b1b'; g.textAlign = 'center';
        g.font = '110px Georgia, serif'; g.fillText(String(data.year), W / 2, 190);
        g.font = '40px Georgia, serif'; g.fillText('in books', W / 2, 250);
        let y = 340;
        for (const [big, small] of facts(data).slice(0, 7)) {
            g.font = 'bold 54px Georgia, serif';
            let text = big;
            while (g.measureText(text).width > W - 200 && text.length > 4) text = `${text.slice(0, -2)}…`;
            g.fillText(text, W / 2, y);
            g.font = '30px Georgia, serif'; g.fillStyle = '#555';
            g.fillText(small.length > 60 ? `${small.slice(0, 58)}…` : small, W / 2, y + 42);
            g.fillStyle = '#1b1b1b';
            y += 110;
        }
        const peak = Math.max(1, ...data.months.map((m) => m.books));
        const base = H - 130, slot = (W - 240) / 12;
        data.months.forEach((m, i) => {
            const h = Math.max(4, m.books / peak * 110);
            g.fillStyle = '#fff'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 2.5;
            g.fillRect(120 + i * slot + 6, base - h, slot - 12, h); g.strokeRect(120 + i * slot + 6, base - h, slot - 12, h);
            g.fillStyle = '#1b1b1b'; g.font = '24px Georgia, serif'; g.fillText(m.name[0], 120 + i * slot + slot / 2, base + 34);
        });
        return c;
    }

    async function share() {
        const blob = await new Promise((resolve) => picture().toBlob(resolve, 'image/png'));
        const file = new File([blob], `my-${data.year}-in-books.png`, { type: 'image/png' });
        if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { // a phone; a computer saves it
            try { await navigator.share({ files: [file], title: `My ${data.year} in books` }); return; } catch (err) { if (err.name === 'AbortError') return; }
        }
        const link = el('a', { href: URL.createObjectURL(blob), download: file.name });
        document.body.append(link); link.click(); link.remove();
    }

    async function load(year) {
        const res = await fetch(`/tracker/year/data${year ? `?year=${year}` : ''}`);
        if (!res.ok) { $('status').textContent = 'The year in review could not be loaded.'; return; }
        data = await res.json();
        const years = [...new Set([...data.years, data.year])].sort((a, b) => b - a);
        $('year').replaceChildren(...years.map((y) => el('option', { value: y, textContent: y, selected: y === data.year })));
        draw();
    }

    $('year').onchange = () => load($('year').value);
    $('share').onclick = share;
    load();
})();
