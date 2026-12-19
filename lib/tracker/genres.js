// Which of twelve genres a book belongs to, worked out from the subjects a book catalogue gives it
const GENRES = ['Romance', 'Thriller', 'Horror', 'Fantasy', 'Realism', 'Contemporary', 'Historical', 'Sci Fi', 'Memoir', 'True Crime', 'Poetry', 'Other'];

// The first rule that matches wins, so the specific ones come first
const RULES = [
    ['True Crime', /true crime/],
    ['Horror', /horror|gothic|ghost|supernatural/],
    ['Poetry', /poetry|poems|verse/],
    ['Memoir', /biograph|memoir|autobiograph/],
    ['Sci Fi', /science fiction|sci-fi|dystopi|space opera|cyberpunk/],
    ['Fantasy', /fantasy|magic|dragon|mythology|fairy|sword and sorcery|\bepic\b|\bquests?\b|wizard|sorcer|\belves\b|\belf\b/],
    ['Romance', /romance|love stories/],
    ['Thriller', /thriller|suspense|mystery|crime|detective|espionage/],
    ['Realism', /realis/],
    ['Historical', /histor|ancient|medieval|crusade|war\b/],
    ['Contemporary', /fiction|literary|coming of age|family life|contemporary/]
];

// `categories` is a list of subjects like ["Fiction", "Epic fantasy"]; returns a genre, or null if none was given
function guessGenre(categories) {
    const text = (categories || []).join(' / ').toLowerCase();
    if (!text.trim()) return null;
    const found = RULES.find(([, pattern]) => pattern.test(text));
    return found ? found[0] : 'Other';
}

// Asks Open Library about one ISBN, and nothing else. Returns the book's subjects, [] if the book
// is unknown, or null if the lookup could not be made (so it is tried again later).
async function fetchCategories(isbn, fetchFn = fetch) {
    if (!/^\d{9}[\dX]$|^\d{13}$/.test(String(isbn))) return [];
    try {
        const res = await fetchFn(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`, { signal: AbortSignal.timeout(10000) });
        if (!res.ok) return null;
        const book = Object.values(await res.json())[0];
        return ((book && book.subjects) || []).map((subject) => subject.name).filter(Boolean);
    } catch {
        return null;
    }
}

module.exports = { GENRES, fetchCategories, guessGenre };
