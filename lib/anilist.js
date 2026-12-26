// Your Planning and current lists on AniList (anilist.co). AniList's public interface gives them for a public
// profile; only the username is sent.
const URL = 'https://graphql.anilist.co';
const QUERY = `query ($user: String, $type: MediaType, $status: [MediaListStatus]) {
    MediaListCollection(userName: $user, type: $type, status_in: $status) {
        lists { entries { progress media { id title { english romaji } format episodes chapters volumes } } }
    }
}`;
const FRESH_FOR = 10 * 60 * 1000;

class AniListError extends Error {}

const cleanUser = (value) => {
    // a name, or the address of the profile page
    const name = String(value || '').trim().replace(/^https?:\/\/(www\.)?anilist\.co\/user\//i, '').split('/')[0];
    return /^[A-Za-z0-9_]{2,30}$/.test(name) ? name : '';
};

async function fetchList(user, type, status, get) {
    let res;
    try {
        res = await get(URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'MyHomeLibrary' },
            body: JSON.stringify({ query: QUERY, variables: { user, type, status } }),
            signal: AbortSignal.timeout(10000)
        });
    } catch {
        throw new AniListError('AniList could not be reached. Try again in a moment.');
    }
    if (res.status === 404) throw new AniListError(`AniList has no user called “${user}”, or the profile is private.`);
    if (!res.ok) throw new AniListError('AniList did not answer. Try again in a moment.');
    const lists = (((await res.json()).data || {}).MediaListCollection || {}).lists || [];
    const seen = new Map(); // an entry can be on a custom list as well as on Planning
    for (const list of lists) for (const entry of list.entries || []) if (entry.media) seen.set(entry.media.id, { ...entry.media, progress: entry.progress || 0 });
    return [...seen.values()];
}

function createAniList(get = fetch, now = Date.now) {
    const kept = {};
    async function lists(name, user, status) {
        const old = kept[name];
        if (old && old.user === user && now() - old.at < FRESH_FOR) return old.lists;
        const [anime, manga] = await Promise.all([fetchList(user, 'ANIME', status, get), fetchList(user, 'MANGA', status, get)]);
        kept[name] = { user, at: now(), lists: { anime, manga } };
        return kept[name].lists;
    }
    return {
        planning: (user) => lists('planning', user, ['PLANNING']),
        // what you are watching and reading, or going through again
        current: (user) => lists('current', user, ['CURRENT', 'REPEATING'])
    };
}

module.exports = { AniListError, cleanUser, createAniList };
