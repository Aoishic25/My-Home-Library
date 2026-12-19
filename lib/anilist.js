// Your Planning lists on AniList (anilist.co). AniList's public interface gives them for a public
// profile; only the username is sent.
const URL = 'https://graphql.anilist.co';
const QUERY = `query ($user: String, $type: MediaType) {
    MediaListCollection(userName: $user, type: $type, status: PLANNING) {
        lists { entries { media { id title { english romaji } format episodes chapters volumes } } }
    }
}`;
const FRESH_FOR = 10 * 60 * 1000;

class AniListError extends Error {}

const cleanUser = (value) => {
    // a name, or the address of the profile page
    const name = String(value || '').trim().replace(/^https?:\/\/(www\.)?anilist\.co\/user\//i, '').split('/')[0];
    return /^[A-Za-z0-9_]{2,30}$/.test(name) ? name : '';
};

async function fetchList(user, type, get) {
    let res;
    try {
        res = await get(URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'MyHomeLibrary' },
            body: JSON.stringify({ query: QUERY, variables: { user, type } }),
            signal: AbortSignal.timeout(10000)
        });
    } catch {
        throw new AniListError('AniList could not be reached. Try again in a moment.');
    }
    if (res.status === 404) throw new AniListError(`AniList has no user called “${user}”, or the profile is private.`);
    if (!res.ok) throw new AniListError('AniList did not answer. Try again in a moment.');
    const lists = (((await res.json()).data || {}).MediaListCollection || {}).lists || [];
    const seen = new Map(); // an entry can be on a custom list as well as on Planning
    for (const list of lists) for (const entry of list.entries || []) if (entry.media) seen.set(entry.media.id, entry.media);
    return [...seen.values()];
}

function createAniList(get = fetch, now = Date.now) {
    let kept = null;
    return {
        async planning(user) {
            if (kept && kept.user === user && now() - kept.at < FRESH_FOR) return kept.lists;
            const [anime, manga] = await Promise.all([fetchList(user, 'ANIME', get), fetchList(user, 'MANGA', get)]);
            kept = { user, at: now(), lists: { anime, manga } };
            return kept.lists;
        }
    };
}

module.exports = { AniListError, cleanUser, createAniList };
