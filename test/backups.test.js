// The automatic backups: timing, tidying and checking, using a fake dump and a temporary folder.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createBackups, NAME } = require('../lib/backups');

const DONE = '-- Dump completed on 2026-12-18\n';
const goodDump = async (config, out) => { out.end(`-- fake\n${'x'.repeat(300)}\n${DONE}`); await new Promise((r) => out.on('finish', r)); };
const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mhl-backups-'));

test('a backup is saved with the same name backup.cmd uses, and checked', async () => {
    const dir = folder();
    const backups = createBackups({ dir, dump: goodDump, now: () => new Date(2026, 11, 18, 9, 5, 7) });
    const name = await backups.create();
    assert.equal(name, 'library-2026-12-18-090507.sql');
    assert.match(name, NAME);
    assert.equal(backups.list().length, 1);
    assert.equal(fs.readdirSync(dir).filter((f) => f.endsWith('.part')).length, 0);
});

test('an incomplete dump is thrown away and the error is kept', async () => {
    const dir = folder();
    const cut = async (config, out) => { out.end('x'.repeat(500)); await new Promise((r) => out.on('finish', r)); };
    const backups = createBackups({ dir, dump: cut });
    await assert.rejects(backups.create(), /incomplete/);
    assert.deepEqual(fs.readdirSync(dir), []);
    assert.match(backups.state.lastError, /incomplete/);
});

test('a failing dump leaves nothing behind and the next try can succeed', async () => {
    const dir = folder();
    let works = false;
    const backups = createBackups({ dir, dump: (c, out) => (works ? goodDump(c, out) : Promise.reject(new Error('no connection'))) });
    await assert.rejects(backups.create(), /no connection/);
    assert.equal(backups.list().length, 0);
    works = true;
    await backups.create();
    assert.equal(backups.state.lastError, '');
});

test('only the newest few are kept, and files that are not backups are left alone', async () => {
    const dir = folder();
    fs.writeFileSync(path.join(dir, 'library-before-sync-removals-2026-12-17-100651.sql'), 'keep me');
    fs.writeFileSync(path.join(dir, 'notes.txt'), 'keep me too');
    let minute = 0;
    const next = (c, out) => { minute++; return goodDump(c, out); }; // the clock moves on once the name is chosen
    const backups = createBackups({ dir, dump: next, keep: 3, now: () => new Date(2026, 11, 18, 9, minute, 0) });
    for (let i = 0; i < 5; i++) await backups.create();
    assert.deepEqual(backups.list().map((b) => b.name).sort(), ['library-2026-12-18-090200.sql', 'library-2026-12-18-090300.sql', 'library-2026-12-18-090400.sql']);
    assert.ok(fs.existsSync(path.join(dir, 'library-before-sync-removals-2026-12-17-100651.sql')));
    assert.ok(fs.existsSync(path.join(dir, 'notes.txt')));
});

test('ensureRecent saves one only when the newest is old enough', async () => {
    const dir = folder();
    let clock = new Date(2026, 11, 18, 9, 0, 0);
    const backups = createBackups({ dir, dump: goodDump, now: () => clock });
    assert.ok(await backups.ensureRecent()); // none yet
    clock = new Date(2026, 11, 18, 20, 0, 0);
    fs.utimesSync(path.join(dir, backups.list()[0].name), clock, clock); // made 0 hours ago
    assert.equal(await backups.ensureRecent(), null);
    clock = new Date(2026, 11, 19, 20, 0, 0); // a day later
    assert.ok(await backups.ensureRecent());
    assert.equal(backups.list().length, 2);
});

test('ensureRecent does not throw when the dump fails', async () => {
    const backups = createBackups({ dir: folder(), dump: () => Promise.reject(new Error('down')) });
    assert.equal(await backups.ensureRecent(), null);
    assert.equal(backups.state.lastError, 'down');
});

test('two requests at once make one backup', async () => {
    let runs = 0;
    const slow = async (c, out) => { runs++; await new Promise((r) => setTimeout(r, 20)); return goodDump(c, out); };
    const backups = createBackups({ dir: folder(), dump: slow });
    const [a, b] = await Promise.all([backups.create(), backups.create()]);
    assert.equal(a, b);
    assert.equal(runs, 1);
});

test('restoring saves a safety copy first, then loads the chosen backup, even the oldest', async () => {
    const dir = folder();
    let clock = 0;
    const loaded = [];
    const load = async (config, file) => loaded.push({ file: path.basename(file), text: fs.readFileSync(file, 'utf8').slice(0, 6) });
    const backups = createBackups({ dir, dump: goodDump, load, keep: 2, now: () => new Date(2026, 11, 18, 9, 0, clock++) });
    const oldest = await backups.create();
    await backups.create();
    const safety = await backups.restore(oldest);
    assert.equal(loaded.length, 1);
    assert.equal(loaded[0].text, '-- fak');
    assert.match(safety, NAME);
    assert.ok(!backups.list().some((b) => b.name === oldest), 'the oldest was pruned by the safety copy');
    assert.equal(fs.readdirSync(dir).filter((f) => f.endsWith('.restoring')).length, 0);
});

test('restore refuses other files and incomplete backups, and changes nothing', async () => {
    const dir = folder();
    let loads = 0;
    const backups = createBackups({ dir, dump: goodDump, load: async () => { loads++; } });
    fs.writeFileSync(path.join(dir, 'library-2026-01-01-000000.sql'), 'x'.repeat(500));
    fs.writeFileSync(path.join(dir, 'notes.sql'), DONE);
    await assert.rejects(() => backups.restore('../app.js'), /not one of/);
    await assert.rejects(() => backups.restore('notes.sql'), /not one of/);
    await assert.rejects(() => backups.restore('library-2026-01-01-000000.sql'), /incomplete/);
    await assert.rejects(() => backups.restore('library-2030-01-01-000000.sql'), /missing/);
    assert.equal(loads, 0);
    assert.equal(backups.list().length, 1, 'no safety copy was made for a refused restore');
});
