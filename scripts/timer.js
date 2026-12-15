// The hourglass reading timer. It keeps time from the clock, not by counting,
// so it survives a reload, and a finished session is logged in My Reading.
window.ReadingTimer = (() => {
    const KEY = 'reading-timer';
    const $ = (id) => document.getElementById(id);
    const today = (time) => new Date(time).toLocaleDateString('en-CA'); // YYYY-MM-DD

    // { total, ends, left (only while paused), book, title, failed }
    const read = () => {
        try {
            return JSON.parse(localStorage.getItem(KEY));
        } catch {
            return null;
        }
    };
    const write = (state) => (state ? localStorage.setItem(KEY, JSON.stringify(state)) : localStorage.removeItem(KEY));
    const remaining = (state) => (state.left ?? Math.max(0, state.ends - Date.now()));
    const clockFace = (ms) => {
        const seconds = Math.ceil(ms / 1000);
        return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    };
    const pageTitle = document.title;
    let audio;

    // a soft three-note chime; browsers only allow it after a click on this page
    function chime() {
        if (!audio) return;
        [523.25, 659.25, 783.99].forEach((pitch, i) => {
            const note = audio.createOscillator();
            const volume = audio.createGain();
            const start = audio.currentTime + i * 0.35;
            note.frequency.value = pitch;
            volume.gain.setValueAtTime(0, start);
            volume.gain.linearRampToValueAtTime(0.18, start + 0.05);
            volume.gain.exponentialRampToValueAtTime(0.001, start + 1.4);
            note.connect(volume).connect(audio.destination);
            note.start(start);
            note.stop(start + 1.5);
        });
    }

    // Sand falls from the top of every hourglass into the bottom as the time passes
    function paint() {
        const state = read();
        const passed = state ? 1 - remaining(state) / state.total : 0;
        for (const node of document.querySelectorAll('.is-hourglass')) {
            node.classList.toggle('running', !!state && state.left == null && passed < 1);
            const top = node.querySelector('.sand-top');
            const bottom = node.querySelector('.sand-bottom');
            if (!state) {
                top.removeAttribute('transform');
                bottom.removeAttribute('transform');
                continue;
            }
            top.setAttribute('transform', `translate(24 46) scale(${Math.sqrt(1 - passed)}) translate(-24 -46)`);
            bottom.setAttribute('transform', `translate(0 82) scale(1 ${0.25 + 1.6 * passed}) translate(0 -82)`);
        }
    }

    function tick() {
        const state = read();
        $('timer-pill').hidden = !state;
        document.title = state ? `${clockFace(remaining(state))} · ${pageTitle}` : pageTitle;
        paint();
        if (!state) return;
        const done = remaining(state) <= 0;
        if (done && !state.failed) {
            finish(state, state.total, true);
            return;
        }
        $('timer-time').textContent = state.failed ? 'Not saved' : clockFace(remaining(state));
        $('timer-book').textContent = state.title || '';
        $('timer-pause').hidden = done;
        $('timer-pause').textContent = state.left == null ? 'Pause' : 'Resume';
        $('timer-stop').textContent = state.failed ? 'Try again' : 'Stop and save';
    }

    function report(heading, message) {
        $('timer-done-title').textContent = heading;
        $('timer-done-text').textContent = message;
        if (!$('timer-done').open) $('timer-done').showModal();
    }

    async function finish(state, spent, ran) {
        const minutes = Math.floor(spent / 60000);
        write(null); // first, so it can't be logged twice
        tick();
        if (minutes < 1) return report('Timer stopped', 'Less than a minute, so nothing was logged.');
        try {
            const res = await fetch('/tracker/sessions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ book: state.book, minutes, day: today(Math.min(Date.now(), state.ends)) })
            });
            if (!res.ok) throw new Error();
        } catch {
            write({ ...state, left: state.total - spent, failed: true });
            tick();
            return report('Not saved yet', 'The session couldn’t be saved. Press “Try again” when the site is running.');
        }
        if (ran) chime();
        report(ran ? 'Time’s up!' : 'Session saved',
            `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}${state.title ? ` of ${state.title}` : ''}, logged in My Reading.`);
    }

    function start(minutes) {
        if (!(minutes >= 1 && minutes <= 600)) return;
        audio ||= window.AudioContext && new AudioContext();
        const select = $('timer-for');
        const total = Math.floor(minutes) * 60000;
        write({ total, ends: Date.now() + total, book: Number(select.value) || null, title: select.value ? select.selectedOptions[0].dataset.title : '' });
        $('timer-start').close();
        tick();
    }

    // The books being read come first
    function open(data) {
        if (read()) {
            $('timer-pill').classList.remove('nudge');
            void $('timer-pill').offsetWidth;
            $('timer-pill').classList.add('nudge');
            return;
        }
        const option = (id) => {
            const book = data.books[id];
            const node = new Option(`${book.title} — ${book.author}`, id);
            node.dataset.title = book.title;
            return node;
        };
        const reading = [...new Set(data.shelves.filter((s) => s.name === 'currently-reading')
            .flatMap((s) => s.items.filter((i) => i.book).map((i) => i.book)))];
        const rest = Object.keys(data.books).map(Number).filter((id) => !reading.includes(id))
            .sort((a, b) => data.books[a].title.localeCompare(data.books[b].title));
        const group = (label, ids) => {
            const node = Object.assign(document.createElement('optgroup'), { label });
            node.append(...ids.map(option));
            return node;
        };
        $('timer-for').replaceChildren(...[reading.length && group('Reading now', reading), group('Other books', rest),
            new Option('No particular book', '')].filter(Boolean));
        $('timer-start').showModal();
    }

    for (const button of document.querySelectorAll('#timer-start [data-minutes]')) {
        button.onclick = () => start(Number(button.dataset.minutes));
    }
    $('timer-custom').onsubmit = (event) => {
        event.preventDefault();
        start(Number($('timer-minutes').value));
    };
    $('timer-cancel').onclick = () => $('timer-start').close();
    $('timer-done-close').onclick = () => $('timer-done').close();
    $('timer-pause').onclick = () => {
        const state = read();
        if (!state) return;
        if (state.left == null) state.left = remaining(state);
        else {
            state.ends = Date.now() + state.left;
            delete state.left;
        }
        write(state);
        tick();
    };
    $('timer-stop').onclick = () => {
        const state = read();
        if (!state) return;
        delete state.failed;
        finish(state, state.total - remaining(state), false);
    };
    $('timer-discard').onclick = () => {
        if (!confirm('Stop the timer without logging this session?')) return;
        write(null);
        tick();
    };

    setInterval(tick, 1000);
    tick();

    return { open, paint };
})();
