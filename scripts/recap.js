// The monthly recap: a picture of the month's books, made for Instagram. It is drawn on a canvas
// in this browser from your covers; nothing is uploaded anywhere until you share it yourself.
(() => {
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const SERIF = 'Georgia, "Times New Roman", serif';
    const SANS = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';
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

    function cover(ctx, book, image, x, y, w, h, tilt) {
        ctx.save();
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate(tilt);
        ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
        ctx.shadowBlur = 45;
        ctx.shadowOffsetY = 24;
        ctx.fillStyle = '#5b3d52';
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.shadowColor = 'transparent';
        if (image) {
            fill(ctx, image, -w / 2, -h / 2, w, h);
        } else { // no cover: a plain cloth one with the title
            ctx.fillStyle = '#fdf6e9';
            ctx.textAlign = 'center';
            const size = Math.round(w / 9);
            ctx.font = `700 ${size}px ${SERIF}`;
            lines(ctx, book.title.replace(/\s*\(.*\)$/, ''), w * 0.82, 4).forEach((line, i) => ctx.fillText(line, 0, -size * 1.5 + i * size * 1.25));
        }
        // the light down the spine
        const spine = ctx.createLinearGradient(-w / 2, 0, -w / 2 + w * 0.09, 0);
        spine.addColorStop(0, 'rgba(0, 0, 0, 0.35)');
        spine.addColorStop(0.55, 'rgba(255, 255, 255, 0.18)');
        spine.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = spine;
        ctx.fillRect(-w / 2, -h / 2, w * 0.09, h);
        ctx.restore();
    }

    function stars(ctx, rating, x, y, size, colours) {
        ctx.textAlign = 'center';
        ctx.font = `${size}px ${SERIF}`;
        const step = size * 1.05;
        for (let i = 0; i < 5; i++) {
            ctx.fillStyle = i < rating ? colours.accent : colours.faint;
            ctx.fillText('★', x + (i - 2) * step, y);
        }
    }

    function background(ctx, W, H, style, image) {
        const cream = style === 'cream';
        const paint = ctx.createLinearGradient(0, 0, 0, H);
        paint.addColorStop(0, cream ? '#f8f1e4' : style === 'night' ? '#232a52' : '#3b2436');
        paint.addColorStop(1, cream ? '#eadcc3' : style === 'night' ? '#0e1024' : '#170f1c');
        ctx.fillStyle = paint;
        ctx.fillRect(0, 0, W, H);
        if (style === 'cover' && image) { // the top book, blurred, behind everything
            // shrinking it very small and stretching it again blurs it in every browser
            const small = document.createElement('canvas');
            small.width = 18;
            small.height = Math.round(18 * H / W);
            fill(small.getContext('2d'), image, 0, 0, small.width, small.height);
            const middle = document.createElement('canvas');
            middle.width = small.width * 6;
            middle.height = small.height * 6;
            const m = middle.getContext('2d');
            m.imageSmoothingQuality = 'high';
            m.drawImage(small, 0, 0, middle.width, middle.height);
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(middle, 0, 0, W, H);
            const shade = ctx.createLinearGradient(0, 0, 0, H);
            shade.addColorStop(0, 'rgba(14, 8, 20, 0.62)');
            shade.addColorStop(0.5, 'rgba(14, 8, 20, 0.42)');
            shade.addColorStop(1, 'rgba(14, 8, 20, 0.82)');
            ctx.fillStyle = shade;
            ctx.fillRect(0, 0, W, H);
        }
        return cream
            ? { ink: '#2d2118', soft: '#7a6754', accent: '#a8502f', faint: 'rgba(45, 33, 24, 0.18)', line: 'rgba(45, 33, 24, 0.3)' }
            : { ink: '#fdf6e9', soft: 'rgba(253, 246, 233, 0.72)', accent: '#f2c66d', faint: 'rgba(253, 246, 233, 0.22)', line: 'rgba(253, 246, 233, 0.35)' };
    }

    // books: the month's, best rated first. images: their covers, in the same order.
    function draw(books, images, year, month, shape, style) {
        const W = 1080;
        const H = shape === 'story' ? 1920 : 1350;
        const top = shape === 'story' ? 190 : 0; // Instagram covers the top and bottom of a story
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        const colours = background(ctx, W, H, style, images.find(Boolean));
        const spaced = (text, y, size, gap) => {
            ctx.textAlign = 'center';
            ctx.font = `600 ${size}px ${SANS}`;
            ctx.letterSpacing = `${gap}px`;
            ctx.fillText(text, W / 2 + gap / 2, y);
            ctx.letterSpacing = '0px';
        };

        ctx.fillStyle = colours.accent;
        spaced('WHAT I READ IN', top + 100, 28, 10);
        ctx.fillStyle = colours.ink;
        ctx.textAlign = 'center';
        ctx.font = `italic 700 ${month === 9 ? 140 : 165}px ${SERIF}`;
        ctx.fillText(MONTHS[month - 1], W / 2, top + 250);
        ctx.fillStyle = colours.soft;
        spaced(String(year), top + 305, 32, 16);

        // the covers, as large as they can be
        const shown = books.slice(0, books.length > 12 ? 11 : 12);
        const cells = books.length > 12 ? 12 : shown.length;
        const area = { y: top + 335, h: (shape === 'story' ? 1030 : 705), w: 940 };
        const columns = cells === 1 ? 1 : cells === 2 ? 2 : cells === 3 ? 3 : cells === 4 ? (shape === 'story' ? 2 : 4) : cells <= 6 ? 3 : 4;
        const rows = Math.ceil(cells / columns);
        const gapX = columns === 4 && cells === 4 ? -10 : 40; // four in a row sit close, so they can be large
        const gapY = cells === 1 ? 0 : 52;
        const rated = 40; // room under each cover for its stars
        const h = Math.min((area.h - gapY * (rows - 1)) / rows - rated, ((area.w - gapX * (columns - 1)) / columns) * 1.5, 640);
        const w = h / 1.5;
        const startY = area.y + (area.h - rows * (h + rated) - gapY * (rows - 1)) / 2;
        for (let i = 0; i < cells; i++) {
            const row = Math.floor(i / columns);
            const inRow = Math.min(columns, cells - row * columns);
            const x = W / 2 - (inRow * w + (inRow - 1) * gapX) / 2 + (i % columns) * (w + gapX);
            const y = startY + row * (h + rated + gapY);
            const tilt = cells === 1 ? -0.025 : [-0.03, 0.022, -0.016, 0.028][i % 4];
            if (i >= shown.length) {
                ctx.fillStyle = colours.faint;
                ctx.fillRect(x, y, w, h);
                ctx.fillStyle = colours.ink;
                ctx.textAlign = 'center';
                ctx.font = `700 ${Math.round(w / 3)}px ${SERIF}`;
                ctx.fillText(`+${books.length - shown.length}`, x + w / 2, y + h / 2 + w / 9);
                continue;
            }
            cover(ctx, shown[i], images[i], x, y, w, h, tilt);
            if (shown[i].rating) stars(ctx, shown[i].rating, x + w / 2, y + h + 40, Math.max(22, Math.min(40, w / 8)), colours);
        }

        // the numbers
        const base = area.y + area.h + (shape === 'story' ? 80 : 30);
        const pages = books.reduce((sum, b) => sum + (b.pages || 0), 0);
        const rates = books.filter((b) => b.rating);
        const numbers = [[books.length, books.length === 1 ? 'BOOK' : 'BOOKS']];
        if (pages) numbers.push([pages.toLocaleString('en'), 'PAGES']);
        if (rates.length) numbers.push([`${(rates.reduce((s, b) => s + b.rating, 0) / rates.length).toFixed(1).replace('.0', '')}★`, 'AVG RATING']);
        ctx.fillStyle = colours.line;
        ctx.fillRect(140, base, W - 280, 2);
        numbers.forEach(([value, label], i) => {
            const x = W / 2 + (i - (numbers.length - 1) / 2) * 300;
            ctx.textAlign = 'center';
            ctx.fillStyle = colours.ink;
            ctx.font = `700 78px ${SERIF}`;
            ctx.fillText(String(value), x, base + 100);
            ctx.fillStyle = colours.soft;
            ctx.font = `600 22px ${SANS}`;
            ctx.letterSpacing = '5px';
            ctx.fillText(label, x, base + 140);
            ctx.letterSpacing = '0px';
        });

        // one line about the favourite, or the only book
        const best = books[0];
        const note = books.length === 1 ? best.title : best.rating ? `Favourite: ${best.title}` : '';
        if (note) {
            ctx.textAlign = 'center';
            ctx.fillStyle = colours.ink;
            ctx.font = `italic 34px ${SERIF}`;
            const [line] = lines(ctx, note.replace(/\s*\([^()]*#\d+\)/, ''), W - 180, 1);
            ctx.fillText(line, W / 2, base + 210);
        }
        const genres = [...new Set(books.map((b) => b.genre).filter(Boolean))].slice(0, 3);
        const under = [books.length === 1 ? best.author : '', ...genres].filter(Boolean).join('  ·  ');
        if (under) {
            ctx.fillStyle = colours.soft;
            ctx.font = `26px ${SANS}`;
            ctx.textAlign = 'center';
            ctx.fillText(lines(ctx, under, W - 180, 1)[0], W / 2, base + 256);
        }
    }

    async function show() {
        const month = Number($('month').value);
        const books = [...(data.months[month] || [])].sort((a, b) => (b.rating || 0) - (a.rating || 0));
        $('share').disabled = true;
        canvas.hidden = !books.length;
        if (!books.length) { $('status').textContent = 'No books finished yet.'; return; }
        const turn = ++drawing;
        $('status').textContent = 'Drawing…';
        const images = await Promise.all(books.slice(0, 12).map((b) => load(b.cover)));
        if (turn !== drawing) return;
        draw(books, images, data.year, month, $('shape').value, $('style').value);
        $('status').textContent = '';
        $('share').disabled = false;
    }

    async function year(wanted) {
        const res = await fetch(`/tracker/recap/data${wanted ? `?year=${wanted}` : ''}`);
        data = await res.json();
        if (!res.ok) throw new Error(data.error);
        $('year').replaceChildren(...(data.years.length ? data.years : [data.year]).map((y) => new Option(y, y)));
        $('year').value = data.year;
        const months = Object.keys(data.months).map(Number).sort((a, b) => b - a);
        $('month').replaceChildren(...months.map((m) => new Option(`${MONTHS[m - 1]} (${data.months[m].length})`, m)));
        await show();
    }

    const failed = (err) => { $('status').textContent = err.message || 'That didn’t work.'; };

    $('share').onclick = () => canvas.toBlob(async (blob) => {
        if (!blob) return failed(new Error('The picture could not be made.'));
        const name = `reading-${data.year}-${String($('month').value).padStart(2, '0')}.png`;
        const file = new File([blob], name, { type: 'image/png' });
        if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { // a phone; a computer saves it
            try { await navigator.share({ files: [file] }); return; } catch (err) { if (err.name === 'AbortError') return; }
        }
        const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }, 'image/png');

    $('year').onchange = () => year($('year').value).catch(failed);
    ['month', 'shape', 'style'].forEach((id) => { $(id).onchange = () => show().catch(failed); });
    year().catch(failed);
})();
