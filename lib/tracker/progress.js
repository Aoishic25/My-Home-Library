// How far through a book you are, and when you are likely to finish it
const day = (iso) => Math.floor(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000);
const addDays = (iso, n) => new Date((day(iso) + n) * 86400000).toISOString().slice(0, 10);

// A page number typed by someone: whole, 0 or more, and no more than 99999; anything else is "none"
function cleanPage(value) {
    const page = Math.floor(Number(value));
    return Number.isFinite(page) && page > 0 ? Math.min(page, 99999) : 0;
}

// `p` is {page, startPage, started} (dates are YYYY-MM-DD); `pages` is the book's length or null.
// The pace is the pages read since you first logged a page, per day, so it needs two different days.
function describe(p, pages, today) {
    const page = pages ? Math.min(p.page, pages) : p.page;
    const percent = pages ? Math.min(100, Math.round(page / pages * 100)) : null;
    const days = day(today) - day(p.started);
    const perDay = days >= 1 && page > p.startPage ? (page - p.startPage) / days : null;
    const left = pages ? pages - page : null;
    const finish = perDay && left > 0 ? addDays(today, Math.ceil(left / perDay)) : null;
    const done = !!pages && page >= pages;
    const parts = [pages ? `Page ${page} of ${pages} (${percent}%)` : `Page ${page}`];
    if (done) parts.push('finished: mark it as read');
    else if (finish) parts.push(`about ${Math.round(perDay)} pages a day, finishing around ${finish}`);
    return { page, pages: pages || null, percent, perDay: perDay ? Math.round(perDay * 10) / 10 : null, finish, done, text: parts.join(' · ') };
}

module.exports = { addDays, cleanPage, describe };
