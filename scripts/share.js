// Draws one shelf, as it looks on screen, into a picture and saves it.
window.ShelfPicture = (() => {
    const SCALE = 2;

    const load = (src) => new Promise((resolve) => {
        const image = new Image();
        image.crossOrigin = 'anonymous'; // without it the canvas can't be saved
        image.referrerPolicy = 'no-referrer';
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = src;
    });

    // Fills the box with the middle of the picture, like object-fit: cover
    function fill(ctx, image, x, y, w, h) {
        const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
        const sw = w / scale;
        const sh = h / scale;
        ctx.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
    }

    // One or two lines of lettering, shrunk until they fit
    function lettering(ctx, value, length, across) {
        const words = value.split(' ');
        for (let size = 13; size >= 6; size -= 0.5) {
            ctx.font = `bold ${size}px Georgia, serif`;
            const lines = [''];
            for (const word of words) {
                const longer = `${lines[lines.length - 1]} ${word}`.trim();
                if (ctx.measureText(longer).width <= length || !lines[lines.length - 1]) lines[lines.length - 1] = longer;
                else lines.push(word);
            }
            if (lines.length * size * 1.15 <= across && lines.every((l) => ctx.measureText(l).width <= length)) {
                lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * size * 1.15));
                return;
            }
        }
        ctx.fillText(value, 0, 0, length);
    }

    async function spine(ctx, node, w, h) {
        const flat = node.classList.contains('piled');
        const picture = node.querySelector('img');
        const image = picture ? await load(picture.src) : null;
        const background = /url\("(.+)"\)/.exec(node.style.backgroundImage);
        const photo = node.classList.contains('pictured') && !flat && background ? await load(background[1]) : null;
        ctx.fillStyle = node.style.backgroundColor;
        ctx.fillRect(0, 0, w, h);
        if (photo) return fill(ctx, photo, 0, 0, w, h);

        const plate = node.querySelector('.plate');
        const panel = plate && image ? (flat ? plate.offsetWidth : plate.offsetHeight) : 0;
        if (panel) fill(ctx, image, 0, 0, flat ? panel : w, flat ? h : panel);

        const title = node.querySelector('.title');
        if (title) {
            const length = (flat ? w : h) - panel - 14;
            ctx.save();
            ctx.translate(flat ? panel + (w - panel) / 2 : w / 2, flat ? h / 2 : panel + (h - panel) / 2);
            if (!flat) ctx.rotate(Math.PI / 2);
            ctx.fillStyle = node.style.color;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            lettering(ctx, title.textContent, length, (flat ? h : w) - 2);
            ctx.restore();
        }

        const shade = flat ? ctx.createLinearGradient(0, 0, 0, h) : ctx.createLinearGradient(0, 0, w, 0);
        shade.addColorStop(0, 'rgba(0,0,0,0.3)');
        shade.addColorStop(0.22, 'rgba(255,255,255,0.12)');
        shade.addColorStop(0.5, 'rgba(0,0,0,0)');
        shade.addColorStop(1, 'rgba(0,0,0,0.35)');
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, w, h);
    }

    // the veil, thinned around each light, as style11.css and shine() draw it on screen
    function night(box, width, height) {
        const veil = document.createElement('canvas');
        veil.width = width * SCALE;
        veil.height = height * SCALE;
        const ctx = veil.getContext('2d');
        ctx.scale(SCALE, SCALE);
        const left = box.clientLeft;
        const top = box.clientTop;
        ctx.fillStyle = 'rgba(8, 10, 36, 0.66)';
        ctx.fillRect(left, top, box.clientWidth, box.clientHeight);
        ctx.globalCompositeOperation = 'destination-out';
        const { lights = [], row = 0 } = box.shine || {};
        for (const l of lights) {
            const hole = ctx.createRadialGradient(left + l.x, top + l.y, 0, left + l.x, top + l.y, l.r);
            hole.addColorStop(0, 'rgba(0,0,0,1)');
            hole.addColorStop(0.45, 'rgba(0,0,0,0.7)');
            hole.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = hole;
            ctx.fillRect(0, 0, width, height);
        }
        for (let y = 0; row && y < box.clientHeight; y += row) {
            const hole = ctx.createLinearGradient(0, top + y, 0, top + y + row * 0.75);
            hole.addColorStop(0, 'rgba(0,0,0,0.8)');
            hole.addColorStop(0.4, 'rgba(0,0,0,0.45)');
            hole.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = hole;
            ctx.fillRect(left, top + y, box.clientWidth, row);
        }
        return veil;
    }

    // the strands are drawn by the stylesheet as repeating pictures, so repeat them the same way
    async function strands(ctx, box) {
        const node = box.querySelector('.lights');
        if (!node) return;
        const [w, h] = getComputedStyle(node).backgroundSize.split(' ').map(parseFloat);
        for (const part of [null, '::before', '::after']) {
            const source = /url\("(.+)"\)/.exec(getComputedStyle(node, part).backgroundImage);
            const image = source && await load(source[1].replace(/\\"/g, '"'));
            if (!image) continue;
            ctx.save();
            ctx.beginPath();
            ctx.rect(box.clientLeft, box.clientTop, box.clientWidth, box.clientHeight);
            ctx.clip();
            const start = (box.clientWidth - w) / 2;
            for (let y = 0; y < box.clientHeight; y += h) {
                for (let x = start - Math.ceil(start / w) * w; x < box.clientWidth; x += w) ctx.drawImage(image, box.clientLeft + x, box.clientTop + y, w, h);
            }
            ctx.restore();
        }
    }

    async function save(section, name) {
        const box = section.querySelector('.case');
        const area = box.getBoundingClientRect();
        const canvas = document.createElement('canvas');
        canvas.width = area.width * SCALE;
        canvas.height = area.height * SCALE;
        const ctx = canvas.getContext('2d');
        ctx.scale(SCALE, SCALE);

        const style = getComputedStyle(box);
        const frame = parseFloat(style.borderLeftWidth);
        ctx.fillStyle = style.borderLeftColor;
        ctx.fillRect(0, 0, area.width, area.height);
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--wall') || '#2b2f45';
        ctx.fillRect(frame, frame, area.width - frame * 2, area.height - frame - 6);
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(frame, frame, area.width - frame * 2, area.height - frame - 6);

        const planks = new Set();
        for (const node of box.querySelectorAll('.item')) {
            const seen = node.getBoundingClientRect();
            const w = node.offsetWidth;
            const h = node.offsetHeight;
            const x = seen.left - area.left + (seen.width - w) / 2;
            const floor = seen.bottom - area.top;
            planks.add(Math.round(node.closest('.slot').getBoundingClientRect().bottom - area.top));
            ctx.save();
            ctx.translate(x, floor - h);
            const svg = node.querySelector('svg');
            if (svg) {
                const copy = svg.cloneNode(true);
                copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
                copy.setAttribute('width', w);
                copy.setAttribute('height', h);
                // the picture has no stylesheet, so carry over what is hidden or switched off
                const twins = copy.querySelectorAll('*');
                svg.querySelectorAll('*').forEach((part, i) => {
                    const shown = getComputedStyle(part);
                    if (shown.display === 'none') twins[i].setAttribute('display', 'none');
                    if (shown.visibility === 'hidden') twins[i].setAttribute('visibility', 'hidden');
                    if (part.hasAttribute('style')) {
                        twins[i].style.fill = shown.fill;
                        twins[i].style.stopColor = shown.stopColor;
                    }
                    if (node.classList.contains('off') && part.matches('.shade, .glass')) {
                        twins[i].style.fill = shown.fill;
                        twins[i].style.opacity = shown.opacity;
                    }
                });
                const image = await load(`data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`);
                if (image) ctx.drawImage(image, 0, 0, w, h);
            } else if (node.classList.contains('face')) {
                const image = await load(node.querySelector('img').src);
                if (image) fill(ctx, image, 0, 0, w, h);
            } else {
                await spine(ctx, node, w, h);
            }
            ctx.restore();
        }
        ctx.fillStyle = style.borderLeftColor;
        for (const y of planks) ctx.fillRect(frame, y, area.width - frame * 2, 9);
        if (document.body.classList.contains('night')) ctx.drawImage(night(box, area.width, area.height), 0, 0, area.width, area.height);
        await strands(ctx, box);

        const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('The picture couldn’t be made.'))), 'image/png'));
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `${name.replace(/[^\w-]+/g, '-')}-shelf.png`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        return canvas;
    }

    return { save };
})();
