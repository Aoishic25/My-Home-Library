// Lets the site be installed as an app on a phone, and keeps working when the connection drops.
//
// Pages and their data always come from the server when it can be reached, so what you see is
// current. Each one is also saved on the phone, so that without a connection the last copy you saw
// opens, marked as such. Nothing is sent from here and nothing is saved before you have looked at
// it. Signing out wipes everything saved (see the sign-out button on the home page).
const STATIC = 'mhl-static-v4';
const PAGES = 'mhl-pages-v3';
const KEEP = 80; // pages and data kept, oldest dropped first
const NEVER = /^\/(login|logout|setup|password)\b|^\/health\/backups|\/sync|\/scan\//; // sign-in, downloads, live lookups

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== STATIC && name !== PAGES) await caches.delete(name);
    await self.clients.claim();
})()));

// The page tells us when you sign out
self.addEventListener('message', (event) => {
    if (event.data === 'clear') event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(STATIC)]));
});

const OFFLINE = '<!DOCTYPE html><meta name="viewport" content="width=device-width, initial-scale=1">'
    + '<title>Library offline</title><body style="font:18px system-ui;background:#1d1a30;color:#f4e6c4;'
    + 'display:grid;place-items:center;height:100vh;margin:0;text-align:center"><p>The library is not reachable,<br>and this page has not been opened on this phone yet.<br>'
    + 'Is the computer on, and are you on the same Wi-Fi?<br><br><a style="color:#ffd27a" href="">Try again</a></p>';

async function remember(cache, request, response) {
    await cache.put(request, response);
    const keys = await cache.keys();
    for (const old of keys.slice(0, Math.max(0, keys.length - KEEP))) await cache.delete(old);
}

const worthKeeping = (response) => response.ok && !response.redirected && response.type === 'basic';

// A saved page, with a note at the top saying it is a saved copy
async function banner(response) {
    const type = response.headers.get('Content-Type') || '';
    if (!type.includes('text/html')) return response;
    const saved = new Date(response.headers.get('Date') || Date.now()).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
    const note = `<div style="position:sticky;top:0;z-index:99999;padding:.4rem .8rem;background:#ffd27a;color:#2a1d05;font:14px system-ui;text-align:center">`
        + `Offline: showing the copy saved ${saved}</div>`;
    const html = (await response.text()).replace(/<body[^>]*>/i, (tag) => tag + note);
    return new Response(html, { status: 200, headers: { 'Content-Type': type } });
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== self.location.origin || NEVER.test(url.pathname)) return;

    // Only files that don't hold your library (styles, scripts, pictures) may be answered from the saved
    // copy first. Everything else is a page or its data and must be current.
    const page = request.mode === 'navigate' || !/\.(js|css|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|webmanifest)$/i.test(url.pathname);
    event.respondWith((async () => {
        if (page) {
            const cache = await caches.open(PAGES);
            try {
                const response = await fetch(request);
                if (worthKeeping(response)) event.waitUntil(remember(cache, request, response.clone()));
                return response;
            } catch (err) {
                // the quick add page opens offline whatever a shared link added to its address
                const saved = await cache.match(request, { ignoreSearch: url.pathname === '/share' });
                if (saved) return request.mode === 'navigate' ? banner(saved) : saved;
                if (request.mode === 'navigate') return new Response(OFFLINE, { headers: { 'Content-Type': 'text/html' } });
                throw err;
            }
        }
        const cache = await caches.open(STATIC);
        const saved = await cache.match(request);
        // scripts and styles come fresh whenever there is a connection, so an update shows at once;
        // the saved copy is only for when there is none
        if (/\.(js|css)$/.test(url.pathname)) {
            try {
                const response = await fetch(request);
                if (worthKeeping(response)) event.waitUntil(cache.put(request, response.clone()));
                return response;
            } catch (err) {
                if (saved) return saved;
                throw err;
            }
        }
        // pictures: shown at once from the phone, refreshed in the background
        const fresh = fetch(request).then((response) => {
            if (worthKeeping(response)) cache.put(request, response.clone());
            return response;
        });
        if (saved) { event.waitUntil(fresh.catch(() => {})); return saved; }
        return fresh;
    })());
});
