// Dates follow the time zone of the device you are using: each page notes it in a cookie, and the
// app takes it up. It is remembered, for the syncs and backups that happen with no page open.
const { readCookie } = require('./auth');

const SHAPE = /^[A-Za-z]+(\/[A-Za-z0-9_+-]+)*$/;

function validZone(zone) {
    if (typeof zone !== 'string' || zone.length > 60 || !SHAPE.test(zone)) return false;
    try {
        new Intl.DateTimeFormat('en', { timeZone: zone });
        return true;
    } catch {
        return false;
    }
}

function createTimeZone(store, env = process.env) {
    let current = '';

    function use(zone) {
        current = zone;
        env.TZ = zone; // Node reads it again for every date from here on
    }

    async function restore() {
        const saved = await store.setting('time_zone');
        if (!current && validZone(saved)) use(saved);
    }

    async function follow(req, res, next) {
        const zone = readCookie(req.headers.cookie, 'tz');
        if (zone && zone !== current && validZone(zone)) {
            use(zone);
            await store.saveSetting('time_zone', zone).catch((err) => console.error('Could not remember the time zone:', err.message));
        }
        next();
    }

    return { follow, restore };
}

module.exports = { createTimeZone, validZone };
