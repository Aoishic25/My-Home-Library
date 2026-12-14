// Draws the bookcase from /tracker/bookcase/data and saves every change back.
// Book details are only ever written with textContent, never as HTML.
(() => {
    const ROW = 232;      // must match --row in style11.css
    const HOLD_MS = 350;  // how long a finger rests before a book lifts
    const DECOR = {
        plant: { name: 'Plant', w: 62, h: 108, svg: '<path d="M14 66h34l-5 40H19z" fill="#b5603b"/><path d="M11 60h40v9H11z" fill="#cc7047"/><g fill="#4f8a52"><g class="leaf"><ellipse cx="31" cy="34" rx="8" ry="28"/></g><g class="leaf late"><ellipse cx="17" cy="44" rx="7" ry="22" transform="rotate(-36 17 44)"/></g><g class="leaf later"><ellipse cx="45" cy="44" rx="7" ry="22" transform="rotate(36 45 44)"/></g></g>' },
        lamp: { name: 'Lamp', w: 66, h: 132, svg: '<ellipse cx="33" cy="127" rx="20" ry="4" fill="#8d7441"/><path d="M31 56h4v70h-4z" fill="#b8975a"/><path d="M15 18h36l12 40H3z" fill="#f4d79a"/><path d="M15 18h36l2 6H13z" fill="#fff0c4"/><path class="bulb" d="M8 58h50l-4 7H12z" fill="#fff6cf"/>' },
        cat: { name: 'Sleeping cat', w: 108, h: 58, svg: '<g class="breathe"><ellipse cx="58" cy="38" rx="40" ry="19" fill="#d08a4a"/><path d="M44 22q4 14 0 30M62 20q4 16 0 34M80 25q3 11 0 24" stroke="#a9672f" stroke-width="4" fill="none"/><circle cx="24" cy="36" r="17" fill="#d99657"/><path d="M11 26l1-16 12 10zM27 20l12-9-1 17z" fill="#d99657"/><path d="M15 36q4 3 8 0M28 36q4 3 8 0" stroke="#3b2414" stroke-width="1.6" fill="none"/><path d="M23 43l3 2 3-2" stroke="#3b2414" stroke-width="1.4" fill="none"/></g><path class="tail" d="M92 44q16 2 8 12-12 4-50 0" stroke="#c07b3d" stroke-width="7" stroke-linecap="round" fill="none"/>' },
        ivy: { name: 'Trailing ivy', w: 70, h: 120, svg: '<path d="M18 34h30l-4 26H22z" fill="#7b5a8c"/><g class="vine" fill="#5f9c5a" stroke="#3f6e3c" stroke-width="1.5"><path d="M24 36Q4 40 8 118" fill="none"/><circle cx="8" cy="60" r="5"/><circle cx="12" cy="76" r="4"/><circle cx="6" cy="92" r="5"/><circle cx="10" cy="112" r="4"/></g><g class="vine late" fill="#6fae66" stroke="#3f6e3c" stroke-width="1.5"><path d="M42 36q24 6 16 64" fill="none"/><circle cx="56" cy="48" r="5"/><circle cx="62" cy="66" r="4"/><circle cx="56" cy="84" r="5"/><circle cx="58" cy="100" r="4"/></g><g fill="#5f9c5a"><circle cx="24" cy="30" r="8"/><circle cx="36" cy="24" r="10"/><circle cx="47" cy="31" r="8"/></g>' },
        bookend: { name: 'Bookend', w: 40, h: 90, svg: '<path d="M4 2h10v76h24v10H4z" fill="#2f3238"/><path d="M6 4h3v72H6z" fill="#6c727c"/>' },
        candle: { name: 'Candle', w: 34, h: 82, svg: '<path class="flame" d="M17 4c9 13 7 22 0 22S8 17 17 4z" fill="#ffc857"/><rect x="8" y="30" width="18" height="48" rx="3" fill="#f3ead8"/><path d="M17 24v8" stroke="#333" stroke-width="2"/><ellipse cx="17" cy="79" rx="15" ry="3" fill="#8d7441"/>' },
        globe: { name: 'Globe', w: 68, h: 102, svg: '<ellipse cx="34" cy="98" rx="20" ry="4" fill="#5a3a20"/><path d="M31 76h6v20h-6z" fill="#8d6a32"/><path d="M52 14A34 34 0 0 1 20 74" stroke="#c79f45" stroke-width="4" fill="none"/><circle cx="32" cy="44" r="27" fill="#4a7fa8"/><path d="M14 30q12-12 24-6t2 16q-12 0-12 10t-12 2zM40 48q14-4 16 4t-12 16q-8-6-4-20z" fill="#7fae6a"/><circle cx="23" cy="33" r="9" fill="#fff" opacity=".18"/>' },
        teacup: { name: 'Cup of tea', w: 60, h: 66, svg: '<g class="steam" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".55"><path d="M20 24q-6-7 0-13t0-10"/><path d="M34 24q-6-7 0-13t0-10"/></g><ellipse cx="28" cy="62" rx="27" ry="4" fill="#d9cdb8"/><path d="M8 32h40q0 28-20 28T8 32z" fill="#f4ece0"/><path d="M47 37q14 0 10 9t-14 8" stroke="#f4ece0" stroke-width="4" fill="none"/><path d="M10 40h36" stroke="#7a9bc4" stroke-width="3"/>' },
        hourglass: { name: 'Hourglass', w: 48, h: 94, svg: '<path d="M4 2h40v8H4zM4 84h40v8H4z" fill="#8d6a32"/><path d="M10 10h28c0 22-12 30-12 37s12 15 12 37H10c0-22 12-30 12-37S10 32 10 10z" fill="#cfe8ee" opacity=".55"/><path d="M15 22h18c-3 10-7 14-9 22-2-8-6-12-9-22zM13 84q11-26 22 0z" fill="#e0b867"/><path class="grain" d="M24 46v24" stroke="#e0b867" stroke-width="2" stroke-dasharray="3 4"/>' },
        orb: { name: 'Crystal ball', w: 66, h: 80, svg: '<path d="M16 60h34l8 18H8z" fill="#4a3060"/><path d="M14 74h38" stroke="#c79f45" stroke-width="3"/><circle cx="33" cy="36" r="28" fill="#8f7bd6" opacity=".85"/><g class="swirl" fill="none" stroke="#e8dcff" stroke-width="2.5" stroke-linecap="round" opacity=".75"><path d="M18 40q6-18 24-12"/><path d="M48 34q-4 20-24 14"/></g><ellipse cx="23" cy="22" rx="7" ry="10" fill="#fff" opacity=".45" transform="rotate(35 23 22)"/>' },
        owl: { name: 'Owl', w: 56, h: 84, svg: '<path d="M8 40q0-32 20-32t20 32v16q0 22-20 22T8 56z" fill="#8a6748"/><path d="M11 16L8 2l14 8zM45 16l3-14-14 8z" fill="#8a6748"/><ellipse cx="28" cy="58" rx="13" ry="17" fill="#d9bd93"/><g class="blink"><circle cx="19" cy="30" r="9" fill="#fff3c4"/><circle cx="37" cy="30" r="9" fill="#fff3c4"/><circle cx="19" cy="30" r="4" fill="#20140b"/><circle cx="37" cy="30" r="4" fill="#20140b"/></g><path d="M28 36l-4 6 4 5 4-5z" fill="#e09a3e"/><path d="M18 78h8M30 78h8" stroke="#e09a3e" stroke-width="5" stroke-linecap="round"/>' },
        frame: { name: 'Framed picture', w: 74, h: 92, svg: '<rect x="3" y="3" width="68" height="86" rx="3" fill="#c79f45"/><rect x="10" y="10" width="54" height="72" fill="#9fd0e6"/><circle cx="48" cy="28" r="8" fill="#ffe08a"/><path d="M10 66l18-24 14 18 8-10 14 16v16H10z" fill="#5f8f6a"/><path d="M10 72q20-10 54 0v10H10z" fill="#3f6e4c"/>' },
        lantern: { name: 'Lantern', w: 46, h: 98, svg: '<path d="M16 14q7-18 14 0" stroke="#2f3238" stroke-width="3" fill="none"/><path d="M8 26l15-13 15 13z" fill="#2f3238"/><rect x="10" y="26" width="26" height="58" fill="#ffd27a" opacity=".55"/><path class="flame" d="M23 46c8 11 6 20 0 20s-8-9 0-20z" fill="#ffb03a"/><path d="M10 26v58M36 26v58M23 26v14" stroke="#2f3238" stroke-width="3"/><rect x="6" y="84" width="34" height="11" rx="2" fill="#2f3238"/>' },
        pumpkin: { name: 'Pumpkin', w: 76, h: 62, svg: '<path d="M36 14q0-12 10-12l1 5q-5 1-5 9z" fill="#5f7a3a"/><ellipse cx="22" cy="38" rx="19" ry="22" fill="#d9731f"/><ellipse cx="54" cy="38" rx="19" ry="22" fill="#d9731f"/><ellipse cx="38" cy="38" rx="20" ry="24" fill="#ec8a2e"/><path d="M38 16q-10 22 0 44M38 16q10 22 0 44" stroke="#c2661a" stroke-width="2" fill="none"/>' },
        clock: { name: 'Mantel clock', w: 70, h: 80, svg: '<path d="M6 76V36a29 29 0 0 1 58 0v40z" fill="#5f3d29"/><rect x="2" y="73" width="66" height="7" rx="2" fill="#3d2618"/><circle cx="35" cy="39" r="23" fill="#f6efdd" stroke="#c79f45" stroke-width="3"/><path d="M35 20v4M35 54v4M16 39h4M50 39h4" stroke="#333" stroke-width="2"/><path class="hand hour" d="M35 39V27" stroke="#222" stroke-width="3" stroke-linecap="round"/><path class="hand minute" d="M35 39V22" stroke="#222" stroke-width="2" stroke-linecap="round"/>' }
    };

    // One click sets the wood, wall, wallpaper and whether spines or covers show
    const THEMES = {
        'Dark academia': { wood: 'walnut', wall: '#2e2420', paper: 'damask' },
        'Midnight sky': { wood: 'metal', wall: '#1b2147', paper: 'moons' },
        'Starry attic': { wood: 'oak', wall: '#3b2f63', paper: 'stars' },
        'Cottage garden': { wood: 'white', wall: '#cfe0c6', paper: 'flowers' },
        'Rose parlour': { wood: 'white', wall: '#e8c3c6', paper: 'hearts' },
        'Reading conservatory': { wood: 'oak', wall: '#2f4b3c', paper: 'leaves' },
        'Old bookshop': { wood: 'walnut', wall: '#7c4a32', paper: 'brick' },
        'Lilac study': { wood: 'white', wall: '#cebff8', paper: 'trellis' }
    };

    const cases = document.getElementById('cases');
    const toolbar = document.getElementById('toolbar');
    const status = document.getElementById('status');
    let data;
    let picked = null;   // { shelf, index }
    let drag = null;
    let saving = Promise.resolve();
    let statusTimer;

    const el = (tag, props = {}, ...children) => {
        const node = Object.assign(document.createElement(tag), props);
        node.append(...children);
        return node;
    };
    const option = (value, label) => el('option', { value, textContent: label });
    const shelfById = (id) => data.shelves.find((s) => s.id === id);

    function say(message, isError) {
        clearTimeout(statusTimer);
        status.textContent = message;
        status.className = isError ? 'error' : '';
        status.hidden = false;
        statusTimer = setTimeout(() => { status.hidden = true; }, 4500);
    }

    async function api(path, method, body, type) {
        const options = { method, headers: {} };
        if (body !== undefined) {
            options.headers['Content-Type'] = type || 'application/json';
            options.body = type ? body : JSON.stringify(body);
        }
        const res = await fetch('/tracker' + path, options);
        const result = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(result.error || 'That didn’t work.');
        return result;
    }

    // Changes are sent one after another; a failure reloads what was really saved
    function send(...args) {
        saving = saving.then(() => api(...args)).catch(async (err) => {
            say(err.message, true);
            await load();
        });
        return saving;
    }
    const saveShelf = (shelf) => send(`/bookcase/shelves/${shelf.id}`, 'PUT', { items: shelf.items });

    async function load() {
        data = await api('/bookcase/data', 'GET');
        picked = null;
        render();
    }

    // ---- sizes, colours and names ----

    const aspectOf = (book) => book.aspect || 1.5;
    const size = (book) => {
        const h = Math.round(Math.min(215, Math.max(160, 130 * aspectOf(book))));
        const w = Math.round(book.pages ? Math.min(70, Math.max(20, 14 + book.pages / 20)) : 32);
        return { w, h };
    };
    // Until a cover has been measured, the title picks a steady colour
    const colourOf = (book) => {
        if (book.custom) return book.custom; // your own choice
        if (book.colour) return book.colour;
        let hash = 0;
        for (const c of book.title) hash = (hash * 31 + c.charCodeAt(0)) % 360;
        const f = (n) => {
            const k = (n + hash / 30) % 12;
            const v = 0.36 - 0.18 * Math.max(-1, Math.min(k - 3, 9 - k, 1));
            return Math.round(v * 255).toString(16).padStart(2, '0');
        };
        return `#${f(0)}${f(8)}${f(4)}`;
    };
    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const inkFor = (hex) => {
        const [r, g, b] = rgb(hex);
        return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#1c1a17' : '#fbf7ee';
    };
    // Without the series or edition in brackets, the subtitle, or a repeat of the author
    const shortTitle = (book) => {
        let title = book.title.replace(/\s*\([^)]*\)/g, '').split(':')[0];
        const by = title.lastIndexOf(' by ');
        // compared without accents: the title may spell the name without them
        const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '');
        if (by > 0 && plain(title.slice(by)).includes(plain(book.author.split(' ').pop()))) title = title.slice(0, by);
        return title.trim() || book.title;
    };
    const surname = (book) => book.author.split(' ').pop();

    // ---- drawing ----

    function bookNode(book, stand) {
        const { w, h } = size(book);
        const node = el('div', { className: 'item book', title: `${book.title} — ${book.author}` });
        const showFace = stand === 'face' || (stand === 'upright' && data.theme.view === 'covers');
        const picture = (src) => el('img', { src, alt: '', draggable: false, referrerPolicy: 'no-referrer' });

        if (showFace && book.cover) {
            node.classList.add('face');
            node.style.setProperty('--w', Math.round(h / aspectOf(book)));
            node.append(picture(book.cover));
        } else {
            const colour = colourOf(book);
            node.classList.add('spine');
            node.style.setProperty('--w', w);
            node.style.setProperty('--font', Math.max(9, Math.min(13, w * 0.4)));
            if (w >= 34) node.classList.add('thick');
            node.classList.add(`binding-${(book.id * 7 + book.title.length) % 4}`);
            node.style.backgroundColor = colour;
            node.style.setProperty('--cloth', colour);
            node.style.color = inkFor(colour);
            if (stand === 'pile') node.classList.add('piled');
            if (stand === 'lean') node.classList.add('lean');
            if (book.spine) {
                const src = `/tracker/spines/${book.id}?v=${book.spine}`;
                node.classList.add('pictured');
                if (stand === 'pile') node.append(picture(src));
                else node.style.backgroundImage = `url("${src}")`;
            } else {
                // designed from the cover: a small panel of its art above the lettering
                if (book.cover) {
                    node.classList.add('art');
                    node.append(el('div', { className: 'plate' }, picture(book.cover)));
                }
                node.append(el('span', { className: 'title', textContent: shortTitle(book) }),
                    el('span', { className: 'by', textContent: surname(book) }));
            }
        }
        node.style.setProperty('--h', h);
        if (book.lentTo) {
            node.title += ` (lent to ${book.lentTo})`;
            node.classList.add('lent');
        }
        if (book.signed) node.title += ' (signed)';
        return node;
    }

    // the mantel clock tells the real time
    function setClock(node) {
        const now = new Date();
        const turn = (selector, degrees) => node.querySelector(selector).setAttribute('transform', `rotate(${degrees} 35 39)`);
        turn('.hour', (now.getHours() % 12) * 30 + now.getMinutes() / 2);
        turn('.minute', now.getMinutes() * 6);
    }
    setInterval(() => document.querySelectorAll('.is-clock').forEach(setClock), 30000);

    function decorNode(type) {
        const decor = DECOR[type];
        const node = el('div', { className: 'item decor', title: decor.name });
        node.style.setProperty('--w', decor.w);
        node.style.setProperty('--h', decor.h);
        node.innerHTML = `<svg viewBox="0 0 ${decor.w} ${decor.h}" aria-hidden="true">${decor.svg}</svg>`;
        node.classList.add(`is-${type}`);
        if (type === 'clock') setClock(node);
        return node;
    }

    function itemNode(shelf, item, index) {
        const node = item.decor ? decorNode(item.decor) : bookNode(data.books[item.book], item.o);
        node.dataset.shelf = shelf.id;
        node.dataset.index = index;
        node.dataset.key = item.decor || item.book;
        node.tabIndex = 0;
        node.setAttribute('role', 'button');
        node.setAttribute('aria-label', node.title);
        if (picked && picked.shelf === shelf.id && picked.index === index) node.classList.add('picked');
        return node;
    }

    // Neighbouring stacked books share one pile, until it would reach the shelf above
    function slots(shelf) {
        const result = [];
        let pile = null;
        let height = 0;
        shelf.items.forEach((item, index) => {
            const node = itemNode(shelf, item, index);
            if (item.book && item.o === 'pile') {
                const { w } = size(data.books[item.book]);
                if (!pile || height + w > ROW - 8) {
                    pile = el('div', { className: 'slot pile' });
                    height = 0;
                    result.push(pile);
                }
                pile.prepend(node);
                height += w;
            } else {
                pile = null;
                result.push(el('div', { className: 'slot' }, node));
            }
        });
        return result;
    }

    function chooser(label, options, onPick) {
        const select = el('select', { ariaLabel: label }, option('', label), ...options.map(([v, l]) => option(v, l)));
        select.onchange = () => {
            const value = select.value;
            select.value = '';
            if (value) onPick(value);
        };
        return select;
    }

    function fairyLights() {
        const strand = el('div', { className: 'lights' });
        const swags = 4;
        const wire = Array.from({ length: swags }, (_, i) => `Q${i * 100 + 50} 34 ${i * 100 + 100} 4`).join('');
        strand.innerHTML = `<svg viewBox="0 0 ${swags * 100} 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 4${wire}"/></svg>`;
        for (let i = 0; i < 28; i++) {
            const at = (i + 0.5) / 28;
            const t = (at * swags) % 1;
            const bulb = el('i');
            bulb.style.left = `${at * 100}%`;
            bulb.style.top = `${4 + 60 * t * (1 - t)}px`;
            bulb.style.animationDelay = `${-((i * 0.73) % 3)}s`;
            strand.append(bulb);
        }
        return strand;
    }

    // ---- motion: items slide from where they were to where they are now ----

    const still = window.matchMedia('(prefers-reduced-motion: reduce)');

    function places() {
        const found = new Map();
        const seen = new Map();
        cases.querySelectorAll('.item').forEach((node) => {
            const shelf = node.dataset.shelf;
            let key = `${shelf}:${node.dataset.key}`;
            const n = seen.get(key) || 0; // two of the same decoration on one shelf
            seen.set(key, n + 1);
            key += `:${n}`;
            const box = node.getBoundingClientRect();
            found.set(key, { node, x: box.left + window.scrollX, y: box.bottom + window.scrollY, w: box.width });
        });
        return found;
    }

    function glide(before) {
        if (still.matches) return;
        let entering = 0;
        for (const [key, now] of places()) {
            const was = before.get(key);
            if (!was) {
                // new on the shelf, or the first time the page is drawn: drop into place
                now.node.animate([{ translate: '0 -46px', opacity: 0 }, { translate: '0 0', opacity: 1 }],
                    { duration: 420, delay: Math.min(entering++ * 18, 900), easing: 'cubic-bezier(.3, 1.5, .5, 1)', fill: 'backwards' });
            } else if (Math.abs(was.x - now.x) > 1 || Math.abs(was.y - now.y) > 1) {
                now.node.animate([{ translate: `${was.x - now.x}px ${was.y - now.y}px` }, { translate: '0 0' }],
                    { duration: 480, easing: 'cubic-bezier(.25, 1.25, .4, 1)' });
            } else if (Math.abs(was.w - now.w) > 1) {
                now.node.animate([{ scale: '1 0.86' }, { scale: '1 1' }], { duration: 360, easing: 'cubic-bezier(.3, 1.7, .5, 1)' });
            }
        }
    }

    // Shrinks each spine's lettering until the whole title shows, so none is cut short.
    // The author's name is dropped first if a long title needs its room.
    function fitLettering() {
        cases.querySelectorAll('.spine:not(.pictured)').forEach((node) => {
            const title = node.querySelector('.title');
            const fits = () => title.scrollHeight <= title.clientHeight + 1 && title.scrollWidth <= title.clientWidth + 1
                && title.offsetWidth <= node.clientWidth && title.offsetHeight <= node.clientHeight;
            title.style.fontSize = '';
            const largest = parseFloat(getComputedStyle(title).fontSize);
            const shrink = (smallest) => {
                for (let size = largest; size >= smallest; size -= 0.5) {
                    title.style.fontSize = `${size}px`;
                    if (fits()) return true;
                }
                return false;
            };
            if (shrink(8.5)) return;
            node.querySelector('.by').hidden = true;
            shrink(6);
        });
    }

    function shelfNode(shelf) {
        const books = shelf.items.filter((i) => i.book).length;
        const kind = { goodreads: 'from Goodreads', smart: 'smart shelf', custom: 'your shelf' }[shelf.kind];

        const lights = el('button', { type: 'button', textContent: 'Fairy lights', ariaPressed: String(shelf.lights) });
        lights.onclick = () => { shelf.lights = !shelf.lights; saveOptions(shelf); };
        const hide = el('button', { type: 'button', textContent: 'Hide' });
        hide.onclick = () => { shelf.hidden = true; saveOptions(shelf); };
        const picture = el('button', { type: 'button', textContent: 'Save picture' });
        picture.onclick = () => window.ShelfPicture.save(picture.closest('section'), shelf.name)
            .catch(() => say('The picture couldn’t be made.', true));
        const wood = el('select', { ariaLabel: 'Wood for this shelf' }, option('', 'Room wood'), option('oak', 'Oak'),
            option('walnut', 'Walnut'), option('white', 'Painted white'), option('metal', 'Metal'));
        wood.value = shelf.wood;
        wood.onchange = () => { shelf.wood = wood.value; saveOptions(shelf); };

        const head = el('div', { className: 'shelf-head' },
            el('h2', {}, `${shelf.name} `, el('small', { textContent: `${books} · ${kind}` })),
            chooser('Sort by…', [['author', 'Author'], ['title', 'Title'], ['colour', 'Colour'], ['height', 'Height']],
                (by) => sortShelf(shelf, by)),
            chooser('Stand all…', [['upright', 'Upright'], ['lean', 'Leaning'], ['pile', 'Stacked'], ['face', 'Covers out']],
                (o) => { shelf.items.forEach((i) => { if (i.book) i.o = o; }); render(); saveShelf(shelf); }),
            chooser('Decorate…', Object.entries(DECOR).map(([k, d]) => [k, d.name]),
                (decor) => { shelf.items.push({ decor }); render(); saveShelf(shelf); }),
            wood, lights, hide, picture);

        const row = el('div', { className: 'books' }, ...slots(shelf));
        if (!shelf.items.length) {
            row.append(el('div', {
                className: 'empty-note',
                textContent: shelf.kind === 'custom' ? 'Drag books here.' : 'No books on this shelf.'
            }));
        }
        const box = el('div', { className: `case wood-${shelf.wood || data.theme.wood}` }, row);
        if (shelf.lights) box.append(fairyLights());

        const section = el('section', { className: 'shelf' }, head, box);
        section.dataset.shelf = shelf.id;
        return section;
    }

    function render() {
        const { theme } = data;
        document.documentElement.style.setProperty('--wall', theme.wall);
        document.getElementById('view').value = theme.view;
        document.getElementById('wood').value = theme.wood;
        document.getElementById('wall').value = theme.wall;
        // dark ink on a light wall, light ink on a dark one
        const light = inkFor(theme.wall) === '#1c1a17';
        document.documentElement.style.setProperty('--ink-wall', light ? 'rgba(45, 25, 60, 0.3)' : 'rgba(255, 244, 214, 0.24)');
        const chosen = Object.keys(THEMES).find((n) => Object.entries(THEMES[n]).every(([k, v]) => theme[k] === v));
        document.getElementById('theme').value = chosen || '';

        document.body.dataset.paper = theme.paper;
        document.getElementById('paper').value = theme.paper;
        const before = places();
        cases.replaceChildren(...data.shelves.filter((s) => !s.hidden).map(shelfNode));
        if (!data.shelves.length) {
            cases.append(el('p', { textContent: 'No shelves yet. Use “Sync & manage” to bring in your books.' }));
        }
        document.getElementById('hidden-shelves').replaceChildren(...data.shelves.filter((s) => s.hidden).map((shelf) => {
            const show = el('button', { type: 'button', textContent: `Show ${shelf.name}` });
            show.onclick = () => { shelf.hidden = false; saveOptions(shelf); };
            return show;
        }));
        fitLettering();
        renderToolbar();
        glide(before);
    }

    function saveOptions(shelf) {
        picked = null;
        render();
        send(`/bookcase/shelves/${shelf.id}/options`, 'PUT', { wood: shelf.wood, lights: shelf.lights, hidden: shelf.hidden });
    }

    // ---- sorting ----

    function hue(book) {
        const [r, g, b] = rgb(colourOf(book)).map((v) => v / 255);
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        if (max - min < 0.12) return 400 + max; // greys go after the colours, dark to light
        const h = max === r ? (g - b) / (max - min) : max === g ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min);
        return (h * 60 + 360) % 360;
    }

    // Books are re-ordered among themselves; decorations stay where they stand
    function sortShelf(shelf, by) {
        const plain = (t) => t.replace(/^(the|a|an) /i, '');
        const compare = {
            author: (a, b) => surname(a).localeCompare(surname(b)) || a.author.localeCompare(b.author) || a.title.localeCompare(b.title),
            title: (a, b) => plain(a.title).localeCompare(plain(b.title)),
            colour: (a, b) => hue(a) - hue(b),
            height: (a, b) => size(b).h - size(a).h || size(b).w - size(a).w
        }[by];
        const sorted = shelf.items.filter((i) => i.book).sort((a, b) => compare(data.books[a.book], data.books[b.book]));
        shelf.items = shelf.items.map((i) => (i.decor ? i : sorted.shift()));
        picked = null;
        render();
        saveShelf(shelf);
    }

    // ---- moving things ----

    // Moves an item to a position, possibly on another shelf. `stand` changes how it stands.
    function move(from, index, to, at, stand) {
        const item = from.items[index];
        if (from !== to) {
            if (item.book && to.kind !== 'custom') {
                say(to.kind === 'smart' ? 'Smart shelves fill themselves.' : 'Change Goodreads shelves on Goodreads, then Sync.', true);
                return false;
            }
            if (item.book && to.items.some((i) => i.book === item.book)) {
                say(`That book is already on ${to.name}.`, true);
                return false;
            }
        } else if (index < at) {
            at--;
        }

        // Taking a book off a Goodreads or smart shelf only adds it elsewhere
        const keep = from !== to && item.book && from.kind !== 'custom';
        if (!keep) from.items.splice(index, 1);
        const moved = { ...item };
        if (stand) moved.o = stand;
        to.items.splice(at, 0, moved);
        picked = { shelf: to.id, index: at };
        render();

        if (from !== to) {
            if (item.book) {
                send('/bookcase/move', 'POST', { book: item.book, from: from.id, to: to.id });
                if (keep) say(`Added to ${to.name}. It stays on ${from.name} too.`);
            }
            saveShelf(from);
        }
        saveShelf(to);
        return true;
    }

    // ---- the toolbar for the selected item ----

    function current() {
        const shelf = picked && shelfById(picked.shelf);
        const item = shelf && shelf.items[picked.index];
        return item ? { shelf, item, index: picked.index } : null;
    }

    function renderToolbar() {
        const found = current();
        toolbar.hidden = !found;
        if (!found) return;
        const { shelf, item } = found;
        const book = item.book && data.books[item.book];

        document.getElementById('picked').textContent = book ? book.title : DECOR[item.decor].name;
        toolbar.querySelectorAll('.for-book').forEach((g) => { g.hidden = !book; });
        toolbar.querySelectorAll('[data-stand]').forEach((b) => { b.ariaPressed = String(item.o === b.dataset.stand); });

        const top = data.shelves.find((s) => s.name === 'Top 12' && s.kind === 'custom');
        const favourite = !!(book && top && top.items.some((i) => i.book === item.book));
        const topButton = document.getElementById('top12');
        topButton.ariaPressed = String(favourite);
        topButton.textContent = favourite ? '★ In Top 12' : '☆ Top 12';
        const targets = data.shelves.filter((s) => s.kind === 'custom' && s !== shelf);
        const select = document.getElementById('move-to');
        select.replaceChildren(option('', targets.length ? 'Put on shelf…' : 'Add a shelf first'), ...targets.map((s) => option(s.id, s.name)));
        document.getElementById('spine-remove').hidden = !(book && book.spine);

        const remove = document.getElementById('remove');
        remove.hidden = !!book && shelf.kind !== 'custom';
        remove.textContent = book ? 'Take off shelf' : 'Remove';
    }

    function pick(node) {
        const next = node && { shelf: Number(node.dataset.shelf), index: Number(node.dataset.index) };
        const again = next && picked && next.shelf === picked.shelf && next.index === picked.index;
        // a second tap deselects, unless the first selected it without lifting it
        const lifted = window.Pickup.isOpen();
        picked = again && (lifted || node.classList.contains('decor')) ? null : next;
        window.Pickup.close(true);
        cases.querySelectorAll('.picked').forEach((n) => n.classList.remove('picked'));
        if (picked) node.classList.add('picked');
        renderToolbar();
        if (picked) lift(node);
    }

    function lift(node) {
        const found = current();
        if (!found || !found.item.book) return;
        const book = data.books[found.item.book];
        const colour = colourOf(book);
        const { w, h } = size(book);
        window.Pickup.show(book, {
            colour, ink: inkFor(colour), aspect: aspectOf(book), thickness: w, height: h,
            shelf: [found.shelf.name, book.signed && 'signed', book.lentTo && `lent to ${book.lentTo}`].filter(Boolean).join(' · '),
            faceOut: node.classList.contains('face')
        }, node, () => pick(null));
    }

    function step(direction) {
        const found = current();
        if (!found) return;
        const { shelf, index } = found;
        const to = index + direction;
        if (to < 0 || to >= shelf.items.length) return;
        move(shelf, index, shelf, direction > 0 ? to + 1 : to);
        const node = cases.querySelector(`.item[data-shelf="${shelf.id}"][data-index="${to}"]`);
        if (node) node.focus();
    }

    for (const type of ['click', 'change']) {
        toolbar.addEventListener(type, (event) => {
            if (event.target.closest('[data-stand], #earlier, #later, #remove, #move-to, #spine-remove, #spine-file, #details, #top12')) window.Pickup.close(true);
        }, true);
    }

    toolbar.querySelectorAll('[data-stand]').forEach((button) => {
        button.onclick = () => {
            const found = current();
            if (!found) return;
            found.item.o = button.dataset.stand;
            render();
            saveShelf(found.shelf);
        };
    });
    document.getElementById('earlier').onclick = () => step(-1);
    document.getElementById('later').onclick = () => step(1);
    document.getElementById('close').onclick = () => pick(null);
    document.getElementById('move-to').onchange = (event) => {
        const found = current();
        const to = shelfById(Number(event.target.value));
        if (found && to) move(found.shelf, found.index, to, to.items.length);
    };
    document.getElementById('remove').onclick = () => {
        const found = current();
        if (!found) return;
        const { shelf, item, index } = found;
        shelf.items.splice(index, 1);
        picked = null;
        render();
        if (item.book) send('/bookcase/move', 'POST', { book: item.book, from: shelf.id, to: 0 });
        saveShelf(shelf);
    };

    // ---- favourites and your own notes ----

    document.getElementById('top12').onclick = () => {
        const found = current();
        if (!found || !found.item.book) return;
        saving = saving.then(() => api(`/books/${found.item.book}/top`, 'POST'))
            .then(async ({ added }) => {
                await load();
                say(added ? 'Added to your Top 12.' : 'Taken off your Top 12.');
            })
            .catch((err) => say(err.message, true));
    };

    const dialog = document.getElementById('book-details');
    const form = dialog.querySelector('form');
    let editing = null;
    let coverColour = false; // true until you choose a spine colour of your own

    document.getElementById('details').onclick = async () => {
        const found = current();
        if (!found || !found.item.book) return;
        const book = data.books[found.item.book];
        try {
            const saved = await api(`/books/${book.id}/details`, 'GET');
            editing = book;
            document.getElementById('details-title').textContent = book.title;
            for (const name of ['note', 'quotes', 'lentTo', 'due']) form.elements[name].value = saved[name] || '';
            form.elements.reads.value = saved.reads || '';
            form.elements.signed.checked = saved.signed;
            coverColour = !saved.colour;
            form.elements.colour.value = saved.colour || (book.colour || colourOf(book)).toLowerCase();
            dialog.showModal();
        } catch (err) {
            say(err.message, true);
        }
    };
    form.elements.colour.oninput = () => { coverColour = false; };
    document.getElementById('cover-colour').onclick = () => {
        coverColour = true;
        form.elements.colour.value = (editing.colour || colourOf({ ...editing, custom: null })).toLowerCase();
    };
    document.getElementById('details-cancel').onclick = () => dialog.close();
    form.onsubmit = async (event) => {
        event.preventDefault();
        const book = editing;
        const values = Object.fromEntries(['note', 'quotes', 'lentTo', 'due', 'reads'].map((n) => [n, form.elements[n].value]));
        values.signed = form.elements.signed.checked;
        values.colour = coverColour ? null : form.elements.colour.value;
        try {
            await api(`/books/${book.id}/details`, 'PUT', values);
            Object.assign(book, { custom: values.colour, lentTo: values.lentTo.trim(), signed: values.signed });
            dialog.close();
            render();
            say('Saved.');
        } catch (err) {
            say(err.message, true);
        }
    };

    // ---- spine pictures ----

    const fileInput = document.getElementById('spine-file');
    document.getElementById('spine-upload').onclick = () => fileInput.click();
    fileInput.onchange = async () => {
        const found = current();
        const file = fileInput.files[0];
        fileInput.value = '';
        if (!found || !file) return;
        try {
            await api(`/books/${found.item.book}/spine`, 'PUT', file, file.type || 'image/jpeg');
            data.books[found.item.book].spine = Date.now();
            render();
            say('Spine picture saved.');
        } catch (err) {
            say(err.message, true);
        }
    };
    document.getElementById('spine-remove').onclick = () => {
        const found = current();
        if (!found) return;
        data.books[found.item.book].spine = false;
        render();
        send(`/books/${found.item.book}/spine`, 'DELETE');
    };

    // ---- drag and drop, for mouse and touch ----

    function startDrag() {
        const { node, x, y } = drag;
        const box = node.getBoundingClientRect();
        const ghost = node.cloneNode(true);
        ghost.classList.remove('lean', 'picked');
        ghost.classList.add('ghost');
        document.body.append(ghost);
        drag.ghost = ghost;
        drag.dx = Math.min(x - box.left, ghost.offsetWidth);
        drag.dy = Math.min(y - box.top, ghost.offsetHeight);
        node.classList.add('dragging');
        pick(null);
        follow(x, y);
    }

    function clearMarks() {
        document.querySelectorAll('.drop-before, .drop-after, .drop-shelf').forEach((n) =>
            n.classList.remove('drop-before', 'drop-after', 'drop-shelf'));
    }

    // Where the item would land: which shelf, which position, and whether on a pile
    function target(x, y) {
        const under = document.elementFromPoint(x, y);
        const section = under && under.closest('.shelf');
        if (!section) return null;
        const shelf = shelfById(Number(section.dataset.shelf));
        for (const slot of section.querySelectorAll('.slot')) {
            const box = slot.getBoundingClientRect();
            const items = [...slot.querySelectorAll('.item')];
            const indexes = items.map((n) => Number(n.dataset.index));
            if (y > box.bottom + 18) continue; // a row further down
            if (slot.classList.contains('pile') && x >= box.left && x <= box.right && y >= box.top) {
                return { section, shelf, at: Math.max(...indexes) + 1, mark: items[0], side: 'drop-after', stand: 'pile' };
            }
            if (x < box.left + box.width / 2 || y < box.top) {
                return { section, shelf, at: Math.min(...indexes), mark: slot, side: 'drop-before' };
            }
        }
        return { section, shelf, at: shelf.items.length };
    }

    function follow(x, y) {
        const swing = drag.lastX === undefined ? 0 : Math.max(-16, Math.min(16, (x - drag.lastX) * 1.1));
        drag.lastX = x;
        drag.ghost.style.rotate = `${swing}deg`;
        drag.ghost.style.left = `${x - drag.dx}px`;
        drag.ghost.style.top = `${y - drag.dy}px`;
        clearMarks();
        drag.to = target(x, y);
        if (!drag.to) return;
        if (drag.to.mark) drag.to.mark.classList.add(drag.to.side);
        else drag.to.section.querySelector('.case').classList.add('drop-shelf');
        if (y < 70) window.scrollBy(0, -14);
        else if (y > window.innerHeight - 70) window.scrollBy(0, 14);
    }

    function endDrag(drop) {
        if (!drag) return;
        clearTimeout(drag.timer);
        const { ghost, node, to, shelf, index } = drag;
        drag = null;
        if (!ghost) return;
        ghost.remove();
        node.classList.remove('dragging');
        clearMarks();
        if (!drop || !to) return;
        const item = shelf.items[index];
        // Dropping onto a pile stacks the book; dragging it out stands it up again
        const stand = item.book ? (to.stand || (item.o === 'pile' ? 'upright' : undefined)) : undefined;
        move(shelf, index, to.shelf, to.at, stand);
    }

    cases.addEventListener('pointerdown', (event) => {
        const node = event.target.closest('.item');
        if (!node || event.button !== 0) return;
        const index = Number(node.dataset.index);
        drag = { node, index, shelf: shelfById(Number(node.dataset.shelf)), x: event.clientX, y: event.clientY, touch: event.pointerType === 'touch' };
        if (drag.touch) drag.timer = setTimeout(startDrag, HOLD_MS);
    });
    window.addEventListener('pointermove', (event) => {
        if (!drag) return;
        if (drag.ghost) return follow(event.clientX, event.clientY);
        if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 7) return;
        if (drag.touch) {
            endDrag(false); // the finger is scrolling, not lifting a book
        } else {
            startDrag();
            follow(event.clientX, event.clientY);
        }
    });
    window.addEventListener('pointerup', () => {
        if (!drag) return;
        if (drag.ghost) return endDrag(true);
        const { node } = drag;
        endDrag(false);
        pick(node);
    });
    window.addEventListener('pointercancel', () => endDrag(false));
    // Stops the page scrolling under a book that is being dragged by finger
    document.addEventListener('touchmove', (event) => { if (drag && drag.ghost) event.preventDefault(); }, { passive: false });
    cases.addEventListener('contextmenu', (event) => { if (event.target.closest('.item')) event.preventDefault(); });
    cases.addEventListener('keydown', (event) => {
        const node = event.target.closest('.item');
        if (!node) return;
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            pick(node);
        } else if (picked && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
            event.preventDefault();
            step(event.key === 'ArrowLeft' ? -1 : 1);
        } else if (event.key === 'Escape') {
            pick(null);
        }
    });

    // ---- the room ----

    const themes = document.getElementById('theme');
    themes.replaceChildren(option('', 'Your own'), ...Object.keys(THEMES).map((name) => option(name, name)));
    themes.onchange = () => {
        if (!THEMES[themes.value]) return;
        Object.assign(data.theme, THEMES[themes.value]);
        render();
        send('/bookcase/theme', 'PUT', data.theme);
    };

    for (const key of ['view', 'wood', 'wall', 'paper']) {
        document.getElementById(key).onchange = (event) => {
            data.theme[key] = event.target.value;
            render();
            send('/bookcase/theme', 'PUT', data.theme);
        };
    }
    document.getElementById('new-shelf').onsubmit = async (event) => {
        event.preventDefault();
        const input = document.getElementById('new-name');
        try {
            await api('/bookcase/shelves', 'POST', { name: input.value });
            input.value = '';
            await load();
            say('Shelf added at the bottom. Drag books onto it.');
        } catch (err) {
            say(err.message, true);
        }
    };

    // ---- measuring covers, once per book, for spine colour and height ----

    // The colour covering most of the picture. A mostly white cover gives its
    // strongest colour instead: the most vivid one that covers a fair area.
    function spineColour(pixels) {
        // near shades are grouped together
        const groups = new Map();
        for (let i = 0; i < pixels.length; i += 4) {
            const p = [pixels[i], pixels[i + 1], pixels[i + 2]];
            const key = p.map((v) => v >> 6).join();
            const group = groups.get(key) || { n: 0, sum: [0, 0, 0] };
            group.n++;
            p.forEach((v, k) => { group.sum[k] += v; });
            groups.set(key, group);
        }
        const shades = [...groups.values()]
            .map((g) => ({ n: g.n, rgb: g.sum.map((v) => Math.round(v / g.n)) }))
            .sort((a, b) => b.n - a.n);
        const chroma = (s) => Math.max(...s.rgb) - Math.min(...s.rgb);
        const white = (s) => Math.min(...s.rgb) >= 190 && chroma(s) < 60; // white, off-white or cream

        let best = shades[0];
        if (white(best)) {
            const enough = pixels.length / 4 * 0.02; // ignores specks
            // vividness counts far more than area; near-black counts as fairly vivid
            const strength = (s) => Math.sqrt(s.n) * Math.max(chroma(s), Math.max(...s.rgb) < 90 ? 70 : 0) ** 2;
            const other = shades.filter((s) => s.n >= enough && Math.min(...s.rgb) < 150).sort((a, b) => strength(b) - strength(a))[0];
            if (other) best = other;
        }
        return '#' + best.rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
    }

    function measure(book) {
        return new Promise((resolve) => {
            const image = new Image();
            image.crossOrigin = 'anonymous';
            image.referrerPolicy = 'no-referrer';
            image.onerror = () => resolve(null);
            image.onload = () => {
                try {
                    const canvas = el('canvas', { width: 32, height: 48 });
                    const ctx = canvas.getContext('2d', { willReadFrequently: true });
                    ctx.imageSmoothingQuality = 'high'; // averages the area, so thin details don't skew it
                    ctx.drawImage(image, 0, 0, 32, 48);
                    const colour = spineColour(ctx.getImageData(0, 0, 32, 48).data);
                    const aspect = Math.round((image.naturalHeight / image.naturalWidth) * 100) / 100;
                    resolve({ id: book.id, colour, aspect });
                } catch {
                    resolve(null);
                }
            };
            image.src = book.cover;
        });
    }

    async function measureCovers() {
        const waiting = Object.values(data.books).filter((b) => b.cover && !b.colour);
        for (let i = 0; i < waiting.length; i += 12) {
            const looks = (await Promise.all(waiting.slice(i, i + 12).map(measure))).filter(Boolean);
            if (!looks.length) continue;
            for (const look of looks) Object.assign(data.books[look.id], look);
            if (!drag) render();
            await send('/bookcase/looks', 'POST', { books: looks });
        }
    }

    // A sync changed something: redraw once nothing is being dragged, held or saved
    function refresh() {
        if (drag || window.Pickup.isOpen()) return setTimeout(refresh, 1000);
        saving.then(load).then(measureCovers).catch((err) => say(err.message, true));
    }
    document.addEventListener('tracker:synced', (event) => {
        event.preventDefault();
        refresh();
    });

    // Spines change size with the window, so their lettering is fitted again
    let resized;
    window.addEventListener('resize', () => {
        clearTimeout(resized);
        resized = setTimeout(fitLettering, 150);
    });

    load().then(measureCovers).catch((err) => say(err.message, true));
})();
