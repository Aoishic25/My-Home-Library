// The health report: each check turns what it finds into ok, warn or bad. No database.
const test = require('node:test');
const assert = require('node:assert/strict');
const { ago, buildReport } = require('../lib/health');

const NOW = Date.UTC(2026, 11, 18, 12, 0, 0);
const HOUR = 3600 * 1000;

function setup({ settings = {}, files = [], state = {}, free = 50 * 1073741824, covers = 0, dbFails = false } = {}) {
    const all = { goodreads_profile: '123', goodreads_tried_at: String(NOW - 60000), auth_hash: 'x', ...settings };
    return {
        db: { query: async (sql) => { if (dbFails) throw new Error('connection refused'); return [[{ n: 40 }]]; } },
        store: { setting: async (name) => all[name] || '', withoutCover: async () => covers },
        backups: { dir: '/b', list: () => files, state: { lastError: '', lastTried: null, ...state }, isRunning: () => false },
        now: NOW,
        freeBytes: async () => free
    };
}
const find = (report, label) => report.items.find((i) => i.label === label);
const backup = (hoursAgo) => ({ name: 'library-x.sql', size: 1000, time: new Date(NOW - hoursAgo * HOUR) });

test('everything fine is reported as working', async () => {
    const report = await buildReport(setup({ files: [backup(3)] }));
    assert.equal(report.worst, 'ok');
    assert.equal(report.verdict, 'Everything is working.');
});

test('a database that does not answer is bad, with the reason', async () => {
    const report = await buildReport(setup({ files: [backup(3)], dbFails: true }));
    assert.equal(find(report, 'Database').state, 'bad');
    assert.match(find(report, 'Database').detail, /connection refused/);
    assert.equal(report.worst, 'bad');
});

test('backups go from ok to warn to bad as the newest gets older, and none is bad', async () => {
    assert.equal(find(await buildReport(setup({ files: [backup(25)] })), 'Backups').state, 'ok');
    assert.equal(find(await buildReport(setup({ files: [backup(40)] })), 'Backups').state, 'warn');
    assert.equal(find(await buildReport(setup({ files: [backup(100)] })), 'Backups').state, 'bad');
    assert.equal(find(await buildReport(setup({ files: [] })), 'Backups').state, 'bad');
});

test('a failed try is shown even when an older backup exists', async () => {
    const item = find(await buildReport(setup({ files: [backup(3)], state: { lastError: 'no connection', lastTried: new Date(NOW) } })), 'Backups');
    assert.equal(item.state, 'warn');
    assert.match(item.detail, /no connection/);
});

test('the sync is only a worry when it has not run for hours or has no profile', async () => {
    assert.equal(find(await buildReport(setup({ files: [backup(3)] })), 'Goodreads sync').state, 'ok');
    assert.equal(find(await buildReport(setup({ files: [backup(3)], settings: { goodreads_tried_at: String(NOW - 7 * HOUR) } })), 'Goodreads sync').state, 'warn');
    assert.equal(find(await buildReport(setup({ files: [backup(3)], settings: { goodreads_profile: '' } })), 'Goodreads sync').state, 'warn');
});

test('low disk space warns, very low is bad', async () => {
    assert.equal(find(await buildReport(setup({ files: [backup(3)], free: 1 * 1073741824 })), 'Disk space').state, 'warn');
    assert.equal(find(await buildReport(setup({ files: [backup(3)], free: 0.2 * 1073741824 })), 'Disk space').state, 'bad');
});

test('no password is bad; the phone link is recognised', async () => {
    assert.equal(find(await buildReport(setup({ files: [backup(3)], settings: { auth_hash: '' } })), 'Site password').state, 'bad');
    const report = await buildReport({ ...setup({ files: [backup(3)] }), host: 'library.taildbe4e3.ts.net' });
    assert.match(find(report, 'Reached through').detail, /phone link/);
});

test('ago reads naturally', () => {
    assert.equal(ago(10 * 1000), 'just now');
    assert.equal(ago(5 * 60000), '5 min ago');
    assert.equal(ago(3 * HOUR), '3 h ago');
    assert.equal(ago(72 * HOUR), '3 days ago');
});
