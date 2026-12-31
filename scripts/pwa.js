// Registers the service worker that makes "Add to Home Screen" install the library as an app
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

// Tells the library which time zone this device is in, so "today" and the year are yours wherever
// you are. If it has changed since last time, the page is loaded again with the right dates.
(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!zone) return;
    const noted = () => (document.cookie.match(/(?:^|; )tz=([^;]*)/) || [])[1];
    const before = noted();
    document.cookie = `tz=${zone}; path=/; max-age=31536000; samesite=lax`;
    if (before && before !== zone && noted() === zone) location.reload();
})();
