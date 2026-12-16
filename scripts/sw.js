// Lets the site be installed as an app on a phone. It keeps nothing: every page and every
// piece of data comes from the server, so what you see is always current and nothing private
// is stored on the phone by this script. When the server cannot be reached it says so.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const OFFLINE = '<!DOCTYPE html><meta name="viewport" content="width=device-width, initial-scale=1">'
    + '<title>Library offline</title><body style="font:18px system-ui;background:#1d1a30;color:#f4e6c4;'
    + 'display:grid;place-items:center;height:100vh;margin:0;text-align:center"><p>The library is not reachable.<br>'
    + 'Is the computer on, and are you on the same Wi-Fi?<br><br><a style="color:#ffd27a" href="">Try again</a></p>';

self.addEventListener('fetch', (event) => {
    if (event.request.mode !== 'navigate') return;
    event.respondWith(fetch(event.request).catch(() => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html' } })));
});
