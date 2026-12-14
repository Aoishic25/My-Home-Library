// Unit tests for when the automatic sync runs. No database or network.
const test = require('node:test');
const assert = require('node:assert/strict');
const { STALE_MS, autoSync } = require('../lib/tracker/autosync');

function fakeStore(profile) {
    const settings = { goodreads_profile: profile };
    return {
        books: 'a',
        setting: async (name) => settings[name] || '',
        saveSetting: async (name, value) => { settings[name] = value; },
        async snapshot() { return this.books; }
    };
}

test('autoSync does nothing until a profile has been saved', async () => {
    let runs = 0;
    assert.equal(await autoSync(fakeStore(''), async () => { runs++; }), false);
    assert.equal(runs, 0);
});

test('autoSync reports changes, then waits before syncing again', async () => {
    const store = fakeStore('123');
    let runs = 0;
    const sync = async (profile) => { assert.equal(profile, '123'); runs++; store.books += 'b'; };
    const start = 1_000_000_000_000;

    assert.equal(await autoSync(store, sync, start), true);
    assert.equal(await autoSync(store, sync, start + STALE_MS - 1), false);
    assert.equal(runs, 1);
    assert.equal(await autoSync(store, sync, start + STALE_MS), true);
    assert.equal(runs, 2);
});

test('autoSync reports no change, and does not retry a failed sync at once', async () => {
    const store = fakeStore('123');
    assert.equal(await autoSync(store, async () => {}, STALE_MS), false);
    await assert.rejects(autoSync(store, async () => { throw new Error('down'); }, STALE_MS * 2));
    assert.equal(await autoSync(store, async () => { throw new Error('again'); }, STALE_MS * 2 + 1), false);
});
