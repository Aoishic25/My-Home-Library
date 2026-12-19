// Sign-in for the whole site: one password, chosen the first time the site is opened.
//
// The password is kept as a salted scrypt hash in tracker.settings, next to a random
// secret that signs the sign-in cookie. Choosing a new password makes a new secret,
// which signs everyone out. Nothing here keeps the password itself.
const crypto = require('crypto');
const express = require('express');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);

const COOKIE = 'mhl_session';
const DAY = 24 * 60 * 60 * 1000;
const LIFETIME = 30 * DAY;
const MIN_LENGTH = 8;
const MAX_LENGTH = 200;
const TRIES = 5; // wrong passwords allowed within WINDOW, then everyone waits
const WINDOW = 10 * 60 * 1000;
const STATE_TTL = 3000; // how long the stored password is trusted before it is read again

const text = (value) => (typeof value === 'string' ? value : '');

async function hashPassword(password) {
    const salt = crypto.randomBytes(16);
    const key = await scrypt(password, salt, 32);
    return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

async function checkPassword(password, stored) {
    const [kind, salt, key] = String(stored).split('$');
    if (kind !== 'scrypt' || !salt || !key) return false;
    const expected = Buffer.from(key, 'base64');
    const actual = await scrypt(password, Buffer.from(salt, 'base64'), expected.length);
    return crypto.timingSafeEqual(actual, expected);
}

const sign = (value, secret) => crypto.createHmac('sha256', secret).update(value).digest('base64url');

// The cookie is "<expiry time>.<signature>"
function makeCookie(secret, now = Date.now()) {
    const expires = String(now + LIFETIME);
    return `${expires}.${sign(expires, secret)}`;
}

function validCookie(value, secret, now = Date.now()) {
    const [expires, signature, extra] = text(value).split('.');
    if (!expires || !signature || extra !== undefined || !/^\d{1,16}$/.test(expires) || Number(expires) <= now) return false;
    const expected = Buffer.from(sign(expires, secret));
    const given = Buffer.from(signature);
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

function readCookie(header, name) {
    for (const part of text(header).split(';')) {
        const [key, ...rest] = part.trim().split('=');
        if (key === name) return rest.join('=');
    }
    return '';
}

// Only paths on this site: never an address that sends someone elsewhere
const safeNext = (value) => (/^\/(?![/\\])[^\r\n]*$/.test(text(value)) ? value : '/');

// A page or form sent from another site must not act with your sign-in
function sameSite(req) {
    const site = req.get('sec-fetch-site');
    if (site && site !== 'same-origin' && site !== 'none') return false;
    const origin = req.get('origin');
    if (origin) {
        try {
            // behind the private https address (Tailscale), the original host arrives as X-Forwarded-Host
            return [req.get('host'), req.get('x-forwarded-host')].includes(new URL(origin).host);
        } catch {
            return false;
        }
    }
    return true;
}

const wantsPage = (req) => req.method === 'GET' && (req.get('sec-fetch-dest') === 'document' || text(req.get('accept')).includes('text/html'));

function createAuth({ store, now = Date.now, pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }) {
    let cached = null;
    let cachedAt = 0;
    let failures = [];

    async function state() {
        if (cached && now() - cachedAt < STATE_TTL) return cached;
        const [hash, secret] = await Promise.all([store.setting('auth_hash'), store.setting('auth_secret')]);
        cached = { hash, secret, configured: Boolean(hash && secret) };
        cachedAt = now();
        return cached;
    }

    async function save(password) {
        const secret = crypto.randomBytes(32).toString('hex');
        await store.saveSetting('auth_hash', await hashPassword(password));
        await store.saveSetting('auth_secret', secret);
        cached = null;
        return secret;
    }

    function setCookie(res, secret) {
        res.cookie(COOKIE, makeCookie(secret, now()), { httpOnly: true, sameSite: 'lax', maxAge: LIFETIME, path: '/' });
    }

    const signedIn = (req, current) => current.configured && validCookie(readCookie(req.headers.cookie, COOKIE), current.secret, now());

    function locked() {
        failures = failures.filter((at) => now() - at < WINDOW);
        return failures.length >= TRIES ? Math.ceil((WINDOW - (now() - failures[0])) / 60000) : 0;
    }

    // Files a phone fetches without your cookie when it installs the library as an app: no data in them
    const OPEN_FILES = ['/manifest.webmanifest', '/sw.js', '/pwa.js', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/theme.js', '/theme.css'];

    // Runs before everything else: nothing but the sign-in pages is open to someone who has not signed in
    async function guard(req, res, next) {
        if ((req.method === 'GET' || req.method === 'HEAD') && OPEN_FILES.includes(req.path)) return next();
        let current;
        try {
            current = await state();
        } catch (err) {
            console.error('Could not read the password settings:', err.message);
            return res.status(503).type('text').send('The database is not ready yet. Try again in a moment.');
        }
        if (!current.configured) {
            return wantsPage(req) ? res.redirect('/setup') : res.status(401).json({ error: 'Choose a password first: open the site in a browser.' });
        }
        if (!signedIn(req, current)) {
            return wantsPage(req) ? res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`)
                : res.status(401).json({ error: 'Please sign in again.' });
        }
        if (req.method !== 'GET' && req.method !== 'HEAD' && !sameSite(req)) {
            return res.status(403).json({ error: 'That request came from another site.' });
        }
        next();
    }

    const router = express.Router();
    const page = (res, mode, extra = {}) => res.render('auth', { mode, [mode]: true, minLength: MIN_LENGTH, ...extra });
    const wrap = (work) => (req, res) => work(req, res).catch((err) => {
        console.error('Error in the sign-in pages:', err);
        res.status(500).type('text').send('Something went wrong. See the app log.');
    });

    router.use((req, res, next) => (req.method === 'POST' && !sameSite(req) ? res.status(403).type('text').send('That request came from another site.') : next()));

    router.get('/login', wrap(async (req, res) => {
        const current = await state();
        if (!current.configured) return res.redirect('/setup');
        if (signedIn(req, current)) return res.redirect(safeNext(req.query.next));
        page(res, 'login', { next: safeNext(req.query.next) });
    }));

    router.post('/login', wrap(async (req, res) => {
        const current = await state();
        if (!current.configured) return res.redirect('/setup');
        const next = safeNext(req.body.next);
        const wait = locked();
        if (wait) return page(res.status(429), 'login', { next, error: `Too many wrong passwords. Try again in ${wait} minute${wait === 1 ? '' : 's'}.` });
        const password = text(req.body.password).slice(0, MAX_LENGTH);
        if (password && await checkPassword(password, current.hash)) {
            failures = [];
            setCookie(res, current.secret);
            return res.redirect(next);
        }
        failures.push(now());
        await pause(400); // a wrong guess is slow, and so is a flood of them
        page(res.status(401), 'login', { next, error: 'That is not the password.' });
    }));

    router.get('/setup', wrap(async (req, res) => {
        if ((await state()).configured) return res.redirect('/login');
        page(res, 'setup');
    }));

    router.post('/setup', wrap(async (req, res) => {
        if ((await state()).configured) return res.redirect('/login');
        const password = text(req.body.password);
        const problem = passwordProblem(password, text(req.body.again));
        if (problem) return page(res.status(400), 'setup', { error: problem });
        setCookie(res, await save(password));
        res.redirect('/');
    }));

    router.post('/logout', (req, res) => {
        res.clearCookie(COOKIE, { path: '/' });
        res.redirect('/login');
    });

    // Changing the password needs the current one, and signs every other device out
    router.get('/password', wrap(async (req, res) => {
        if (!signedIn(req, await state())) return res.redirect('/login?next=%2Fpassword');
        page(res, 'change');
    }));

    router.post('/password', wrap(async (req, res) => {
        const current = await state();
        if (!signedIn(req, current)) return res.redirect('/login?next=%2Fpassword');
        const wait = locked();
        if (wait) return page(res.status(429), 'change', { error: `Too many wrong passwords. Try again in ${wait} minute${wait === 1 ? '' : 's'}.` });
        if (!await checkPassword(text(req.body.current).slice(0, MAX_LENGTH), current.hash)) {
            failures.push(now());
            await pause(400);
            return page(res.status(401), 'change', { error: 'The current password is not right.' });
        }
        const problem = passwordProblem(text(req.body.password), text(req.body.again));
        if (problem) return page(res.status(400), 'change', { error: problem });
        failures = [];
        setCookie(res, await save(text(req.body.password)));
        page(res, 'change', { done: 'Password changed. Any other device will need to sign in again.' });
    }));

    return { guard, router };
}

function passwordProblem(password, again) {
    if (password.length < MIN_LENGTH) return `Use at least ${MIN_LENGTH} characters.`;
    if (password.length > MAX_LENGTH) return `Use at most ${MAX_LENGTH} characters.`;
    if (password !== again) return 'The two passwords are not the same.';
    return '';
}

module.exports = { COOKIE, MIN_LENGTH, TRIES, checkPassword, createAuth, hashPassword, makeCookie, readCookie, safeNext, sameSite, validCookie };
