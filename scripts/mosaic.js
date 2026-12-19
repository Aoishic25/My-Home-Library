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
        return box;
    }

    function drawGrid() {
        const total = Math.max(MIN_SQUARES, Math.ceil(data.squares.length / COLUMNS) * COLUMNS);
        $('mosaic').style.setProperty('--cols', COLUMNS);
        $('mosaic').replaceChildren(...Array.from({ length: total }, (_, i) => square(data.squares[i])));
        const n = data.squares.length;
        $('summary').textContent = n ? `${n} book${n === 1 ? '' : 's'} finished in ${data.year}.` : `Nothing finished in ${data.year} yet.`;
    }

    function drawKey() {
        $('key').replaceChildren(...data.legend.map((part, p) => el('div', { className: 'part' },
            el('h3', { textContent: part.title }),
            ...part.labels.map((label, i) => {
                if (part.key === 'genre' && !data.counts[p][i]) return ''; // too many to list: only the ones you have
                const on = focus && focus.part === p && focus.index === i;
                const swatch = el('span', { className: 'swatch' });
                swatch.style.background = part.colours[i];
                const button = el('button', { type: 'button', className: on ? 'pick on' : 'pick', ariaPressed: String(!!on) },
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
    function editRow(sq) {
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
        return el('div', { className: 'edit-row' }, el('span', { className: 'what', textContent: sq.title }), genre,
            el('label', {}, el('span', { textContent: 'Start date' }), started),
            el('label', {}, el('span', { textContent: 'End date' }), finished), status);
    }

    function drawEditor() {
        $('editor').replaceChildren(...(data.squares.length ? data.squares.map(editRow) : [el('p', { className: 'small', textContent: 'Finished books will be listed here.' })]));
    }

    async function load(year, keepEditor) {
        const res = await fetch(`/tracker/mosaic/data${year ? `?year=${year}` : ''}`, { cache: 'no-store', headers: { Accept: 'application/json' } });
        if (!res.ok) { $('summary').textContent = 'The mosaic could not be loaded.'; return; }
        data = await res.json();
        $('year').replaceChildren(...data.years.map((y) => el('option', { value: y, textContent: y, selected: y === data.year })));
        drawGrid();
        drawKey();
        if (!keepEditor) drawEditor();
    }

    $('year').onchange = () => { focus = null; load($('year').value); };
    load();
})();
