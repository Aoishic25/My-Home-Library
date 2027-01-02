// The Edit button on a book in the Book Tracker: its status, stars, finish date and cover
(() => {
    const $ = (id) => document.getElementById(id);
    const dialog = $('edit');
    let book = null;
    let changed = false;

    async function api(path, options) {
        const res = await fetch(`/tracker/books/${book.id}/${path}`, options);
        const result = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(result.error || 'That didn’t work.');
        return result;
    }

    const say = (text, bad) => { $('edit-status').textContent = text; $('edit-status').className = bad ? 'bad' : ''; };

    async function show() {
        const data = await api('edit');
        book = data;
        $('edit-title').textContent = data.title;
        $('edit-shelf').replaceChildren(...data.statuses.map((s) => new Option(s.label, s.value, false, s.value === data.status)));
        $('edit-rating').value = data.rating;
        $('edit-date').hidden = data.status !== 'read';
        $('edit-finished').value = data.finished || '';
        $('edit-finished').max = new Date().toLocaleDateString('en-CA');
        $('edit-original').hidden = !data.own;
    }

    async function run(work, done) {
        say('Saving…');
        try {
            await work();
            changed = true;
            await show();
            say(done);
        } catch (err) {
            say(err.message, true);
        }
    }

    // a photo is made small before it is sent: 600 pixels tall is plenty for a cover
    async function shrink(file) {
        const picture = await createImageBitmap(file).catch(() => { throw new Error('That file isn’t a picture.'); });
        const scale = Math.min(1, 600 / picture.height);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(picture.width * scale);
        canvas.height = Math.round(picture.height * scale);
        canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
        return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    }

    // the list is replaced as you search, so the click is caught higher up
    document.addEventListener('click', (event) => {
        const button = event.target.closest('button.edit-book');
        if (!button) return;
        book = { id: button.dataset.id };
        changed = false;
        say('');
        $('edit-title').textContent = '';
        $('edit-file').value = '';
        dialog.showModal();
        show().catch((err) => say(err.message, true));
    });

    const put = (path, body) => api(path, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    $('edit-shelf').onchange = () => { $('edit-date').hidden = $('edit-shelf').value !== 'read'; };
    $('edit-form').onsubmit = (event) => {
        event.preventDefault();
        const status = $('edit-shelf').value;
        const day = $('edit-finished').value;
        // a date you didn't touch is not sent, so finishing a book today isn't undone by an old one
        const dated = status === 'read' && day !== (book.finished || '');
        run(async () => {
            await put('choice', { status, rating: Number($('edit-rating').value) });
            if (dated) await put('finished', { finished: day });
        }, 'Saved.');
    };
    $('edit-file').onchange = () => {
        const file = $('edit-file').files[0];
        if (file) run(async () => api('cover', { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: await shrink(file) }), 'Cover saved.');
    };
    $('edit-original').onclick = () => run(() => api('cover', { method: 'DELETE' }), 'Back to the original cover.');
    $('edit-close').onclick = () => dialog.close();
    dialog.addEventListener('close', () => { if (changed) location.reload(); });
})();
