// Registers the service worker that makes "Add to Home Screen" install the library as an app
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

// Tells the library which time zone this device is in, so "today" and the year are yours wherever
// you are. If it changes, even while a page is open, the page is loaded again with the right dates.
(() => {
    const noted = () => (document.cookie.match(/(?:^|; )tz=([^;]*)/) || [])[1];
    let stale = false;
    function note() {
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (!zone) return;
        const before = noted();
        document.cookie = `tz=${zone}; path=/; max-age=31536000; samesite=lax`;
        if (before && before !== zone && noted() === zone) stale = true;
        // wait if something is being typed or chosen
        const busy = document.activeElement && document.activeElement.matches('input, select, textarea');
        if (stale && !busy && !document.querySelector('dialog[open]')) location.reload();
    }
    note();
    setInterval(note, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) note(); });
})();
