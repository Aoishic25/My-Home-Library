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
                const on = focus && focus.part === p && focus.index === i;
                const swatch = el('span', { className: 'swatch' });
                swatch.style.background = part.colours[i];
                const button = el('button', { type: 'button', className: on ? 'pick on' : 'pick', ariaPressed: String(!!on) },
                    swatch, el('span', { textContent: label }), el('small', { textContent: data.counts[p][i] || '' }));
                button.onclick = () => { focus = on ? null : { part: p, index: i }; drawGrid(); drawKey(); };
                return button;
            }))));
    }

    function drawEditor() {
        $('editor').replaceChildren(...(data.squares.length ? data.squares.map((sq) => {
            const genre = el('select', { ariaLabel: `Genre of ${sq.title}` },
                el('option', { value: '', textContent: sq.genre && !sq.genreSet ? `${sq.genre} (from Goodreads or Hardcover)` : 'Not set' }),
                ...data.genres.map((g) => el('option', { value: g, textContent: g, selected: sq.genreSet && sq.genre === g })));
            const started = el('input', { type: 'date', ariaLabel: `Started ${sq.title}`, value: sq.started || '', max: sq.finished });
            const status = el('span', { className: 'small' });
            const save = async () => {
                status.textContent = 'Saving…';
                try {
                    const res = await fetch(`/tracker/mosaic/books/${sq.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ genre: genre.value, started: started.value }) });
                    if (!res.ok) throw new Error((await res.json()).error);
                    await load(data.year);
                } catch (err) {
                    status.textContent = err.message || 'That did not save.';
                }
            };
            genre.onchange = save;
            started.onchange = save;
            return el('div', { className: 'edit-row' }, el('span', { className: 'what', textContent: sq.title }), genre, started, status);
        }) : [el('p', { className: 'small', textContent: 'Finished books will be listed here.' })]));
    }

    async function load(year) {
        const res = await fetch(`/tracker/mosaic/data${year ? `?year=${year}` : ''}`);
        if (!res.ok) { $('summary').textContent = 'The mosaic could not be loaded.'; return; }
        data = await res.json();
        $('year').replaceChildren(...data.years.map((y) => el('option', { value: y, textContent: y, selected: y === data.year })));
        drawGrid();
        drawKey();
        drawEditor();
    }

    $('year').onchange = () => { focus = null; load($('year').value); };
    load();
})();
