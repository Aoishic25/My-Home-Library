// Keeps the page up to date with Goodreads: asks the app to sync when the page opens, when you
// come back to it and every minute while you are looking at it, and reloads if anything changed
(function () {
    let waiting = false;

    async function check() {
        if (waiting || document.hidden) return;
        waiting = true;
        try {
            const res = await fetch('/tracker/sync/auto', { method: 'POST' });
            const result = res.ok ? await res.json() : null;
            const seen = res.ok ? String(Date.now()) : '';
            if (result && result.changed) show();
            return seen;
        } catch {
            // the Sync button still reports errors
        } finally {
            waiting = false;
        }
    }

    function show() {
        // The bookcase redraws itself and cancels the event; other pages reload
        if (!document.dispatchEvent(new CustomEvent('tracker:synced', { cancelable: true }))) return;
        // Don't throw away something being typed or chosen
        if (!document.activeElement.matches('input, select, textarea') && !document.querySelector('dialog[open]')) window.location.reload();
    }

    document.addEventListener('visibilitychange', check);
    setInterval(check, 60 * 1000);
    check();
})();
