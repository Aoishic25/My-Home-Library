// The reading recap: a picture of a month's or a year's books, made for Instagram. Your covers stand
// on drawn shelves, a series side by side, with the cat from your bookcase asleep underneath. It is
// drawn on a canvas in this browser; nothing is uploaded anywhere until you share it yourself.
(() => {
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const SERIF = 'Georgia, "Times New Roman", serif';
    const SCRIPT = '"Segoe Script", "Dancing Script", "Snell Roundhand", cursive';
    const STYLES = {
        paper: { back: ['#fdfbf5', '#f3eee1'], ink: '#1b1b1b', soft: '#6b655c', accent: '#8a5a3c', wood: '#ffffff', edge: '#1b1b1b' },
        academia: { back: ['#3a2c27', '#1f1714'], ink: '#f6ead2', soft: '#c4ae8c', accent: '#e0b660', wood: '#6b4a33', edge: '#1a100b' },
        lilac: { back: ['#e4dbfb', '#c9bbee'], ink: '#35254f', soft: '#66557f', accent: '#8a3d6b', wood: '#fbf8ff', edge: '#35254f' }
    };
    const $ = (id) => document.getElementById(id);
    const canvas = $('picture');
    const covers = new Map(); // address -> promise of the picture, or of null
    let data;
    let drawing = 0;

    const load = (src) => {
        if (!src) return Promise.resolve(null);
        if (!covers.has(src)) {
            covers.set(src, new Promise((resolve) => {
                const image = new Image();
                image.crossOrigin = 'anonymous'; // without it the canvas can't be saved
                image.referrerPolicy = 'no-referrer';
                image.onload = () => resolve(image);
                image.onerror = () => resolve(null);
                image.src = src;
            }));
        }
        return covers.get(src);
    };

    function lines(ctx, text, width, most) {
        const out = [''];
        for (const word of text.split(' ')) {
            const line = out[out.length - 1];
            if (!line || ctx.measureText(`${line} ${word}`).width <= width) out[out.length - 1] = line ? `${line} ${word}` : word;
            else out.push(word);
        }
        const kept = out.slice(0, most);
        if (out.length > most) kept[most - 1] += '…';
        return kept.map((line) => {
            let cut = line;
            while (cut.length > 1 && ctx.measureText(cut).width > width) cut = `${cut.slice(0, -2).trim()}…`;
            return cut;
        });
    }

    // fills the box with the middle of the picture, without squashing it
    function fill(ctx, image, x, y, w, h) {
        const scale = Math.max(w / image.width, h / image.height);
        const sw = w / scale;
        const sh = h / scale;
        ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, w, h);
    }

    function cover(ctx, book, image, x, y, w, h) {
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = w / 12;
        ctx.shadowOffsetX = w / 30;
        ctx.fillStyle = '#5b3d52';
        ctx.fillRect(x, y, w, h);
        ctx.shadowColor = 'transparent';
        if (image) {
            fill(ctx, image, x, y, w, h);
        } else { // no cover: a plain cloth one with the title
            ctx.fillStyle = '#fdf6e9';
            ctx.textAlign = 'center';
            const size = Math.round(w / 9);
            ctx.font = `700 ${size}px ${SERIF}`;
            lines(ctx, book.title.replace(/\s*\(.*\)$/, ''), w * 0.82, 4).forEach((line, i) => ctx.fillText(line, x + w / 2, y + h * 0.35 + i * size * 1.25));
        }
        ctx.restore();
    }

    // the cat from the bookcase, curled up asleep
    function cat() {
        const holder = document.createElement('div');
        holder.innerHTML = window.Decor.cat.svg;
        const svg = holder.querySelector('svg');
        svg.querySelectorAll('[display="none"]').forEach((part) => part.remove());
        const [, , w, h] = svg.getAttribute('viewBox').split(' ').map(Number);
        svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        svg.setAttribute('width', w * 6);
        svg.setAttribute('height', h * 6);
        return load(`data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`);
    }

    // a drawn plank: two lines and a little grain, like the ink bookcase
    function plank(ctx, x, y, w, look) {
        ctx.fillStyle = look.wood;
        ctx.strokeStyle = look.edge;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x, y, w, 16, 3);
        ctx.fill();
        ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let gx = x + 30; gx < x + w - 60; gx += 170) {
            ctx.moveTo(gx, y + 8);
            ctx.quadraticCurveTo(gx + 30, y + 5, gx + 62, y + 9);
        }
        ctx.stroke();
    }

    // the number of covers in a row that makes them largest
    function arrange(count, width, height, under) {
        let best = null;
        for (let columns = 1; columns <= Math.min(count, 12); columns++) {
            const rows = Math.ceil(count / columns);
            const gap = columns > 6 ? 10 : 22;
            const h = Math.min(height / rows - under, (width - gap * (columns - 1)) / columns * 1.5, 620);
            if (!best || h > best.h + 1) best = { columns, rows, gap, h, w: h / 1.5 };
        }
        return best;
    }

    // what: {over, title, books}; images are the covers, in the same order
    function draw(what, images, sleeper, shape, look, sign) {
        const W = 1080;
        const H = shape === 'story' ? 1920 : 1350;
        const top = shape === 'story' ? 170 : 0; // Instagram covers the top and bottom of a story
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        const paint = ctx.createLinearGradient(0, 0, 0, H);
        paint.addColorStop(0, look.back[0]);
        paint.addColorStop(1, look.back[1]);
        ctx.fillStyle = paint;
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = look.ink; // a hand-ruled double frame
        ctx.lineWidth = 3;
        ctx.strokeRect(28, 28, W - 56, H - 56);
        ctx.lineWidth = 1;
        ctx.strokeRect(40, 40, W - 80, H - 80);

        const centred = (text, y, font, colour, gap = 0) => {
            ctx.textAlign = 'center';
            ctx.font = font;
            ctx.fillStyle = colour;
            ctx.letterSpacing = `${gap}px`;
            ctx.fillText(text, W / 2 + gap / 2, y);
            ctx.letterSpacing = '0px';
        };
        centred(what.over, top + 118, `italic 36px ${SERIF}`, look.accent, 2);
        const size = what.title.length > 7 ? 118 : 150;
        centred(what.title.toUpperCase(), top + 250, `400 ${size}px ${SERIF}`, look.ink, 10);
        ctx.strokeStyle = look.accent; // a flourish with a star in the middle
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (const side of [-1, 1]) {
            ctx.moveTo(W / 2 + side * 34, top + 298);
            ctx.bezierCurveTo(W / 2 + side * 110, top + 270, W / 2 + side * 190, top + 326, W / 2 + side * 260, top + 292);
        }
        ctx.stroke();
        centred('✦', top + 310, `34px ${SERIF}`, look.accent);

        // the shelves
        const books = what.books;
        const area = { y: top + 350, h: shape === 'story' ? 1090 : 720, w: 920 };
        const under = books.length > 14 ? 78 : 90; // the plank, stars and series name below each row
        const grid = arrange(books.length, area.w, area.h, under);
        const startY = area.y + (area.h - grid.rows * (grid.h + under)) / 2;
        for (let row = 0; row < grid.rows; row++) {
            const first = row * grid.columns;
            const inRow = books.slice(first, first + grid.columns);
            const left = W / 2 - (inRow.length * grid.w + (inRow.length - 1) * grid.gap) / 2;
            const y = startY + row * (grid.h + under);
            const floor = y + grid.h;
            const at = (i) => left + i * (grid.w + grid.gap);
            inRow.forEach((book, i) => cover(ctx, book, images[first + i], at(i), y, grid.w, grid.h));
            const shelf = Math.max(inRow.length * (grid.w + grid.gap) + 60, grid.rows > 1 ? area.w : 620);
            plank(ctx, (W - shelf) / 2, floor, shelf, look);
            const star = Math.max(9, Math.min(26, grid.w / 7));
            inRow.forEach((book, i) => {
                if (!book.rating) return;
                ctx.textAlign = 'center';
                ctx.font = `${star}px ${SERIF}`;
                ctx.fillStyle = look.accent;
                ctx.fillText('★'.repeat(book.rating), at(i) + grid.w / 2, floor + 18 + star);
            });
            // a series is named under its books, with a bracket holding them together
            for (let i = 0; i < inRow.length;) {
                let end = i + 1;
                while (end < inRow.length && inRow[end].series && inRow[end].series === inRow[i].series) end++;
                if (end - i > 1) {
                    const from = at(i) + 6;
                    const to = at(end - 1) + grid.w - 6;
                    const by = floor + 24 + star;
                    ctx.strokeStyle = look.soft;
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    ctx.moveTo(from, by);
                    ctx.lineTo(from, by + 7);
                    ctx.lineTo(to, by + 7);
                    ctx.lineTo(to, by);
                    ctx.stroke();
                    ctx.textAlign = 'center';
                    // smaller lettering for a long name, so it is not cut short
                    let type = books.length > 14 ? 21 : 26;
                    ctx.font = `italic ${type}px ${SERIF}`;
                    while (type > 12 && ctx.measureText(inRow[i].series).width > to - from + 40) ctx.font = `italic ${--type}px ${SERIF}`;
                    ctx.fillStyle = look.ink;
                    ctx.fillText(lines(ctx, inRow[i].series, to - from + 40, 1)[0], (from + to) / 2, by + 9 + type);
                }
                i = end;
            }
        }

        // the cat asleep on her own little shelf, with the numbers beside her
        const base = area.y + area.h + (shape === 'story' ? 170 : 140);
        if (sleeper) ctx.drawImage(sleeper, 110, base - 250 * sleeper.height / sleeper.width + 3, 250, 250 * sleeper.height / sleeper.width);
        plank(ctx, 90, base, 300, look);
        const pages = books.reduce((sum, b) => sum + (b.pages || 0), 0);
        const rates = books.filter((b) => b.rating);
        const facts = [`${books.length} ${books.length === 1 ? 'book' : 'books'}`];
        if (pages) facts.push(`${pages.toLocaleString('en')} pages`);
        if (rates.length) facts.push(`${(rates.reduce((s, b) => s + b.rating, 0) / rates.length).toFixed(1).replace('.0', '')}★`);
        ctx.textAlign = 'right';
        ctx.fillStyle = look.ink;
        ctx.font = `32px ${SERIF}`;
        ctx.fillText(facts.join('  ·  '), W - 90, base - 46);
        ctx.fillStyle = look.accent;
        ctx.font = `34px ${SCRIPT}`;
        ctx.fillText(`~ ${sign} ~`, W - 90, base + 14);
    }

    // what to put on the picture, from the choices on the page
    function chosen() {
        if ($('span').value === 'year') {
            const all = data.year === 'all';
            return { over: all ? 'every book on my' : 'a year on my shelf', title: all ? 'Read Shelf' : String(data.year), books: data.all, name: `${data.year}` };
        }
        const month = Number($('month').value);
        return { over: `what I read in ${data.year}`, title: MONTHS[month - 1] || '', books: data.months[month] || [], name: `${data.year}-${String(month).padStart(2, '0')}` };
    }

    async function show() {
        const what = chosen();
        $('share').disabled = true;
        canvas.hidden = !what.books.length;
        if (!what.books.length) { $('status').textContent = 'No books finished yet.'; return; }
        const turn = ++drawing;
        $('status').textContent = 'Drawing…';
        const [sleeper, ...images] = await Promise.all([cat(), ...what.books.map((b) => load(b.cover))]);
        if (turn !== drawing) return;
        draw(what, images, sleeper, $('shape').value, STYLES[$('style').value], $('sign').value.trim() || 'from my shelf');
        $('status').textContent = '';
        $('share').disabled = false;
    }

    async function year(wanted) {
        const res = await fetch(`/tracker/recap/data${wanted ? `?year=${wanted}` : ''}`);
        data = await res.json();
        if (!res.ok) throw new Error(data.error);
        const whole = $('span').value === 'year';
        $('month-label').hidden = whole;
        const years = data.years.length ? data.years : [data.year];
        $('year').replaceChildren(...years.map((y) => new Option(y, y)), ...(whole ? [new Option('All years', 'all')] : []));
        $('year').value = data.year;
        const months = Object.keys(data.months).map(Number).sort((a, b) => b - a);
        $('month').replaceChildren(...months.map((m) => new Option(`${MONTHS[m - 1]} (${data.months[m].length})`, m)));
        await show();
    }

    const failed = (err) => { $('status').textContent = err.message || 'That didn’t work.'; };

    $('share').onclick = () => canvas.toBlob(async (blob) => {
        if (!blob) return failed(new Error('The picture could not be made.'));
        const name = `reading-${chosen().name}.png`;
        const file = new File([blob], name, { type: 'image/png' });
        if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { // a phone; a computer saves it
            try { await navigator.share({ files: [file] }); return; } catch (err) { if (err.name === 'AbortError') return; }
        }
        const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }, 'image/png');

    $('sign').value = localStorage.getItem('recapSign') || '';
    $('sign').onchange = () => { localStorage.setItem('recapSign', $('sign').value); show().catch(failed); };
    $('year').onchange = () => year($('year').value).catch(failed);
    // "All years" belongs to the year picture only
    $('span').onchange = () => year(data.year === 'all' && $('span').value === 'month' ? '' : data.year).catch(failed);
    ['month', 'shape', 'style'].forEach((id) => { $(id).onchange = () => show().catch(failed); });
    year().catch(failed);
})();
