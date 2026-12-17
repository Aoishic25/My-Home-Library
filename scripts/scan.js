// Scan a book's barcode with the camera (or type its ISBN), see whether you have it, and add it.
(function () {
    const $ = (id) => document.getElementById(id);
    const video = $('camera');
    const form = $('add');
    let stream = null;
    let reader = null;
    let isbn = '';
    const seen = new Set(); // barcodes handled while scanning many
    let queue = Promise.resolve(); // one at a time, in the order they were scanned
    let added = 0;

    const say = (text, bad) => {
        $('status').textContent = text;
        $('status').className = bad ? 'bad' : '';
    };

    async function api(url, options) {
        const res = await fetch(url, options);
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || 'That didn’t work.');
        return body;
    }

    function stop() {
        if (reader) reader.reset();
        reader = null;
        if (stream) stream.getTracks().forEach((t) => t.stop());
        stream = null;
        video.srcObject = null;
        video.hidden = $('stop').hidden = true;
        $('start').hidden = false;
    }

    // Only book barcodes (978/979) count: shops often add a price barcode of their own.
    // Returns true when the camera should stop.
    function read(code) {
        if (!/^97[89]\d{10}$/.test(code)) return false;
        if ($('bulk').checked) {
            if (seen.has(code)) return false;
            seen.add(code);
            if (navigator.vibrate) navigator.vibrate(80);
            queue = queue.then(() => take(code));
            return false;
        }
        stop();
        if (navigator.vibrate) navigator.vibrate(80);
        $('isbn').value = code;
        check({ isbn: code });
        return true;
    }

    const post = (url, body) => api(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

    // One line of the list of scanned books; `undo` is the address that takes it back
    function note(text, kind, undo, code) {
        const item = document.createElement('li');
        item.className = kind;
        const label = document.createElement('span');
        label.textContent = text;
        item.append(label);
        if (undo) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = 'Undo';
            button.onclick = async () => {
                try {
                    await api(undo, { method: 'DELETE' });
                    seen.delete(code);
                    item.className = 'skipped';
                    label.textContent = `Removed: ${text}`;
                    button.remove();
                    count(-1);
                } catch (err) {
                    say(err.message, true);
                }
            };
            item.append(button);
        }
        $('batch').hidden = false;
        $('batch-list').prepend(item);
    }

    function count(change) {
        added += change;
        $('batch-count').textContent = `${added} added`;
    }

    // Scanning many: each book is looked up and added without asking
    async function take(code) {
        const to = $('bulk-to').value;
        try {
            const { found, owned, wished } = await api(`/tracker/scan/check?${new URLSearchParams({ isbn: code })}`);
            if (!found || !found.author) {
                note(`${code}: no details found. Add it by itself.`, 'failed');
            } else if (owned.some((o) => o.id)) {
                note(`Already have: ${found.title}`, 'skipped');
            } else if (to === 'wishlist' && wished) {
                note(`Already on your wishlist: ${found.title}`, 'skipped');
            } else {
                const values = { ...found, isbn: code, status: to, owned: true };
                const { id } = await post(to === 'wishlist' ? '/tracker/wishlist' : '/tracker/scan/add', values);
                count(1);
                note(`${found.title} — ${found.author}`, 'done', to === 'wishlist' ? `/tracker/wishlist/${id}` : `/tracker/scan/books/${id}`, code);
            }
        } catch (err) {
            seen.delete(code); // so it can be scanned again
            note(`${code}: ${err.message}`, 'failed');
        }
    }

    async function start() {
        if (!navigator.mediaDevices) {
            return say('The camera only works on the secure https address. You can still type the ISBN.', true);
        }
        $('result').hidden = true;
        $('start').hidden = true;
        video.hidden = $('stop').hidden = false;
        say($('bulk').checked ? 'Show one barcode after another. A buzz means it was read.' : 'Point the camera at the barcode on the back of the book.');
        try {
            const camera = { video: { facingMode: 'environment' }, audio: false };
            if ('BarcodeDetector' in window) { // built into Chrome on Android
                const detector = new window.BarcodeDetector({ formats: ['ean_13'] });
                stream = await navigator.mediaDevices.getUserMedia(camera);
                video.srcObject = stream;
                await video.play();
                const mine = stream;
                const look = async () => {
                    if (stream !== mine) return;
                    const codes = await detector.detect(video).catch(() => []);
                    if (stream === mine && !codes.some((c) => read(c.rawValue))) setTimeout(look, 200);
                };
                look();
            } else { // iPhone and computers: the ZXing library reads the picture instead
                reader = new window.ZXing.BrowserMultiFormatReader();
                await reader.decodeFromConstraints(camera, video, (found) => { if (found && reader) read(found.getText()); });
            }
        } catch (err) {
            stop();
            say(err.name === 'NotAllowedError' ? 'The camera was not allowed. Allow it for this site, or type the ISBN.'
                : 'The camera could not be started. You can type the ISBN instead.', true);
        }
    }

    // ---- a book you already have: rate it, or note the page you are on ----
    let mine = null;

    function stars() {
        $('stars').replaceChildren(...[1, 2, 3, 4, 5].map((n) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = n <= mine.rating ? '★' : '☆';
            button.className = 'star';
            button.ariaLabel = `${n} star${n > 1 ? 's' : ''}`;
            button.ariaPressed = String(n === mine.rating);
            button.onclick = async () => {
                const rating = n === mine.rating ? 0 : n; // the same star again takes your rating off
                try {
                    await api(`/tracker/books/${mine.id}/rating`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating }) });
                    mine.rating = rating;
                    stars();
                    say(rating ? `Rated ${rating} of 5 here. Goodreads is not changed.` : 'Your rating here was taken off.');
                } catch (err) {
                    say(err.message, true);
                }
            };
            return button;
        }));
    }

    async function update(book) {
        mine = book || null;
        $('update').hidden = !mine;
        document.querySelector('#result .book').hidden = !!mine;
        if (!mine) return;
        $('update-title').textContent = mine.title;
        stars();
        $('page').value = '';
        $('page-note').textContent = '';
        try {
            const progress = await api(`/tracker/books/${mine.id}/progress`);
            $('page').value = progress.page || '';
            $('page-note').textContent = progress.text || (mine.status === 'currently-reading' || mine.scanned ? ''
                : 'The bookmark shows once Goodreads lists it as currently reading.');
        } catch (err) {
            say(err.message, true);
        }
    }

    $('save-page').onclick = async () => {
        try {
            const page = Number($('page').value) || 0;
            if (page && mine.scanned) await post(`/tracker/books/${mine.id}/reading`, {});
            const progress = await api(`/tracker/books/${mine.id}/progress`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page }) });
            $('page-note').textContent = progress.text;
            say(page ? 'Page saved.' : 'Page cleared.');
        } catch (err) {
            say(err.message, true);
        }
    };
    $('next-scan').onclick = () => start();

    function show({ isbn: found, found: book, owned, wished }) {
        isbn = found;
        form.reset();
        form.elements.title.value = book ? book.title : '';
        form.elements.author.value = book ? book.author : '';
        form.elements.pages.value = (book && book.pages) || '';
        $('cover').hidden = !(book && book.cover);
        $('cover').src = (book && book.cover) || '';
        form.dataset.cover = (book && book.cover) || '';
        $('owned').hidden = !owned.length;
        $('owned').textContent = owned.length ? `You already have this. ${owned.map((o) => o.text).join(' ')}` : '';
        form.querySelector('[type="submit"]').disabled = owned.some((o) => o.id);
        $('result').hidden = false;
        const have = owned.find((o) => o.id);
        update(have);
        if (have) return say('');
        if (!book) say('No details were found for that number. Type the title and author to add it.', true);
        else say(owned.length ? '' : wished ? 'It is on your wishlist.' : 'You don’t have this one yet.');
        $('wish').disabled = wished || owned.some((o) => o.id);
    }

    async function check(query) {
        say('Looking it up…');
        try {
            show(await api(`/tracker/scan/check?${new URLSearchParams(query)}`));
        } catch (err) {
            say(err.message, true);
        }
    }

    // a title typed by hand is checked against your books too
    form.elements.title.onchange = async () => {
        const title = form.elements.title.value.trim();
        if (!title) return;
        try {
            const { owned } = await api(`/tracker/scan/check?${new URLSearchParams({ isbn, title, author: form.elements.author.value })}`);
            $('owned').hidden = !owned.length;
            $('owned').textContent = owned.length ? `You already have this. ${owned.map((o) => o.text).join(' ')}` : '';
            form.querySelector('[type="submit"]').disabled = owned.some((o) => o.id);
        } catch (err) {
            say(err.message, true);
        }
    };

    form.onsubmit = async (event) => {
        event.preventDefault();
        const values = Object.fromEntries(['title', 'author', 'pages', 'status'].map((n) => [n, form.elements[n].value]));
        try {
            await api('/tracker/scan/add', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...values, isbn, cover: form.dataset.cover, owned: form.elements.owned.checked })
            });
            $('result').hidden = true;
            $('isbn').value = '';
            say(`Added “${values.title}” to your library.`);
        } catch (err) {
            say(err.message, true);
        }
    };

    $('wish').onclick = async () => {
        const values = Object.fromEntries(['title', 'author', 'pages', 'price', 'link'].map((n) => [n, form.elements[n].value]));
        try {
            await post('/tracker/wishlist', { ...values, isbn, cover: form.dataset.cover });
            $('result').hidden = true;
            $('isbn').value = '';
            say(`Added “${values.title}” to your wishlist.`);
        } catch (err) {
            say(err.message, true);
        }
    };
    $('bulk').onchange = () => {
        $('bulk-options').hidden = !$('bulk').checked;
        $('result').hidden = true;
    };
    $('start').onclick = start;
    $('stop').onclick = () => { stop(); say(''); };
    $('again').onclick = start;
    $('typed').onsubmit = (event) => {
        event.preventDefault();
        if ($('bulk').checked) { // typed numbers join the same list
            const code = $('isbn').value.replace(/[^0-9Xx]/g, '');
            queue = queue.then(() => take(code));
            $('isbn').value = '';
            return;
        }
        stop();
        check({ isbn: $('isbn').value });
    };
    window.addEventListener('pagehide', stop);
})();
