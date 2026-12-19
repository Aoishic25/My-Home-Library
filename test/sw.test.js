// The service worker's offline behaviour, run against a small fake of the browser's cache.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function setup() {
    const stores = new Map();
    const key = (r) => (typeof r === 'string' ? r : r.url);
    const caches = {
        async open(name) {
            if (!stores.has(name)) stores.set(name, new Map());
            const m = stores.get(name);
            return { put: async (r, res) => { m.set(key(r), res); }, match: async (r) => (m.has(key(r)) ? m.get(key(r)).clone() : undefined), keys: async () => [...m.keys()].map((url) => ({ url })), delete: async (r) => m.delete(key(r)) };
        },
        async keys() { return [...stores.keys()]; },
        async delete(name) { return stores.delete(name); }
    };
    const listeners = {};
    let online = true;
    const server = { '/tracker': () => new Response('<html><body><p>shelf</p></body></html>', { headers: { 'Content-Type': 'text/html', Date: 'Fri, 18 Dec 2026 10:00:00 GMT' } }) };
    const hits = [];
    const self = {
        location: { origin: 'https://library.test' },
        addEventListener: (type, fn) => { listeners[type] = fn; },
        skipWaiting() {}, clients: { claim: async () => {} }
    };
    const fetchFn = async (request) => {
        hits.push(new URL(request.url).pathname);
        if (!online) throw new TypeError('offline');
        const make = server[new URL(request.url).pathname];
        const res = make ? make() : new Response('x', { status: 404 });
        Object.defineProperty(res, 'type', { value: 'basic' });
        return res;
    };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'scripts', 'sw.js'), 'utf8'), { self, caches, fetch: fetchFn, Response, URL, Promise, console });
    const ask = async (pathname, { mode = 'navigate', method = 'GET', accept = 'text/html' } = {}) => {
        const request = new Request(`https://library.test${pathname}`, { method, headers: { Accept: accept } });
        Object.defineProperty(request, 'mode', { value: mode });
        let answer; const waits = [];
        listeners.fetch({ request, respondWith: (p) => { answer = p; }, waitUntil: (p) => waits.push(p) });
        const res = answer ? await answer : null;
        await Promise.all(waits);
        return res;
    };
    return { ask, stores, serve: (p, make) => { server[p] = make; }, go: (v) => { online = v; }, hits, message: (data) => { const w = []; listeners.message({ data, waitUntil: (p) => w.push(p) }); return Promise.all(w); } };
}

test('a page opened online is shown from the saved copy, marked, when the connection drops', async () => {
    const sw = setup();
    assert.match(await (await sw.ask('/tracker')).text(), /shelf/);
    sw.go(false);
    const html = await (await sw.ask('/tracker')).text();
    assert.match(html, /shelf/);
    assert.match(html, /Offline: showing the copy saved/);
});

test('a page never opened gets the polite offline message', async () => {
    const sw = setup();
    sw.go(false);
    assert.match(await (await sw.ask('/tracker/stats')).text(), /has not been opened on this phone yet/);
});

test('sign-in, downloads and live lookups are never saved or intercepted', async () => {
    const sw = setup();
    for (const p of ['/login', '/password', '/health/backups/library-2026-12-18-030320.sql', '/tracker/sync', '/tracker/scan/lookup']) {
        assert.equal(await sw.ask(p), null, p);
    }
    assert.equal(await sw.ask('/tracker', { method: 'POST' }), null);
});

test('signing out wipes everything saved', async () => {
    const sw = setup();
    await sw.ask('/tracker');
    assert.ok(sw.stores.get('mhl-pages-v3').size > 0);
    await sw.message('clear');
    assert.equal(sw.stores.has('mhl-pages-v3'), false);
});

test('data asked for without saying JSON is still current, not the saved copy', async () => {
    const sw = setup();
    let version = 0;
    sw.serve('/tracker/mosaic/data', () => new Response(`v${++version}`));
    const ask = async () => (await sw.ask('/tracker/mosaic/data', { mode: 'cors', accept: '*/*' })).text();
    assert.equal(await ask(), 'v1');
    assert.equal(await ask(), 'v2', 'a refresh shows what is saved now');
    sw.go(false);
    assert.equal(await ask(), 'v2', 'offline, the last copy');
});
