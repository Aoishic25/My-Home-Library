// The genres of the reading mosaic: the ones Goodreads lists on its Genres page (leaving out
// "Ebooks", which is a format). A book's genre is the one you pick, your Goodreads shelf named like
// a genre, or Hardcover's reader-voted genre. Nothing is guessed.
const GENRES = ['Art', 'Biography', 'Business', "Children's", 'Christian', 'Classics', 'Comics', 'Cookbooks', 'Fantasy', 'Fiction',
    'Graphic Novels', 'Historical Fiction', 'History', 'Horror', 'Memoir', 'Music', 'Mystery', 'Nonfiction', 'Poetry', 'Psychology',
    'Romance', 'Science', 'Science Fiction', 'Self Help', 'Sports', 'Thriller', 'Travel', 'Young Adult',
    'Adventure', 'Contemporary', 'Crime', 'Dystopian', 'Fairy Tales', 'Greek Mythology', 'Humor', 'Literary Fiction', 'Magical Realism',
    'Mythology', 'Paranormal', 'Philosophy', 'Plays', 'Religion', 'Retellings', 'Romantasy', 'Short Stories', 'Spirituality', 'True Crime', 'War',
    'Indian Literature'];

const slug = (name) => String(name).trim().toLowerCase().replace(/['’]/g, '').replace(/[\s_]+/g, '-');

// Shelf names (as Goodreads writes them) that mean each genre: the genre's own name, and a few common others
const SHELVES = {
    ...Object.fromEntries(GENRES.map((genre) => [slug(genre), genre])),
    childrens: "Children's", 'children-s': "Children's", 'childrens-books': "Children's", 'graphic-novel': 'Graphic Novels', manga: 'Comics',
    cookbook: 'Cookbooks', 'historical-fiction': 'Historical Fiction', historical: 'Historical Fiction', 'non-fiction': 'Nonfiction',
    memoirs: 'Memoir', autobiography: 'Memoir', poems: 'Poetry', 'sci-fi': 'Science Fiction', scifi: 'Science Fiction',
    'self-help': 'Self Help', dystopia: 'Dystopian', retelling: 'Retellings', humour: 'Humor', thrillers: 'Thriller', ya: 'Young Adult', classic: 'Classics'
};

// The genre for a book from the names of the shelves it is on; the first shelf that names one wins
function shelfGenre(shelves = []) {
    for (const name of shelves) {
        const genre = SHELVES[slug(name)];
        if (genre) return genre;
    }
    return null;
}

module.exports = { GENRES, SHELVES, shelfGenre };
