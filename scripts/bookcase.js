// Draws the bookcase from /tracker/bookcase/data and saves every change back.
// Book details are only ever written with textContent, never as HTML.
(() => {
    const ROW = 232;      // must match --row in style11.css
    const HOLD_MS = 350;  // how long a finger rests before a book lifts
    const DECOR = window.Decor;

    // One click sets the wood, wall, wallpaper and whether spines or covers show
    const THEMES = {
        'Dark academia': { wood: 'walnut', wall: '#2e2420', paper: 'damask' },
        'Midnight sky': { wood: 'metal', wall: '#1b2147', paper: 'moons' },
        'Starry attic': { wood: 'oak', wall: '#3b2f63', paper: 'stars' },
        'Cottage garden': { wood: 'white', wall: '#cfe0c6', paper: 'flowers' },
        'Rose parlour': { wood: 'white', wall: '#e8c3c6', paper: 'hearts' },
        'Reading conservatory': { wood: 'oak', wall: '#2f4b3c', paper: 'leaves' },
        'Old bookshop': { wood: 'walnut', wall: '#7c4a32', paper: 'brick' },
        'Lilac study': { wood: 'white', wall: '#cebff8', paper: 'trellis' },
        'Ink drawing': { wood: 'ink', wall: '#fdfcf8', paper: 'plain' }
    };

    // the wood, wall and wallpaper in use, and whether a ready-made theme matches them
    const look = () => ({ wood: data.theme.wood, wall: data.theme.wall, paper: data.theme.paper });
    const themeName = () => Object.keys(THEMES).find((n) => Object.entries(THEMES[n]).every(([k, v]) => data.theme[k] === v));

    const cases = document.getElementById('cases');
    const toolbar = document.getElementById('toolbar');
    const status = document.getElementById('status');
    let data;
    let picked = null;   // { shelf, index }
    let drag = null;
    let saving = Promise.resolve();
    let statusTimer;
    const openShelves = new Set();  // on a phone, the shelves whose options are showing
    const undone = new Map();       // shelf id -> arrangements to go back to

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
    const narrow = window.matchMedia('(max-width: 600px)'); // a phone: thicker books, so titles can be read
    const size = (book) => {
        const h = Math.round(Math.min(215, Math.max(160, 130 * aspectOf(book))));
        const extra = narrow.matches ? 6 : 0;
        const w = Math.round(book.pages ? Math.min(70 + extra, Math.max(20 + extra * 1.5, 14 + extra + book.pages / 20)) : 32 + extra);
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
            node.style.setProperty('--font', narrow.matches ? Math.max(12, Math.min(16, w * 0.45)) : Math.max(9, Math.min(13, w * 0.4)));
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
        if (book.status === 'read') node.classList.add('done'); // coloured in, in the ink drawing
        if (book.signed) node.title += ' (signed)';
        if (book.status === 'read' && book.rating) { // your stars, at the foot of the book
            node.title += ` — you gave it ${book.rating} of 5`;
            node.append(el('span', { className: 'stars', textContent: `★${book.rating}` }));
        }
        if (book.page) { // a bookmark ribbon, while you are part way through
            const of = book.pages ? ` of ${book.pages} (${Math.min(100, Math.round(book.page / book.pages * 100))}%)` : '';
            node.title += ` — you are on page ${book.page}${of}`;
            node.append(el('span', { className: 'ribbon' }));
        }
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

    // ---- day and night: after dark a veil falls over each case, thinner around every light ----

    const isNight = () => data.theme.light === 'night'
        || (data.theme.light === 'auto' && (new Date().getHours() >= 18 || new Date().getHours() < 7));
    function daylight() {
        const hour = new Date().getHours();
        document.body.classList.toggle('night', isNight());
        document.body.classList.toggle('dusk', data.theme.light === 'auto' && (hour === 17 || hour === 7));
    }
    setInterval(() => data && daylight(), 60000);

    // how far each light reaches, and where in the drawing it shines from (both as parts of its height)
    const GLOWS = {
        lamp: { at: 0.3, reach: 1.25, warm: '255, 190, 100' },
        candle: { at: 0.2, reach: 1.7, warm: '255, 170, 80' },
        lantern: { at: 0.55, reach: 1.3, warm: '255, 175, 85' },
        orb: { at: 0.45, reach: 1.2, warm: '170, 140, 255' },
        tree: { at: 0.5, reach: 0.95, warm: '255, 190, 130' },
        window: { at: 0.4, reach: 0.9, warm: '150, 180, 255' }
    };

    function shine(box) {
        const lights = [...box.querySelectorAll('.item.decor, .item.found')].flatMap((node) => {
            const found = node.classList.contains('found');
            const type = Object.keys(GLOWS).find((t) => node.classList.contains(`is-${t}`));
            if (!found && (!type || node.classList.contains('off'))) return [];
            const glow = found ? { at: 0.5, reach: 0.7, warm: '255, 214, 102' } : GLOWS[type];
            let x = node.offsetWidth / 2;
            let y = node.offsetHeight * glow.at;
            for (let n = node; n && n !== box; n = n.offsetParent) {
                x += n.offsetLeft;
                y += n.offsetTop;
            }
            return [{ x, y, r: node.offsetHeight * glow.reach, warm: glow.warm }];
        });
        const [veil, warm] = ['.veil', '.warm'].map((name) => box.querySelector(name));
        const holes = lights.map((l) => `radial-gradient(circle ${l.r}px at ${l.x}px ${l.y}px, transparent 0, rgba(0, 0, 0, 0.3) 45%, #000 100%)`);
        // fairy lights hang along the top of every row
        const strand = box.querySelector('.lights');
        const row = strand ? parseFloat(getComputedStyle(strand).backgroundSize.split(' ')[1]) : 0;
        if (row) holes.push(`repeating-linear-gradient(to bottom, rgba(0, 0, 0, 0.2) 0, rgba(0, 0, 0, 0.55) ${row * 0.3}px, #000 ${row * 0.75}px, rgba(0, 0, 0, 0.2) ${row}px)`);
        veil.style.maskImage = holes.join(', ');
        warm.style.backgroundImage = lights.map((l) => `radial-gradient(circle ${l.r * 0.8}px at ${l.x}px ${l.y}px, rgba(${l.warm}, 0.5), transparent)`).join(', ');
        box.shine = { lights, row }; // for the saved picture
    }
    // runs when a case is first laid out, and whenever it changes size
    const watcher = new ResizeObserver((entries) => entries.forEach((e) => e.target.isConnected && shine(e.target)));

    // what tapping a decoration does, besides selecting it
    let strollMs = 0; // how long items take to slide while the cat walks
    const LIGHTS = ['lamp', 'candle', 'lantern', 'tree'];
    const WEATHER = ['snow', 'rain'];
    const HINTS = {
        trophy: 'tap to see your reading goal', window: 'tap to change the weather', tree: 'tap to switch the tree lights', frame: 'tap for a quote from your books',
        lamp: 'tap to switch the light', candle: 'tap to light or snuff it', lantern: 'tap to light or snuff it',
        cat: 'tap to wake it', orb: 'tap to pick your next read', hourglass: 'tap to time your reading'
    };

    function decorNode(type, ink) {
        const decor = (ink ? window.DecorInk : DECOR)[type];
        const node = el('div', { className: 'item decor', title: HINTS[type] ? `${decor.name}: ${HINTS[type]}` : decor.name });
        node.style.setProperty('--w', decor.w);
        node.style.setProperty('--h', decor.h);
        node.innerHTML = decor.svg;
        node.classList.add(`is-${type}`);
        if (type === 'clock') setClock(node);
        if (type === 'trophy') paintTrophy(node);
        return node;
    }

    // ---- the reading trophy: the cup fills as the year's reading goal is met ----
    function goalLine() {
        const { year, target, read, done, pace, by, projected } = data.goal;
        if (!target) return `No reading goal for ${year} yet. Set one on My Reading and the trophy fills as you read.`;
        const books = `${read} of ${target} book${target === 1 ? '' : 's'} in ${year}`;
        if (done) return `Goal reached: ${books}!`;
        const how = { ahead: `${by} ahead of pace`, behind: `${by} behind pace`, on: 'right on pace' }[pace];
        return `${books}, ${how}${projected ? `. At this rate: about ${projected} by the end of the year` : ''}.`;
    }

    // the level is set as plain attributes, so the saved picture shows it too
    function paintTrophy(node) {
        const { target, read, done, fraction } = data.goal;
        const fill = node.querySelector('.goal-fill');
        const level = read ? Math.max(0.07, fraction) : 0;
        fill.setAttribute('y', String(54 - 40 * level));
        fill.setAttribute('height', String(40 * level));
        if (done) node.querySelector('.trophy-star').removeAttribute('display');
        node.classList.toggle('done', done);
        node.title = target ? `Reading trophy: ${goalLine()}` : 'Reading trophy: tap to see your reading goal';
    }

    function itemNode(shelf, item, index) {
        const node = item.decor ? decorNode(item.decor, (shelf.wood || data.theme.wood) === 'ink') : bookNode(data.books[item.book], item.o);
        if (item.decor && item.o === 'off') node.classList.add('off');
        if (item.decor && WEATHER.includes(item.o)) node.classList.add(`weather-${item.o}`);
        node.dataset.shelf = shelf.id;
        node.dataset.index = index;
        node.dataset.key = item.decor || item.book;
        node.tabIndex = 0;
        node.setAttribute('role', 'button');
        node.setAttribute('aria-label', node.title);
        if (picked && picked.shelf === shelf.id && picked.index === index) node.classList.add('picked');
        return node;
    }

    // The year a book was finished, or '' when not known
    const yearOf = (item) => (item.book && data.books[item.book].finished ? data.books[item.book].finished.slice(0, 4) : '');
    // Year markers belong on the read shelf only while it stands in date order, either way round
    function yearMarks(shelf) {
        if (shelf.kind !== 'goodreads' || shelf.name !== 'read') return false;
        const years = shelf.items.map(yearOf).filter(Boolean);
        return years.every((y, i) => !i || y <= years[i - 1]) || years.every((y, i) => !i || y >= years[i - 1]);
    }

    // Neighbouring stacked books share one pile, until it would reach the shelf above
    function slots(shelf) {
        const result = [];
        let pile = null;
        let height = 0;
        const marked = yearMarks(shelf);
        let year = '';
        shelf.items.forEach((item, index) => {
            if (marked && yearOf(item) && yearOf(item) !== year) {
                year = yearOf(item);
                pile = null;
                result.push(el('div', { className: 'year-mark' }, el('span', { textContent: year })));
            }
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
                    { duration: strollMs || 480, easing: strollMs ? 'ease-in-out' : 'cubic-bezier(.25, 1.25, .4, 1)' });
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

        const tools = el('div', { className: 'shelf-tools' });
        const more = el('button', { type: 'button', className: 'more', textContent: 'Options', ariaExpanded: String(openShelves.has(shelf.id)) });
        more.onclick = () => {
            const open = !openShelves.delete(shelf.id);
            if (open) openShelves.add(shelf.id);
            more.ariaExpanded = String(open);
            more.closest('section').classList.toggle('open', open);
        };
        // offered only while the shelf is still as the sort or "Stand all" left it
        const steps = undone.get(shelf.id) || [];
        const undo = el('button', { type: 'button', className: 'undo', textContent: 'Undo',
            hidden: !steps.length || steps[steps.length - 1].after !== JSON.stringify(shelf.items) });
        undo.onclick = () => {
            shelf.items = JSON.parse(steps.pop().before);
            picked = null;
            render();
            saveShelf(shelf);
        };

        const head = el('div', { className: 'shelf-head' },
            el('h2', {}, `${shelf.label || shelf.name} `, el('small', { textContent: `${books} · ${kind}` })),
            undo, more, tools);
        tools.append(
            chooser('Sort by…', [['original', 'Original order'], ['read', 'Date read (with years)'], ['author', 'Author'], ['title', 'Title'], ['colour', 'Colour'], ['height', 'Height']],
                (by) => sortShelf(shelf, by)),
            chooser('Stand all…', [['upright', 'Upright'], ['lean', 'Leaning'], ['pile', 'Stacked'], ['face', 'Covers out']],
                (o) => rearrange(shelf, () => shelf.items.forEach((i) => { if (i.book) i.o = o; }))),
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
        box.append(el('div', { className: 'veil' }), el('div', { className: 'warm' })); // night, see shine()
        if (shelf.lights) box.append(el('div', { className: 'lights' })); // drawn by style11.css
        watcher.observe(box);

        const section = el('section', { className: openShelves.has(shelf.id) ? 'shelf open' : 'shelf' }, head, box);
        section.dataset.shelf = shelf.id;
        return section;
    }

    function render() {
        const { theme } = data;
        document.documentElement.style.setProperty('--wall', theme.wall);
        document.getElementById('view').value = theme.view;
        document.getElementById('light').value = theme.light;
        daylight();
        watcher.disconnect();
        document.getElementById('wood').value = theme.wood;
        document.getElementById('wall').value = theme.wall;
        // dark ink on a light wall, light ink on a dark one
        const light = inkFor(theme.wall) === '#1c1a17';
        document.documentElement.style.setProperty('--ink-wall', light ? 'rgba(45, 25, 60, 0.3)' : 'rgba(255, 244, 214, 0.24)');
        document.getElementById('theme').value = themeName() || '';

        document.body.classList.toggle('ink-room', theme.wood === 'ink');
        document.body.classList.toggle('colour-in', localStorage.getItem('colourIn') !== 'no');
        document.body.dataset.paper = theme.paper;
        document.getElementById('paper').value = theme.paper;
        const before = places();
        cases.replaceChildren(...data.shelves.filter((s) => !s.hidden).map(shelfNode));
        window.ReadingTimer.paint();
        listShelves();
        if (!data.shelves.length) {
            cases.append(el('p', { textContent: 'No shelves yet. Open “Book Tracker” to bring in your books.' }));
        }
        document.getElementById('hidden-shelves').replaceChildren(...data.shelves.filter((s) => s.hidden).map((shelf) => {
            const show = el('button', { type: 'button', textContent: `Show ${shelf.label || shelf.name}` });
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

    // Changes a whole shelf at once, remembering how it was so that it can be undone
    function rearrange(shelf, change) {
        const before = JSON.stringify(shelf.items);
        change();
        const after = JSON.stringify(shelf.items);
        if (after === before) return;
        if (!undone.has(shelf.id)) undone.set(shelf.id, []);
        undone.get(shelf.id).push({ before, after });
        picked = null;
        render();
        saveShelf(shelf);
    }

    // Books are re-ordered among themselves; decorations stay where they stand
    function sortShelf(shelf, by) {
        const plain = (t) => t.replace(/^(the|a|an) /i, '');
        const added = new Map(shelf.original.map((id, i) => [id, i]));
        const place = (book) => (added.has(book.id) ? added.get(book.id) : added.size);
        const compare = {
            original: (a, b) => place(a) - place(b),
            read: (a, b) => (b.finished || '').localeCompare(a.finished || '') || place(a) - place(b), // newest first
            author: (a, b) => surname(a).localeCompare(surname(b)) || a.author.localeCompare(b.author) || a.title.localeCompare(b.title),
            title: (a, b) => plain(a.title).localeCompare(plain(b.title)),
            colour: (a, b) => hue(a) - hue(b),
            height: (a, b) => size(b).h - size(a).h || size(b).w - size(a).w
        }[by];
        const sorted = shelf.items.filter((i) => i.book).sort((a, b) => compare(data.books[a.book], data.books[b.book]));
        rearrange(shelf, () => { shelf.items = shelf.items.map((i) => (i.decor ? i : sorted.shift())); });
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
        if (stand && moved.book) moved.o = stand; // a decoration keeps its light as it was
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

    // A tap on a decoration: its own action, as well as selecting it
    function tap(node) {
        pick(node);
        const shelf = shelfById(Number(node.dataset.shelf));
        const item = shelf.items[Number(node.dataset.index)];
        if (!item || !item.decor) return;
        if (LIGHTS.includes(item.decor)) {
            if (node.classList.toggle('off')) item.o = 'off';
            else delete item.o;
            shine(node.closest('.case'));
            saveShelf(shelf);
        } else if (item.decor === 'cat') {
            if (node.classList.contains('strolling')) return;
            if (catStays() || still.matches) wake(node); else wakeThenWalk(node);
        } else if (item.decor === 'orb') {
            askTheBall();
        } else if (item.decor === 'hourglass') {
            window.ReadingTimer.open(data);
        } else if (item.decor === 'window') {
            // clear, then snow, then rain, then clear again
            const next = { undefined: 'snow', snow: 'rain', rain: undefined }[item.o];
            node.classList.remove('weather-snow', 'weather-rain');
            if (next) {
                item.o = next;
                node.classList.add(`weather-${next}`);
            } else {
                delete item.o;
            }
            shine(node.closest('.case'));
            saveShelf(shelf);
        } else if (item.decor === 'frame') {
            quoteFromFrame();
        } else if (item.decor === 'trophy') {
            say(goalLine());
        }
    }

    // The cat wakes, stretches, sits up and goes back to sleep; another tap starts again
    const naps = new WeakMap();
    function wake(node) {
        clearTimeout(naps.get(node));
        node.classList.remove('awake', 'settling', 'goes-right');
        void node.offsetWidth; // so the animation starts from the top
        node.classList.add('awake');
        naps.set(node, setTimeout(() => node.classList.remove('awake'), 6400));
    }

    // Now and then the cat wakes, walks to another spot on her shelf and curls up there
    const catStays = () => localStorage.getItem('catWanders') === 'no';
    const onScreen = (node) => {
        const r = node.getBoundingClientRect();
        return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
    };
    // Works out where a cat could go, or says why not (when asked to by a button press). Nothing moves yet.
    function plan(manual, quiet, only) {
        const why = (text) => { if (manual && !quiet) say(text); };
        if (catStays()) return why('Set Cat to “Wanders” in Room options first.');
        if (document.hidden) return;
        if (still.matches) return why('Your device is set to reduce motion, so the cat stays put.');
        const all = [...cases.querySelectorAll('.is-cat')];
        if (!all.length) return why('There is no cat on your shelves. Add one with Decorate….');
        const cats = manual ? all : all.filter(onScreen);
        if (!cats.length) return;
        if (drag || document.querySelector('dialog[open]') || document.activeElement === document.getElementById('find')) return why('Close whatever is open first, then try again.');
        if (cases.querySelector('.is-cat.strolling')) return why('She is already on her way somewhere.');
        if (!manual && cases.querySelector('.is-cat.awake, .is-cat.settling')) return;
        const node = only && cases.contains(only) ? only : cats[Math.floor(Math.random() * cats.length)];
        const shelf = shelfById(Number(node.dataset.shelf));
        const from = Number(node.dataset.index);
        // tapping the cat selects her; she lets go of that and walks off. Another selection would shift, so she waits
        if (picked && picked.shelf === shelf.id && picked.index === from) pick(null);
        else if (picked) return why('Press Done on the selected item first, then try again.');
        const others = shelf.items.filter((_, i) => i !== from);
        const pile = (i) => Boolean(others[i] && others[i].book && others[i].o === 'pile');
        // anywhere on the shelf except where she is, and never in the middle of a pile of books
        const spots = [];
        for (let at = 0; at <= others.length; at++) if (at !== from && !(pile(at - 1) && pile(at))) spots.push(at);
        if (!spots.length) return why('She has nowhere to go: her shelf needs at least one other item.');
        return { node, shelf, from, at: spots[Math.floor(Math.random() * spots.length)] };
    }

    // She walks to her new spot while the books slide aside, then sits up a moment and lies down
    function stroll({ shelf, from, at }) {
        const [cat] = shelf.items.splice(from, 1);
        shelf.items.splice(at, 0, cat);
        strollMs = 3000;
        render(); // every item slides to its new place, slowly
        strollMs = 0;
        const now = cases.querySelector(`.item[data-shelf="${shelf.id}"][data-index="${at}"]`);
        if (!now) return;
        now.classList.add('strolling');
        // the slide starts at (where she was - where she is now): a negative sideways offset means she is going right
        const sliding = now.getAnimations().find((a) => a.effect && typeof a.effect.getKeyframes()[0].translate === 'string');
        const slide = sliding && sliding.effect.getKeyframes()[0].translate;
        // the further she has to go, the longer she takes, so she walks at much the same pace
        const [dx = 0, dy = 0] = (slide || '').split(' ').map((v) => parseFloat(v) || 0);
        const takes = Math.min(9000, Math.max(1600, Math.hypot(dx, dy) * 11));
        const rise = 750; // she gets up before she goes anywhere, and the books wait for her
        cases.getAnimations({ subtree: true }).forEach((a) => {
            if (a.effect && typeof a.effect.getKeyframes()[0].translate === 'string') a.effect.updateTiming({ delay: rise, fill: 'backwards' });
        });
        if (sliding) sliding.effect.updateTiming({ duration: takes, easing: 'cubic-bezier(.45, 0, .55, 1)' });
        const sideways = slide ? parseFloat(slide) : (at > from ? -1 : 1);
        now.classList.toggle('goes-right', sideways < 0);
        setTimeout(() => {
            now.classList.remove('strolling');
            now.classList.add('settling');
            setTimeout(() => now.classList.remove('settling', 'goes-right'), 4500);
        }, rise + takes + 600); // and lets herself down at the other end
    }

    // She wakes and stretches, and once she is sitting up she walks off (if she can) instead of going back to sleep first
    const walkers = new WeakMap();
    function wakeThenWalk(node) {
        wake(node);
        clearTimeout(walkers.get(node));
        walkers.set(node, setTimeout(() => {
            const p = plan(true, true, node);
            if (p) stroll(p);
        }, 4900)); // while she is still sitting up
    }
    function wander(manual) {
        const p = plan(manual, false);
        if (!p) return;
        if (manual && !onScreen(p.node)) p.node.scrollIntoView({ block: 'center' });
        wakeThenWalk(p.node);
    }
    function wanderLater(first) {
        setTimeout(() => { wander(false); wanderLater(false); }, (first ? 8000 : 25000) + Math.random() * 30000);
    }
    wanderLater(true);
    document.addEventListener('cat-wander', () => wander(false));
    document.getElementById('cat-walk').onclick = () => wander(true);
    const catChoice = document.getElementById('cat-wanders');
    catChoice.value = catStays() ? 'no' : 'yes';
    catChoice.onchange = () => {
        localStorage.setItem('catWanders', catChoice.value);
        if (catChoice.value === 'yes') setTimeout(() => wander(false), 1500); // so you can see her go
    };

    // The crystal ball picks a book from your "tbr" shelf
    const oracle = document.getElementById('next-read');
    let foretold = 0;
    function askTheBall() {
        const waiting = [...new Set(data.shelves.filter((s) => /^tbr$/i.test(s.name))
            .flatMap((s) => s.items.filter((i) => i.book).map((i) => i.book)))];
        if (!waiting.length) return say('Put some books on your “tbr” shelf, then ask again.');
        const choices = waiting.length > 1 ? waiting.filter((id) => id !== foretold) : waiting;
        foretold = choices[Math.floor(Math.random() * choices.length)];
        const book = data.books[foretold];
        document.getElementById('next-title').textContent = book.title;
        document.getElementById('next-author').textContent = book.author;
        const cover = document.getElementById('next-cover');
        cover.hidden = !book.cover;
        if (book.cover) cover.src = book.cover;
        if (!oracle.open) oracle.showModal();
    }
    // The picture frame shows a quote you saved with one of your books
    const quoteBox = document.getElementById('quote-box');
    async function quoteFromFrame() {
        let quotes = [];
        try {
            quotes = (await api('/quotes', 'GET')).quotes;
        } catch (err) {
            return say(err.message, true);
        }
        const lines = quotes.flatMap((q) => q.quotes.split(/\n\s*\n/).filter((l) => l.trim()).map((text) => ({ text: text.trim(), title: q.title, author: q.author })));
        if (!lines.length) return say('No quotes yet. Open a book’s details, add a quote, then tap the frame again.');
        const pick = lines[Math.floor(Math.random() * lines.length)];
        document.getElementById('quote-text').textContent = pick.text;
        document.getElementById('quote-from').textContent = `${pick.title} — ${pick.author}`;
        if (!quoteBox.open) quoteBox.showModal();
    }
    document.getElementById('quote-again').onclick = quoteFromFrame;
    document.getElementById('quote-close').onclick = () => quoteBox.close();
    document.getElementById('next-again').onclick = askTheBall;
    document.getElementById('next-close').onclick = () => oracle.close();

    function lift(node) {
        const found = current();
        if (!found || !found.item.book) return;
        const book = data.books[found.item.book];
        const colour = colourOf(book);
        const { w, h } = size(book);
        window.Pickup.show(book, {
            colour, ink: inkFor(colour), aspect: aspectOf(book), thickness: w, height: h,
            shelf: [found.shelf.label || found.shelf.name, book.signed && 'signed'].filter(Boolean).join(' · '),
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
    let savedPage = 0; // the page logged when the details were opened

    document.getElementById('details').onclick = async () => {
        const found = current();
        if (!found || !found.item.book) return;
        const book = data.books[found.item.book];
        try {
            const [saved, progress] = await Promise.all([api(`/books/${book.id}/details`, 'GET'), api(`/books/${book.id}/progress`, 'GET')]);
            editing = book;
            form.elements.page.value = progress.page || '';
            savedPage = progress.page || 0;
            document.getElementById('progress-text').textContent = progress.text || (book.pages ? `${book.pages} pages` : '');
            document.getElementById('details-title').textContent = book.title;
            const gr = saved.goodreads;
            document.getElementById('goodreads-part').hidden = !gr;
            if (gr) {
                document.getElementById('goodreads-rating').textContent = gr.rating ? `Your Goodreads rating: ${'★'.repeat(gr.rating)}${'☆'.repeat(5 - gr.rating)}` : 'Not rated on Goodreads yet.';
                document.getElementById('goodreads-review').textContent = gr.review;
                document.getElementById('goodreads-more').textContent = gr.review && !gr.whole ? 'This is how your review starts. Import a Goodreads export to get all of it.' : '';
                document.getElementById('goodreads-link').href = gr.link;
            }
            for (const name of ['note', 'quotes']) form.elements[name].value = saved[name] || '';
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
        const values = Object.fromEntries(['note', 'quotes', 'reads'].map((n) => [n, form.elements[n].value]));
        values.signed = form.elements.signed.checked;
        values.colour = coverColour ? null : form.elements.colour.value;
        try {
            await api(`/books/${book.id}/details`, 'PUT', values);
            Object.assign(book, { custom: values.colour, signed: values.signed });
            const page = Math.max(0, Math.floor(Number(form.elements.page.value)) || 0);
            if (page !== savedPage) {
                const logged = await api(`/books/${book.id}/progress`, 'PUT', { page });
                book.page = logged.page || null;
            }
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
        // keeps scrolling while the book is held near the top or bottom of the window
        drag.scroller = setInterval(() => {
            const by = drag.py < 70 ? -14 : drag.py > window.innerHeight - 70 ? 14 : 0;
            if (!by) return;
            window.scrollBy(0, by);
            follow(drag.px, drag.py);
        }, 30);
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
        drag.px = x;
        drag.py = y;
        drag.ghost.style.rotate = `${swing}deg`;
        drag.ghost.style.left = `${x - drag.dx}px`;
        drag.ghost.style.top = `${y - drag.dy}px`;
        clearMarks();
        drag.to = target(x, y);
        if (!drag.to) return;
        if (drag.to.mark) drag.to.mark.classList.add(drag.to.side);
        else drag.to.section.querySelector('.case').classList.add('drop-shelf');
    }

    function endDrag(drop) {
        if (!drag) return;
        clearTimeout(drag.timer);
        clearInterval(drag.scroller);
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
        tap(node);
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
            tap(node);
        } else if (picked && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
            event.preventDefault();
            step(event.key === 'ArrowLeft' ? -1 : 1);
        } else if (event.key === 'Escape') {
            pick(null);
        }
    });

    // ---- jump to a shelf: from the header, or from the corner once that has scrolled away ----

    const jumps = [...document.querySelectorAll('.jump')];
    const floating = document.getElementById('jump-float');

    function listShelves() {
        const shelves = data.shelves.filter((s) => !s.hidden);
        for (const list of jumps) {
            list.replaceChildren(option('', 'Jump to…'),
                ...(list === floating ? [option('top', '↑ Top of the page')] : []),
                ...shelves.map((s) => option(s.id, `${s.label || s.name} (${s.items.filter((i) => i.book).length})`)));
        }
    }

    for (const list of jumps) {
        list.onchange = () => {
            const target = list.value;
            list.value = '';
            list.blur();
            if (target === 'top') return window.scrollTo({ top: 0, behavior: 'smooth' });
            const section = cases.querySelector(`section[data-shelf="${target}"]`);
            if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        };
    }
    new IntersectionObserver(([header]) => { floating.hidden = header.isIntersecting; })
        .observe(document.querySelector('header'));

    // ---- find a book: type part of a title or author, press Enter for the next one ----

    const finder = document.getElementById('find');
    const found = document.getElementById('find-count');
    const plain = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe');
    let at = 0;
    let findTimer;

    // Every place a matching book stands, in the order the shelves are shown
    function matches(words) {
        return data.shelves.flatMap((shelf) => shelf.items.flatMap((item, index) => {
            const book = item.book && data.books[item.book];
            if (!book) return [];
            const text = plain(`${book.title} ${book.author}`);
            return words.every((w) => text.includes(w)) ? [{ shelf, index }] : [];
        }));
    }

    function find(step) {
        clearTimeout(findTimer);
        cases.querySelectorAll('.found').forEach((n) => {
            n.classList.remove('found');
            shine(n.closest('.case'));
        });
        const words = plain(finder.value).split(/\s+/).filter(Boolean);
        if (finder.value.trim().length < 2) {
            found.textContent = '';
            return;
        }
        const all = matches(words);
        const shown = all.filter((p) => !p.shelf.hidden);
        if (!shown.length) {
            found.textContent = all.length ? `On a hidden shelf: ${all[0].shelf.label || all[0].shelf.name}` : 'No match';
            return;
        }
        at = (at + step + shown.length) % shown.length;
        const { shelf, index } = shown[at];
        const node = cases.querySelector(`.item[data-shelf="${shelf.id}"][data-index="${index}"]`);
        found.textContent = `${at + 1} of ${shown.length}`;
        if (!node) return;
        node.classList.add('found');
        shine(node.closest('.case'));
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    finder.oninput = () => {
        at = 0;
        clearTimeout(findTimer);
        findTimer = setTimeout(() => find(0), 300);
    };
    finder.onkeydown = (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            // the first Enter goes to the first match, the next ones move on
            find(cases.querySelector('.found') ? (event.shiftKey ? -1 : 1) : 0);
        } else if (event.key === 'Escape') {
            finder.value = '';
            find(0);
        }
    };

    // ---- the room ----

    const menu = document.getElementById('menu');
    menu.onclick = () => {
        menu.ariaExpanded = String(menu.closest('header').classList.toggle('menu-open'));
    };
    narrow.addEventListener('change', () => { if (data) render(); });

    const roomButton = document.getElementById('room-options');
    roomButton.onclick = () => {
        roomButton.ariaExpanded = String(roomButton.closest('header').classList.toggle('open'));
    };

    const themes = document.getElementById('theme');
    themes.replaceChildren(option('', 'Your own'), ...Object.keys(THEMES).map((name) => option(name, name)));
    themes.onchange = () => {
        const picked = THEMES[themes.value] || data.theme.own;
        if (!picked) return;
        if (!themeName()) data.theme.own = look(); // put your own look aside first
        Object.assign(data.theme, picked);
        render();
        send('/bookcase/theme', 'PUT', data.theme);
    };

    for (const key of ['view', 'wood', 'wall', 'paper', 'light']) {
        document.getElementById(key).onchange = (event) => {
            data.theme[key] = event.target.value;
            if (key !== 'view' && key !== 'light') data.theme.own = look(); // this is now your own look
            render();
            send('/bookcase/theme', 'PUT', data.theme);
        };
    }
    // in the ink drawing, books you have read are coloured in; kept on this device
    const colourIn = document.getElementById('colour-in');
    colourIn.value = localStorage.getItem('colourIn') === 'no' ? 'no' : 'yes';
    colourIn.onchange = () => {
        localStorage.setItem('colourIn', colourIn.value);
        document.body.classList.toggle('colour-in', colourIn.value === 'yes');
    };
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

    // arriving from a search result (/tracker/bookcase?find=title): go straight to that book
    function findFromAddress() {
        const wanted = new URLSearchParams(location.search).get('find');
        if (!wanted) return;
        finder.value = wanted;
        find(0);
    }

    load().then(measureCovers).then(findFromAddress).catch((err) => say(err.message, true));
})();
