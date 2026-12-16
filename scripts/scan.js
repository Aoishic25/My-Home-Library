// Scan a book's barcode with the camera (or type its ISBN), see whether you have it, and add it.
(function () {
    const $ = (id) => document.getElementById(id);
    const video = $('camera');
    const form = $('add');
    let stream = null;
    let reader = null;
    let isbn = '';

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

    // Only book barcodes (978/979) count: shops often add a price barcode of their own
    function read(code) {
        if (!/^97[89]\d{10}$/.test(code)) return false;
        stop();
        if (navigator.vibrate) navigator.vibrate(80);
        $('isbn').value = code;
        check({ isbn: code });
        return true;
    }

    async function start() {
        if (!navigator.mediaDevices) {
            return say('The camera only works on the secure https address. You can still type the ISBN.', true);
        }
        $('result').hidden = true;
        $('start').hidden = true;
        video.hidden = $('stop').hidden = false;
        say('Point the camera at the barcode on the back of the book.');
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

    function show({ isbn: found, found: book, owned }) {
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
        if (!book) say('No details were found for that number. Type the title and author to add it.', true);
        else say(owned.length ? '' : 'You don’t have this one yet.');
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

    $('start').onclick = start;
    $('stop').onclick = () => { stop(); say(''); };
    $('again').onclick = start;
    $('typed').onsubmit = (event) => {
        event.preventDefault();
        stop();
        check({ isbn: $('isbn').value });
    };
    window.addEventListener('pagehide', stop);
})();
