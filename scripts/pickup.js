// Lifts a book off the shelf and shows it in 3D: drag to turn it, or turn it over.
// Book details are only ever written with textContent, never as HTML.
window.Pickup = (() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let open = null;

    const el = (tag, className, ...children) => {
        const node = document.createElement(tag);
        node.className = className;
        node.append(...children);
        return node;
    };
    const text = (tag, className, value) => {
        const node = el(tag, className);
        node.textContent = value;
        return node;
    };

    function volume(book, look, height) {
        const width = Math.round(height / look.aspect);
        const depth = Math.round(Math.max(24, Math.min(90, look.thickness * height / look.height)));
        const box = el('div', 'volume');
        box.style.setProperty('--vw', `${width}px`);
        box.style.setProperty('--vh', `${height}px`);
        box.style.setProperty('--vd', `${depth}px`);
        box.style.setProperty('--cloth', look.colour);
        box.style.setProperty('--ink', look.ink);

        const front = el('div', 'side front');
        if (book.cover) {
            const image = el('img', '');
            Object.assign(image, { src: book.cover, alt: `Cover of ${book.title}`, draggable: false, referrerPolicy: 'no-referrer' });
            front.append(image);
        } else {
            front.append(text('strong', '', book.title));
        }
        const back = el('div', 'side back',
            text('strong', '', book.title),
            text('span', '', book.author),
            text('span', 'stars', book.rating ? '★'.repeat(book.rating) + '☆'.repeat(5 - book.rating) : ''),
            text('span', '', book.pages ? `${book.pages} pages` : ''),
            text('small', '', look.shelf));
        const spine = el('div', 'side spine-side', text('span', '', book.title));
        if (book.spine) {
            spine.textContent = '';
            spine.style.backgroundImage = `url("/tracker/spines/${book.id}?v=${book.spine}")`;
        } else if (book.cover) {
            const art = el('img', '');
            Object.assign(art, { src: book.cover, alt: '', draggable: false, referrerPolicy: 'no-referrer' });
            spine.classList.add('art');
            spine.prepend(el('div', 'plate', art));
        }
        box.append(front, back, spine, el('div', 'side fore'), el('div', 'side head'), el('div', 'side tail'));
        return box;
    }

    function place(state) {
        state.box.style.transform = `rotateX(${state.tilt}deg) rotateY(${state.turn}deg)`;
    }

    // The transform that puts the lifted book back over the spot it came from
    function atShelf(origin, height, faceOut) {
        const dx = origin.left + origin.width / 2 - window.innerWidth / 2;
        const dy = origin.top + origin.height / 2 - (window.innerHeight - 150) / 2;
        return `translate(${dx}px, ${dy}px) scale(${origin.height / height}) rotateY(${faceOut ? 0 : 90}deg)`;
    }

    // Removes the viewer. With `quickly`, without flying back to the shelf.
    function close(quickly) {
        if (!open) return;
        const state = open;
        open = null;
        document.removeEventListener('keydown', state.onKey, true);
        const done = () => {
            state.overlay.remove();
            state.source.classList.remove('taken');
        };
        if (quickly || still.matches) return done();
        state.overlay.classList.remove('shown');
        state.box.classList.remove('loose');
        state.box.style.transform = atShelf(state.origin, state.height, state.faceOut);
        setTimeout(done, 520);
    }

    // look: { colour, ink, aspect, thickness, height, shelf, faceOut }
    function show(book, look, source, onClose) {
        close(true);
        const height = Math.round(Math.min(420, (window.innerHeight - 250), (window.innerWidth * 0.62) * look.aspect));
        const box = volume(book, look, Math.max(200, height));
        const stage = el('div', 'stage', el('div', 'floater', box));
        const turnOver = text('button', '', 'Turn over');
        const putBack = text('button', '', 'Put back');
        turnOver.type = putBack.type = 'button';
        const overlay = el('div', 'pickup', stage, el('div', 'pickup-buttons', turnOver, putBack));
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-label', book.title);

        const origin = source.getBoundingClientRect();
        const state = { overlay, box, source, origin, height: Math.max(200, height), faceOut: look.faceOut, turn: -24, tilt: -6, onKey: null };
        open = state;
        const finish = () => { close(); onClose(); };
        putBack.onclick = finish;
        turnOver.onclick = () => {
            state.turn += 180;
            place(state);
        };
        overlay.onclick = (event) => { if (event.target === overlay || event.target === stage) finish(); };
        state.onKey = (event) => {
            if (event.key === 'Escape') finish();
            else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                state.turn += event.key === 'ArrowLeft' ? -30 : 30;
                place(state);
            } else return;
            event.preventDefault();
            event.stopPropagation();
        };
        document.addEventListener('keydown', state.onKey, true);

        let last = null;
        box.addEventListener('pointerdown', (event) => {
            last = { x: event.clientX, y: event.clientY };
            box.setPointerCapture(event.pointerId);
            box.classList.add('held');
        });
        box.addEventListener('pointermove', (event) => {
            if (!last) return;
            state.turn += (event.clientX - last.x) * 0.6;
            state.tilt = Math.max(-35, Math.min(35, state.tilt - (event.clientY - last.y) * 0.3));
            last = { x: event.clientX, y: event.clientY };
            place(state);
        });
        const release = () => {
            last = null;
            box.classList.remove('held');
        };
        box.addEventListener('pointerup', release);
        box.addEventListener('pointercancel', release);

        box.style.transform = atShelf(origin, state.height, look.faceOut);
        document.body.append(overlay);
        source.classList.add('taken');
        box.getBoundingClientRect(); // so the flight starts from the shelf
        overlay.classList.add('shown');
        box.classList.add('loose');
        place(state);
        putBack.focus({ preventScroll: true });
    }

    return { show, close, isOpen: () => !!open };
})();
