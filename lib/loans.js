// Books lent out that need attention: overdue, or due within the next few days
const SOON = 3;

const dayNumber = (iso) => Math.floor(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000);

// `loans` are {title, lentTo, due} (due is YYYY-MM-DD or empty); `today` is YYYY-MM-DD
function reminders(loans, today) {
    return loans.filter((l) => l.due && /^\d{4}-\d{2}-\d{2}$/.test(l.due)).map((l) => {
        const left = dayNumber(l.due) - dayNumber(today);
        return { ...l, left, overdue: left < 0 };
    }).filter((l) => l.left <= SOON).sort((a, b) => a.left - b.left).map((l) => ({
        title: l.title,
        lentTo: l.lentTo,
        overdue: l.overdue,
        text: l.left < 0 ? `${-l.left} ${l.left === -1 ? 'day' : 'days'} overdue`
            : l.left === 0 ? 'due today' : l.left === 1 ? 'due tomorrow' : `due in ${l.left} days`
    }));
}

module.exports = { SOON, reminders };
