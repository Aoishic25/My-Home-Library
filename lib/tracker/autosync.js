// Syncs with Goodreads by itself: every few minutes while the app runs, and when a tracker page
// is opened or returned to. Goodreads cannot tell us when something changes, so we have to ask.
const STALE_MS = 60 * 1000;
const EVERY_MS = 2 * 60 * 1000;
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

module.exports = { EVERY_MS, STALE_MS, TRIED, autoSync };
