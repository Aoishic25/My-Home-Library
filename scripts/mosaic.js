// The Reading Mosaic: one square per finished book, four triangles each
(function () {
    const SVG = 'http://www.w3.org/2000/svg';
    const COLUMNS = 8;
    const MIN_SQUARES = 40;
    // top, right, bottom, left: the corners of each triangle in a 60 x 60 square, meeting at the middle
    const TRIANGLES = ['0,0 60,0 30,30', '60,0 60,60 30,30', '0,60 60,60 30,30', '0,0 0,60 30,30'];
    const $ = (id) => document.getElementById(id);
    let data = null;
    let focus = null; // { part, index } while a choice in the key is picked
    let opened = null; // the id of the book whose square was tapped

    function el(tag, attrs, ...kids) {
        const node = document.createElement(tag);
        Object.assign(node, attrs || {});
        node.append(...kids);
        return node;
    }

    function svg(tag, attrs) {
        const node = document.createElementNS(SVG, tag);
        for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
        return node;
    }

    function square(sq) {
        const box = svg('svg', { viewBox: '0 0 60 60', class: 'tile', role: 'img' });
        const choices = sq ? sq.cells.map((c, i) => (c === null ? 'not known' : data.legend[i].labels[c])) : [];
        box.append(Object.assign(svg('title', {}), { textContent: sq ? `${sq.title} by ${sq.author}\n${data.legend.map((p, i) => `${p.title}: ${choices[i]}`).join(' · ')}` : 'Not read yet' }));
        TRIANGLES.forEach((points, i) => {
            const c = sq ? sq.cells[i] : null;
            const hidden = focus && (!sq || sq.cells[focus.part] !== focus.index || focus.part !== i);
            box.append(svg('polygon', { points, fill: c === null ? '#ffffff' : data.legend[i].colours[c], class: hidden && focus ? 'dim' : '' }));
        });
        box.append(svg('rect', { x: 0.75, y: 0.75, width: 58.5, height: 58.5, class: 'line', fill: 'none' }));
        box.append(svg('path', { d: 'M0 0L60 60M60 0L0 60', class: 'line', fill: 'none' }));
        if (sq) {
            box.setAttribute('role', 'button');
            box.setAttribute('tabindex', '0');
            box.setAttribute('aria-label', `${sq.title} by ${sq.author}`);
            box.dataset.id = sq.id;
            if (sq.id === opened) box.append(svg('rect', { x: 2, y: 2, width: 56, height: 56, class: 'chosen', fill: 'none' }));
            box.onclick = () => open(sq.id === opened ? null : sq.id);
            box.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); box.onclick(); } };
        }
        return box;
    }

    function drawGrid() {
        const total = Math.max(MIN_SQUARES, Math.ceil(data.squares.length / COLUMNS) * COLUMNS);
        $('mosaic').style.setProperty('--cols', COLUMNS);
        $('mosaic').replaceChildren(...Array.from({ length: total }, (_, i) => square(data.squares[i])));
        const n = data.squares.length;
        $('summary').textContent = n ? `${n} book${n === 1 ? '' : 's'} finished in ${data.year}.` : `Nothing finished in ${data.year} yet.`;
    }

    function open(id) {
        opened = id;
        drawGrid();
        drawDetail();
        if (id) $('detail').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    // The tapped book, with its genre and dates right there
    function drawDetail() {
        const sq = data.squares.find((x) => x.id === opened);
        $('detail').hidden = !sq;
        if (!sq) { $('detail').replaceChildren(); return; }
        const cover = sq.cover ? el('img', { src: sq.cover, alt: '', referrerPolicy: 'no-referrer' }) : '';
        const close = el('button', { type: 'button', textContent: 'Close' });
        close.onclick = () => open(null);
        $('detail').replaceChildren(cover, el('div', {},
            el('strong', { textContent: sq.title }),
            el('span', { className: 'small', textContent: [sq.author, sq.pages ? `${sq.pages} pages` : ''].filter(Boolean).join(' · ') }),
            editRow(sq, true), close));
    }

    function drawHighlights() {
        $('highlights').replaceChildren(...data.highlights.map(([big, words]) =>
            el('p', { className: 'fact' }, el('span', { textContent: big }), el('strong', { textContent: words }))));
    }

    function drawKey() {
        $('key').replaceChildren(...data.legend.map((part, p) => el('div', { className: `part ${part.key}` },
            el('h3', { textContent: part.title }),
            // only the genres you have used this year, the most used first; the other parts list every choice
            ...part.labels.map((label, i) => i).filter((i) => p !== 0 || data.counts[p][i]).sort((a, b) => (p === 0 ? data.counts[p][b] - data.counts[p][a] : 0)).map((i) => {
                const label = part.labels[i];
                const on = focus && focus.part === p && focus.index === i;
                const swatch = el('span', { className: 'swatch' });
                swatch.style.background = part.colours[i];
                const button = el('button', { type: 'button', className: `pick${on ? ' on' : ''}`, ariaPressed: String(!!on) },
                    swatch, el('span', { textContent: label }), el('small', { textContent: data.counts[p][i] || '' }));
                button.onclick = () => { focus = on ? null : { part: p, index: i }; drawGrid(); drawKey(); };
                return button;
            }))));
    }

    // The real number of days between your two dates (the colours group days into ranges, this does not)
    const took = (book) => {
        if (!book.started || !book.ended) return '';
        const days = Math.round((Date.parse(book.ended) - Date.parse(book.started)) / 86400000);
        return days < 0 ? '' : `${Math.max(1, days)} day${days > 1 ? 's' : ''}`;
    };

    // One row of the editor. Saving one row changes only that row; the others are left exactly as they are.
    function editRow(sq, inDetail) {
        let book = sq; // what is saved for this row now
        // each genre is listed once; "Not set" is there for a book with none, or to undo your own pick
        const genre = el('select', { ariaLabel: `Genre of ${sq.title}` },
            ...(sq.genre && !sq.genreSet ? [] : [el('option', { value: '', textContent: 'Not set' })]),
            ...data.genres.map((g) => el('option', { value: g, textContent: g, selected: sq.genre === g })));
        const started = el('input', { type: 'date', value: sq.started || '' });
        const finished = el('input', { type: 'date', value: sq.ended || '' });
        started.setAttribute('aria-label', `Start date of ${sq.title}`);
        finished.setAttribute('aria-label', `End date of ${sq.title}`);
        const status = el('span', { className: 'small', textContent: took(sq) });
        const save = async () => {
            status.textContent = 'Saving…';
            try {
                const res = await fetch(`/tracker/mosaic/books/${sq.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
                    // a genre you did not choose yourself is not stored as if you had
                    body: JSON.stringify({ genre: !book.genreSet && genre.value === (book.genre || '') ? '' : genre.value, started: started.value, finished: finished.value }) });
                if (!res.ok) throw new Error((await res.json()).error);
                await load(data.year, true); // redraw the picture and the key only, not the list you are editing
                const fresh = data.squares.find((x) => x.id === sq.id);
                // the other copy of these boxes must show the same thing
                if (inDetail) drawEditor(); else drawDetail();
                if (!fresh) { status.textContent = 'Saved. It now counts in another year.'; return; }
                book = fresh;
                status.textContent = took(fresh) ? `Saved: ${took(fresh)}.` : 'Saved.';
            } catch (err) {
                status.textContent = err.message || 'That did not save.';
                started.value = book.started || ''; // put back what is saved
                finished.value = book.ended || '';
            }
        };
        genre.onchange = save;
        // a date box reports a change at the first digit of the year (0002): wait for the whole year
        started.onchange = finished.onchange = (event) => { const v = event.target.value; if (!v || v >= '1900') save(); };
        return el('div', { className: 'edit-row' }, inDetail ? '' : el('span', { className: 'what', textContent: sq.title }), genre,
            el('label', {}, el('span', { textContent: 'Start date' }), started),
            el('label', {}, el('span', { textContent: 'End date' }), finished), status);
    }

    function drawEditor() {
        $('editor').replaceChildren(...(data.squares.length ? data.squares.map((sq) => editRow(sq)) : [el('p', { className: 'small', textContent: 'Finished books will be listed here.' })]));
    }

    // The mosaic as a picture to keep or share: the squares, the summary and what the colours mean
    function picture() {
        const W = 1080, M = 60, size = (W - 2 * M) / COLUMNS;
        const rows = Math.ceil(data.squares.length / COLUMNS);
        const used = data.legend.map((part, p) => part.labels.map((label, i) => ({ label, colour: part.colours[i], n: data.counts[p][i] })).filter((x) => x.n));
        const keyHeight = used.reduce((sum, list) => sum + (list.length ? 50 + Math.ceil(list.length / 4) * 34 : 0), 0);
        const H = 190 + rows * size + 40 + data.highlights.length * 46 + 30 + keyHeight + M;
        const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
        const g = c.getContext('2d');
        g.fillStyle = '#fffdf8'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#1b1b1b'; g.textAlign = 'center';
        g.font = '64px Georgia, serif'; g.fillText(`Reading mosaic ${data.year}`, W / 2, 100);
        g.font = '28px Georgia, serif'; g.fillText('genre (top) · pages (right) · month (bottom) · days (left)', W / 2, 150);
        const k = size / 60;
        g.strokeStyle = '#1b1b1b'; g.lineWidth = 1.5;
        data.squares.forEach((sq, n) => {
            const x = M + (n % COLUMNS) * size, y = 190 + Math.floor(n / COLUMNS) * size;
            TRIANGLES.forEach((points, i) => {
                g.beginPath();
                points.split(' ').forEach((pt, j) => { const [a, b] = pt.split(',').map(Number); g[j ? 'lineTo' : 'moveTo'](x + a * k, y + b * k); });
                g.closePath();
                g.fillStyle = sq.cells[i] === null ? '#ffffff' : data.legend[i].colours[sq.cells[i]];
                g.fill(); g.stroke();
            });
        });
        let y = 190 + rows * size + 60;
        g.textAlign = 'left';
        for (const [big, words] of data.highlights) {
            g.fillStyle = '#1b1b1b'; g.font = 'bold 28px Georgia, serif'; g.fillText(`${big}:`, M, y);
            const from = M + g.measureText(`${big}: `).width;
            g.font = '28px Georgia, serif';
            let text = words;
            while (g.measureText(text).width > W - M - from && text.length > 4) text = `${text.slice(0, -2)}…`;
            g.fillText(text, from, y);
            y += 46;
        }
        y += 30;
        used.forEach((list, p) => {
            if (!list.length) return;
            g.fillStyle = '#1b1b1b'; g.font = 'italic bold 28px Georgia, serif'; g.fillText(data.legend[p].title, M, y);
            list.forEach((item, i) => {
                const x = M + (i % 4) * ((W - 2 * M) / 4), at = y + 16 + Math.floor(i / 4) * 34;
                g.fillStyle = item.colour; g.fillRect(x, at, 22, 22); g.strokeRect(x, at, 22, 22);
                g.fillStyle = '#1b1b1b'; g.font = '22px Georgia, serif'; g.fillText(`${item.label} (${item.n})`, x + 32, at + 19);
            });
            y += 50 + Math.ceil(list.length / 4) * 34;
        });
        return c;
    }

    async function share() {
        const blob = await new Promise((resolve) => picture().toBlob(resolve, 'image/png'));
        const file = new File([blob], `reading-mosaic-${data.year}.png`, { type: 'image/png' });
        if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { // a phone; a computer saves it
            try { await navigator.share({ files: [file], title: `Reading mosaic ${data.year}` }); return; } catch (err) { if (err.name === 'AbortError') return; }
        }
        const link = el('a', { href: URL.createObjectURL(blob), download: file.name });
        document.body.append(link); link.click(); link.remove();
    }

    async function load(year, keepEditor) {
        const res = await fetch(`/tracker/mosaic/data${year ? `?year=${year}` : ''}`, { cache: 'no-store', headers: { Accept: 'application/json' } });
        if (!res.ok) { $('summary').textContent = 'The mosaic could not be loaded.'; return; }
        data = await res.json();
        $('year').replaceChildren(...data.years.map((y) => el('option', { value: y, textContent: y, selected: y === data.year })));
        drawGrid();
        drawKey();
        drawHighlights();
        $('share').disabled = !data.squares.length;
        if (!keepEditor) { drawEditor(); drawDetail(); }
    }

    $('year').onchange = () => { focus = null; opened = null; load($('year').value); };
    $('share').onclick = share;
    load();
})();
