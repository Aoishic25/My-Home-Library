// The genres of the reading mosaic. A book's genre is the Goodreads shelf you put it on (a shelf
// named like a genre), or one you pick by hand. Nothing is guessed.
const GENRES = ['Romance', 'Thriller', 'Horror', 'Fantasy', 'Realism', 'Contemporary', 'Historical', 'Sci Fi', 'Memoir', 'True Crime', 'Poetry', 'Fiction', 'Other'];

// Shelf names (as Goodreads writes them) that mean each genre
const SHELVES = {
    romance: 'Romance', thriller: 'Thriller', thrillers: 'Thriller', mystery: 'Thriller', 'mystery-thriller': 'Thriller', suspense: 'Thriller',
    horror: 'Horror', fantasy: 'Fantasy', 'epic-fantasy': 'Fantasy', 'high-fantasy': 'Fantasy', 'urban-fantasy': 'Fantasy', realism: 'Realism',
    contemporary: 'Contemporary', 'contemporary-fiction': 'Contemporary', literary: 'Contemporary', 'literary-fiction': 'Contemporary',
    historical: 'Historical', 'historical-fiction': 'Historical', 'sci-fi': 'Sci Fi', scifi: 'Sci Fi', 'science-fiction': 'Sci Fi',
    memoir: 'Memoir', memoirs: 'Memoir', autobiography: 'Memoir', biography: 'Memoir', 'true-crime': 'True Crime', poetry: 'Poetry', poems: 'Poetry', fiction: 'Fiction', other: 'Other'
};

// The genre for a book from the names of the shelves it is on; the first shelf that names one wins
function shelfGenre(shelves = []) {
    for (const name of shelves) {
        const genre = SHELVES[String(name).trim().toLowerCase().replace(/[\s_]+/g, '-')];
        if (genre) return genre;
    }
    return null;
}

module.exports = { GENRES, SHELVES, shelfGenre };
