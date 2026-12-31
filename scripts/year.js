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
                bar.style.width = `${y.books ? Math.max(2, y.books / peak * 100) : 0}%`;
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

    // A cover ready to draw, or null if it cannot be had (the picture can only be saved if the site allows its use)
    const loadCover = (src) => new Promise((resolve) => {
        if (!src) return resolve(null);
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.referrerPolicy = 'no-referrer';
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = src;
    });

    // The columns that make the covers largest in the space given
    function grid(count, width, height, gap) {
        let best = { columns: 1, w: 0 };
        for (let columns = 1; columns <= count; columns++) {
            const rows = Math.ceil(count / columns);
            const w = Math.min((width - gap * (columns - 1)) / columns, (height - gap * (rows - 1)) / rows / 1.5);
            if (w > best.w) best = { columns, w };
        }
        return best;
    }

    // A tall picture in the same colouring-page spirit, drawn on a canvas so it can be saved
    async function picture() {
        const books = data.covers.slice(0, 60);
        const images = await Promise.all(books.map((b) => loadCover(b.cover)));
        const W = 1080, H = 1350;
        const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
        const g = c.getContext('2d');
        const fit = (text, width) => { let t = text; while (g.measureText(t).width > width && t.length > 4) t = `${t.slice(0, -2)}…`; return t; };
        g.fillStyle = '#fffdf8'; g.fillRect(0, 0, W, H);
        g.strokeStyle = '#1b1b1b'; g.lineWidth = 4; g.strokeRect(36, 36, W - 72, H - 72);
        g.lineWidth = 1.5; g.strokeRect(52, 52, W - 104, H - 104);
        g.fillStyle = '#1b1b1b'; g.textAlign = 'center';
        g.font = '100px Georgia, serif'; g.fillText(String(data.year), W / 2, 165);
        g.font = '38px Georgia, serif'; g.fillText('in books', W / 2, 218);

        const top = 255, width = W - 160, height = 600, gap = 14;
        const { columns, w } = grid(books.length, width, height, gap);
        const h = w * 1.5, rows = Math.ceil(books.length / columns);
        const down = top + (height - (rows * h + (rows - 1) * gap)) / 2;
        books.forEach((book, i) => {
            const row = Math.floor(i / columns);
            const inRow = Math.min(columns, books.length - row * columns);
            const x = (W - (inRow * w + (inRow - 1) * gap)) / 2 + (i - row * columns) * (w + gap);
            const y = down + row * (h + gap);
            const image = images[i];
            if (image) {
                // trimmed to the same shape, not stretched
                const sw = Math.min(image.width, image.height / 1.5), sh = sw * 1.5;
                g.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, w, h);
            } else {
                g.fillStyle = '#ece6da'; g.fillRect(x, y, w, h);
                g.fillStyle = '#1b1b1b'; g.font = `${Math.max(10, w / 9)}px Georgia, serif`;
                g.fillText(fit(book.title, w - 8), x + w / 2, y + h / 2);
            }
            g.strokeStyle = '#1b1b1b'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
        });

        // six facts, two beside each other
        facts(data).slice(0, 6).forEach(([big, small], i) => {
            const x = i % 2 ? W * 0.72 : W * 0.28, y = 915 + Math.floor(i / 2) * 90;
            g.fillStyle = '#1b1b1b'; g.font = 'bold 36px Georgia, serif'; g.fillText(fit(big, 440), x, y);
            g.fillStyle = '#555'; g.font = '22px Georgia, serif'; g.fillText(fit(small, 450), x, y + 30);
        });

        const peak = Math.max(1, ...data.months.map((m) => m.books));
        const base = H - 100, slot = (W - 240) / 12;
        data.months.forEach((m, i) => {
            const bar = Math.max(4, m.books / peak * 70);
            g.fillStyle = '#fff'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 2.5;
            g.fillRect(120 + i * slot + 6, base - bar, slot - 12, bar); g.strokeRect(120 + i * slot + 6, base - bar, slot - 12, bar);
            g.fillStyle = '#1b1b1b'; g.font = '22px Georgia, serif'; g.fillText(m.name[0], 120 + i * slot + slot / 2, base + 28);
        });
        return c;
    }

    async function share() {
        const drawn = await picture();
        const blob = await new Promise((resolve) => drawn.toBlob(resolve, 'image/png'));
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
