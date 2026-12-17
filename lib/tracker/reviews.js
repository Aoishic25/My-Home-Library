// Your Goodreads reviews. The export file holds them whole; the sync only sees how each one starts.

// Goodreads writes a review with a little HTML in it: line breaks, italics, links
function plainReview(html, decode) {
    const text = String(html || '').replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]*>/g, '');
    return decode(text).replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').slice(0, 60000);
}

const letters = (text) => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

// Whether `partial` (cut off, ending "...") is the start of the whole review we already hold.
// If it is not, the review has been rewritten since and the new opening replaces it.
function startsWith(whole, partial) {
    const start = letters(String(partial || '').replace(/(\.\.\.|…)\s*$/, ''));
    // the cut can fall inside an "&amp;" or the like, so the last few letters are not compared
    return !!start && letters(whole).startsWith(start.slice(0, Math.max(1, start.length - 4)));
}

// Where to rate or review a book on Goodreads. Books added by barcode are searched for.
function goodreadsLink(book) {
    const id = String(book.goodreads_id || '');
    if (/^\d+$/.test(id)) return `https://www.goodreads.com/book/show/${id}`;
    return `https://www.goodreads.com/search?q=${encodeURIComponent(book.isbn || `${book.title} ${book.author}`)}`;
}

module.exports = { goodreadsLink, plainReview, startsWith };
