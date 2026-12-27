// Plain names for the database's tables and columns. Anything not listed (a table you made yourself
// in phpMyAdmin) just loses its underscores and gets a capital.
const NAMES = {
    shelf: 'My shelves', collection: 'Watch, read and play', names: 'Dictionary',
    ancientegypt: 'Ancient Egypt', arabianfantasy: 'Arabian fantasy', asianfantasy: 'Asian fantasy', childhoodreads: 'Childhood reads',
    indiabooks: 'Indian books', mythsretold: 'Myths retold', penguinbooks: 'Penguin books', singlenovel: 'Single novels', videogames: 'Video games',
    bname: 'Title', japanese: 'Japanese title', num_of_books: 'Number of books', num_of_movies: 'Number of movies',
    num_of_games: 'Number of games', year_running: 'Years'
};

function label(name) {
    const key = String(name).toLowerCase();
    if (Object.hasOwn(NAMES, key)) return NAMES[key];
    if (key.endsWith('_writer')) return 'Writer';
    const words = String(name).replace(/_/g, ' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
}

module.exports = { label };
