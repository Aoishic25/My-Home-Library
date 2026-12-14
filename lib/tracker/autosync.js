// Syncs with Goodreads when a tracker page is opened, if it hasn't been tried lately
const STALE_MS = 3 * 60 * 60 * 1000;
const TRIED = 'goodreads_tried_at';

// Returns whether the sync changed anything
async function autoSync(store, sync, now = Date.now()) {
    const profile = await store.setting('goodreads_profile');
    if (!profile || now - Number(await store.setting(TRIED)) < STALE_MS) return false;

    // Saved first, so a failing sync isn't repeated on every page view
    await store.saveSetting(TRIED, String(now));
    const before = await store.snapshot();
    await sync(profile);
    return before !== await store.snapshot();
}

module.exports = { STALE_MS, TRIED, autoSync };
