const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const exphbs = require('express-handlebars');
const path = require('node:path');
const {
    COOKIE, TRIES, checkPassword, createAuth, hashPassword, makeCookie, readCookie, safeNext, validCookie
} = require('../lib/auth');

test('a password is stored as a salted hash and only the right one matches', async () => {
    const stored = await hashPassword('correct horse');
    assert.ok(!stored.includes('correct horse'));
    assert.notEqual(stored, await hashPassword('correct horse'), 'each hash has its own salt');
    assert.equal(await checkPassword('correct horse', stored), true);
    assert.equal(await checkPassword('correct horsf', stored), false);
    assert.equal(await checkPassword('anything', 'not a hash'), false);
});

test('the sign-in cookie is signed, expires and cannot be altered', () => {
    const now = 1_000_000;
    const cookie = makeCookie('secret', now);
    assert.equal(validCookie(cookie, 'secret', now + 1000), true);
    assert.equal(validCookie(cookie, 'other secret', now + 1000), false);
    assert.equal(validCookie(cookie, 'secret', now + 31 * 24 * 3600 * 1000), false, 'after 30 days');
    const [expires, signature] = cookie.split('.');
    assert.equal(validCookie(`${Number(expires) + 999999999}.${signature}`, 'secret', now), false, 'a later expiry');
    for (const bad of ['', 'x', '1.2.3', undefined, `${expires}.`, `.${signature}`]) assert.equal(validCookie(bad, 'secret', now), false);
});

test('cookies are read by name and "next" only points at this site', () => {
    assert.equal(readCookie('a=1; mhl_session=abc.def; b=2', 'mhl_session'), 'abc.def');
    assert.equal(readCookie('a=1', 'mhl_session'), '');
    assert.equal(safeNext('/tracker/bookcase?x=1'), '/tracker/bookcase?x=1');
    for (const bad of ['//evil.example', 'https://evil.example', '/\\evil.example', '', undefined, '/a\r\nSet-Cookie: x=1']) assert.equal(safeNext(bad), '/');
});

// A real server with the real pages, and a store that keeps its settings in memory
async function site(t) {
    const settings = new Map();
    const store = { setting: async (name) => settings.get(name) || '', saveSetting: async (name, value) => { settings.set(name, value); } };
    let clock = Date.now();
    const auth = createAuth({ store, now: () => clock, pause: async () => {} });
    const app = express();
    app.engine('hbs', exphbs.create({ extname: '.hbs', defaultLayout: false }).engine);
    app.set('view engine', 'hbs');
    app.set('views', path.join(__dirname, '..', 'views'));
    app.use(express.urlencoded({ extended: true }));
    app.use(auth.router);
    app.use(auth.guard);
    app.get('/', (req, res) => res.send('the library'));
    app.post('/change', (req, res) => res.json({ changed: true }));
    const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    t.after(() => server.close());
    const base = `http://127.0.0.1:${server.address().port}`;
    const go = (url, options = {}) => fetch(base + url, { redirect: 'manual', ...options, headers: { accept: 'text/html', ...options.headers } });
    const form = (body, headers = {}) => ({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers }, body: new URLSearchParams(body) });
    const cookieOf = (res) => (res.headers.get('set-cookie') || '').split(';')[0];
    return { go, form, cookieOf, settings, advance: (ms) => { clock += ms; }, base };
}

test('until a password is chosen, everything leads to the setup page', async (t) => {
    const { go } = await site(t);
    const res = await go('/');
    assert.equal(res.status, 302);
    assert.equal(res.headers.get('location'), '/setup');
    assert.match(await (await go('/setup')).text(), /Choose a password/);
    const api = await fetch((await site(t)).base + '/data');
    assert.equal(api.status, 401);
});

test('choosing a password signs you in; the hash, not the password, is kept', async (t) => {
    const { go, form, cookieOf, settings } = await site(t);
    const short = await go('/setup', form({ password: 'short', again: 'short' }));
    assert.equal(short.status, 400);
    assert.match(await short.text(), /at least 8/);
    const different = await go('/setup', form({ password: 'long enough 1', again: 'long enough 2' }));
    assert.equal(different.status, 400);

    const ok = await go('/setup', form({ password: 'long enough 1', again: 'long enough 1' }));
    assert.equal(ok.status, 302);
    assert.equal(ok.headers.get('location'), '/');
    assert.match(ok.headers.get('set-cookie'), /HttpOnly/i);
    assert.match(ok.headers.get('set-cookie'), /SameSite=Lax/i);
    assert.ok(!JSON.stringify([...settings]).includes('long enough 1'));

    const home = await go('/', { headers: { cookie: cookieOf(ok) } });
    assert.equal(await home.text(), 'the library');
    // once set, the setup page cannot be used to take over
    const again = await go('/setup', form({ password: 'something else 9', again: 'something else 9' }));
    assert.equal(again.headers.get('location'), '/login');
});

async function withPassword(t) {
    const s = await site(t);
    await s.go('/setup', s.form({ password: 'long enough 1', again: 'long enough 1' }));
    return s;
}

test('the files a phone needs to install the app are open, but nothing else is', async (t) => {
    const { go, base } = await withPassword(t);
    // the real guard let /manifest.webmanifest through to whatever serves it; here nothing does, so a 404 means "not blocked"
    for (const open of ['/manifest.webmanifest', '/sw.js', '/icon-192.png', '/apple-touch-icon.png']) {
        assert.equal((await go(open)).status, 404, open + ' is not blocked by the sign-in check');
    }
    for (const closed of ['/manifest.webmanifest.bak', '/data', '/sw.js/../data']) {
        assert.notEqual((await go(closed)).status, 404, closed + ' still needs sign-in');
    }
    // only reading is open: a POST to an open path still needs sign-in
    const post = await fetch(base + '/sw.js', { method: 'POST', redirect: 'manual', headers: { accept: 'text/html' } });
    assert.ok([302, 401].includes(post.status), "not open to a POST");
});

test('requests that arrive through the private https address are same-site by X-Forwarded-Host', async (t) => {
    const { go, form, cookieOf, base } = await withPassword(t);
    const ok = await go('/login', form({ password: 'long enough 1' }));
    const cookie = cookieOf(ok);
    const post = (headers) => fetch(base + '/change', { method: 'POST', headers: { cookie, ...headers } });
    assert.equal((await post({ origin: 'https://library.example.ts.net', 'x-forwarded-host': 'library.example.ts.net' })).status, 200);
    assert.equal((await post({ origin: 'https://evil.example', 'x-forwarded-host': 'library.example.ts.net' })).status, 403);
    assert.equal((await post({ origin: 'https://library.example.ts.net' })).status, 403, 'no matching host at all');
});

test('without signing in, pages go to the sign-in page and requests are refused', async (t) => {
    const { go, base } = await withPassword(t);
    const page = await go('/tracker/bookcase?a=1');
    assert.equal(page.status, 302);
    assert.equal(page.headers.get('location'), `/login?next=${encodeURIComponent('/tracker/bookcase?a=1')}`);
    const api = await fetch(base + '/tracker/bookcase/data', { headers: { accept: 'application/json' } });
    assert.equal(api.status, 401);
    assert.match((await api.json()).error, /sign in/i);
    const forged = await fetch(base + '/', { headers: { cookie: `${COOKIE}=9999999999999.AAAA`, accept: 'text/html' }, redirect: 'manual' });
    assert.equal(forged.status, 302);
});

test('signing in needs the right password, and goes back to where you were', async (t) => {
    const { go, form, cookieOf } = await withPassword(t);
    const wrong = await go('/login', form({ password: 'nope nope nope', next: '/tracker' }));
    assert.equal(wrong.status, 401);
    assert.match(await wrong.text(), /not the password/);
    assert.ok(!wrong.headers.get('set-cookie'));

    const ok = await go('/login', form({ password: 'long enough 1', next: '/tracker' }));
    assert.equal(ok.status, 302);
    assert.equal(ok.headers.get('location'), '/tracker');
    assert.ok(cookieOf(ok).startsWith(`${COOKIE}=`));

    const elsewhere = await go('/login', form({ password: 'long enough 1', next: 'https://evil.example/' }));
    assert.equal(elsewhere.headers.get('location'), '/');
});

test('too many wrong passwords lock sign-in for a while', async (t) => {
    const { go, form, advance } = await withPassword(t);
    for (let i = 0; i < TRIES; i++) assert.equal((await go('/login', form({ password: `wrong ${i} wrong` }))).status, 401);
    const locked = await go('/login', form({ password: 'long enough 1' }));
    assert.equal(locked.status, 429, 'even the right password waits');
    assert.match(await locked.text(), /Try again in \d+ minute/);
    advance(11 * 60 * 1000);
    assert.equal((await go('/login', form({ password: 'long enough 1' }))).status, 302);
});

test('a request from another site cannot act with your sign-in', async (t) => {
    const { go, form, cookieOf } = await withPassword(t);
    const cookie = cookieOf(await go('/login', form({ password: 'long enough 1' })));
    const post = (headers) => go('/change', { method: 'POST', headers: { cookie, ...headers } });
    assert.equal((await post({})).status, 200, 'a plain request');
    assert.equal((await post({ 'sec-fetch-site': 'same-origin' })).status, 200);
    assert.equal((await post({ 'sec-fetch-site': 'cross-site' })).status, 403);
    assert.equal((await post({ origin: 'https://evil.example' })).status, 403);
});

test('changing the password needs the current one and signs other devices out', async (t) => {
    const { go, form, cookieOf } = await withPassword(t);
    const first = cookieOf(await go('/login', form({ password: 'long enough 1' })));
    const send = (body) => go('/password', form(body, { cookie: first }));

    assert.equal((await send({ current: 'wrong wrong', password: 'brand new one 2', again: 'brand new one 2' })).status, 401);
    assert.equal((await send({ current: 'long enough 1', password: 'brand new one 2', again: 'different' })).status, 400);
    const done = await send({ current: 'long enough 1', password: 'brand new one 2', again: 'brand new one 2' });
    assert.equal(done.status, 200);
    assert.match(await done.text(), /Password changed/);

    assert.equal((await go('/', { headers: { cookie: first } })).status, 302, 'the old sign-in no longer works');
    assert.equal((await go('/login', form({ password: 'long enough 1' }))).status, 401);
    assert.equal((await go('/login', form({ password: 'brand new one 2' }))).status, 302);
    assert.equal((await go('/', { headers: { cookie: cookieOf(done) } })).status, 200, 'this device stays signed in');
});

test('signing out clears the cookie', async (t) => {
    const { go, form, cookieOf } = await withPassword(t);
    const cookie = cookieOf(await go('/login', form({ password: 'long enough 1' })));
    const out = await go('/logout', form({}, { cookie }));
    assert.equal(out.headers.get('location'), '/login');
    assert.match(out.headers.get('set-cookie'), /mhl_session=;/);
});
