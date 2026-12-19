// A page that says whether everything is working, and what to do if it is not.
const fs = require('fs');
const express = require('express');
const path = require('path');
const { NAME } = require('./backups');

const HOUR = 3600 * 1000;
const RANK = { ok: 0, warn: 1, bad: 2 };

function ago(ms) {
    const mins = Math.round(ms / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins} min ago`;
    const hours = Math.round(mins / 60);
    if (hours < 48) return `${hours} h ago`;
    return `${Math.round(hours / 24)} days ago`;
}

const size = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const when = (date) => date.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

// Each check is one line: what, how it is, and how to fix it
async function check(label, run) {
    try {
        return { label, ...(await run()) };
    } catch (err) {
        return { label, state: 'bad', detail: err.message || 'Could not be checked.' };
    }
}

async function buildReport({ db, store, backups, host = '', now = Date.now(), freeBytes = defaultFree }) {
    const items = [];
    const add = (...entries) => items.push(...entries);

    add(await check('Database', async () => {
        const began = Date.now();
        await db.query('SELECT 1');
        const [[row]] = await db.query('SELECT COUNT(*) AS n FROM tracker.books');
        return { state: 'ok', detail: `Answering in ${Date.now() - began} ms. ${row.n} books in the tracker.` };
    }));

    add(await check('Goodreads sync', async () => {
        const profile = await store.setting('goodreads_profile');
        if (!profile) return { state: 'warn', detail: 'No Goodreads profile saved yet.', fix: 'Add your profile link in Book Tracker.' };
        const tried = Number(await store.setting('goodreads_tried_at'));
        if (!tried) return { state: 'warn', detail: 'Has not run yet. It starts a few minutes after the app opens.' };
        const age = now - tried;
        if (age > 6 * HOUR) return { state: 'warn', detail: `Last checked ${ago(age)}.`, fix: 'The app syncs every 2 minutes while it runs. Is Docker Desktop running?' };
        return { state: 'ok', detail: `Last checked ${ago(age)}.` };
    }));

    add(await check('Backups', async () => {
        const all = backups.list();
        const { lastError, lastTried } = backups.state;
        if (backups.isRunning()) return { state: 'ok', detail: 'A backup is being saved right now.' };
        if (!all.length) return { state: 'bad', detail: 'No backup has been saved yet.', fix: lastError ? `The last try failed: ${lastError}` : 'Press "Back up now". After that they are saved by themselves.' };
        const age = now - all[0].time.getTime();
        const note = lastError && lastTried ? ` The last try failed: ${lastError}` : '';
        if (age > 72 * HOUR) return { state: 'bad', detail: `The newest is ${ago(age)}.${note}`, fix: 'Press "Back up now", and check that Docker Desktop is running.' };
        if (age > 30 * HOUR || lastError) return { state: 'warn', detail: `The newest is ${ago(age)}.${note}`, fix: 'A new one is made each day while the app runs.' };
        return { state: 'ok', detail: `Newest ${ago(age)}. ${all.length} kept, a new one each day.` };
    }));

    add(await check('Disk space', async () => {
        const free = await freeBytes(backups.dir);
        if (free == null) return { state: 'ok', detail: 'Not available on this system.' };
        const gb = free / 1073741824;
        if (gb < 0.5) return { state: 'bad', detail: `${gb.toFixed(1)} GB free.`, fix: 'Free some space on the computer, or the database and backups can stop working.' };
        if (gb < 2) return { state: 'warn', detail: `${gb.toFixed(1)} GB free.`, fix: 'Getting low. Free some space soon.' };
        return { state: 'ok', detail: `${gb.toFixed(0)} GB free.` };
    }));

    add(await check('Site password', async () => {
        const hash = await store.setting('auth_hash');
        return hash ? { state: 'ok', detail: 'Set. Everything is behind it.' } : { state: 'bad', detail: 'No password is set, so anyone who can reach the site could open it.', fix: 'Open the site and choose one.' };
    }));

    add(await check('Book covers', async () => {
        const left = await store.withoutCover();
        return left ? { state: 'warn', detail: `${left} books have no cover yet.`, fix: 'They are filled in as covers are found.' } : { state: 'ok', detail: 'Every book has a cover.' };
    }));

    add(await check('Reached through', async () => {
        const phone = /\.ts\.net$/i.test(host);
        return { state: 'ok', detail: phone ? 'The private phone link (Tailscale).' : 'This computer or the home network.' };
    }));

    const worst = items.reduce((w, item) => Math.max(w, RANK[item.state]), 0);
    const up = Math.round(process.uptime());
    return {
        items,
        verdict: ['Everything is working.', 'Working, but something needs a look.', 'Something needs fixing.'][worst],
        worst: ['ok', 'warn', 'bad'][worst],
        server: `Up ${up < 3600 ? `${Math.round(up / 60)} min` : `${Math.round(up / 3600)} h`} · Node ${process.versions.node}`
    };
}

async function defaultFree(dir) {
    if (typeof fs.statfs !== 'function') return null;
    return new Promise((resolve) => fs.statfs(fs.existsSync(dir) ? dir : '.', (err, s) => resolve(err ? null : s.bavail * s.bsize)));
}

function createHealthRouter({ db, store, backups }) {
    const router = express.Router();

    router.get('/health', async (req, res) => {
        const report = await buildReport({ db, store, backups, host: req.hostname });
        res.render('health', {
            ...report,
            backups: backups.list().map((b) => ({ name: b.name, size: size(b.size), time: when(b.time), iso: b.time.toISOString() })),
            running: backups.isRunning(),
            failed: req.query.failed === '1',
            restored: req.query.restored || '',
            restoreFailed: req.query.restorefailed || ''
        });
    });

    router.post('/health/backup', async (req, res) => {
        try {
            await backups.create();
            res.redirect('/health');
        } catch (err) {
            res.redirect('/health?failed=1');
        }
    });

    // Putting a backup back replaces everything, so the page makes you type RESTORE
    router.post('/health/restore', async (req, res) => {
        const name = String((req.body || {}).name || '');
        if ((req.body || {}).confirm !== 'RESTORE') return res.redirect('/health?restorefailed=' + encodeURIComponent('Type RESTORE to confirm. Nothing was changed.'));
        try {
            const safety = await backups.restore(name);
            store.forget();
            res.redirect('/health?restored=' + encodeURIComponent(safety));
        } catch (err) {
            console.error('Restore failed:', err.message);
            res.redirect('/health?restorefailed=' + encodeURIComponent(err.message.slice(0, 200)));
        }
    });

    router.get('/health/backups/:name', (req, res) => {
        if (!NAME.test(req.params.name)) return res.status(404).end();
        const file = path.join(backups.dir, req.params.name);
        if (!fs.existsSync(file)) return res.status(404).end();
        res.download(file);
    });

    return router;
}

module.exports = { ago, buildReport, createHealthRouter, size };
