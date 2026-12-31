const test = require('node:test');
const assert = require('node:assert');
const { createTimeZone, validZone } = require('../lib/timezone');

test('only real time zone names are accepted', () => {
    for (const good of ['Asia/Singapore', 'Asia/Dubai', 'America/Argentina/Buenos_Aires', 'UTC']) assert.equal(validZone(good), true, good);
    for (const bad of ['', 'Mars/Base', '../etc', 'Asia/Dubai; x=1', undefined]) assert.equal(validZone(bad), false, String(bad));
});

test('dates move to the zone of the device, and it is remembered', async (t) => {
    const before = process.env.TZ;
    t.after(() => { if (before === undefined) delete process.env.TZ; else process.env.TZ = before; });
    const saved = {};
    const zone = createTimeZone({ setting: async (n) => saved[n] || '', saveSetting: async (n, v) => { saved[n] = v; } });
    const visit = (cookie) => zone.follow({ headers: { cookie } }, {}, () => {});
    const newYearsEve = new Date('2026-12-31T19:00:00Z');
    const day = () => newYearsEve.toLocaleDateString('en-CA');

    await visit('tz=Asia/Singapore');
    assert.equal(day(), '2027-01-01');
    await visit('a=1; tz=America/New_York');
    assert.equal(day(), '2026-12-31');
    await visit('tz=Nowhere/Land');
    assert.deepEqual([process.env.TZ, saved.time_zone], ['America/New_York', 'America/New_York']);

    saved.time_zone = 'Asia/Dubai';
    const restarted = createTimeZone({ setting: async (n) => saved[n] });
    await restarted.restore();
    assert.equal(process.env.TZ, 'Asia/Dubai');
});
