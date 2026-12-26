// What the home page shows at a glance: what you are reading, how the year's goal is going, your
// reading streak. Plain functions over data already read from the database.
const { describe } = require('./tracker/progress');
const { goalProgress } = require('./tracker/reading');

const DAY = 86400000;
const iso = (ms) => new Date(ms).toLocaleDateString('en-CA');

// Days in a row, up to today, with a finished book or a timed session. A streak is not broken
// until a whole day has passed, so not having read yet today does not end it.
function streak(sessions, books, now = Date.now()) {
    const days = new Set([...sessions.map((s) => s.day), ...books.map((b) => b.dateRead).filter(Boolean)]);
    const doneToday = days.has(iso(now));
    let length = 0;
    while (days.has(iso(now - ((doneToday ? 0 : 1) + length) * DAY))) length++;
    return { length, doneToday };
}

function goalLine(books, target, now = new Date()) {
    if (!target) return null;
    const goal = goalProgress(books, target, now);
    const pace = goal.done ? 'goal reached!' : goal.pace === 'ahead' ? `${goal.by} ahead of pace` : goal.pace === 'behind' ? `${goal.by} behind pace` : 'right on pace';
    return { text: `${goal.read} of ${goal.target} books in ${goal.year}`, pace, fraction: goal.fraction };
}

function buildDashboard({ reading, books, sessions, target, health, now = new Date() }) {
    const today = iso(now.getTime());
    const run = streak(sessions, books, now.getTime());
    return {
        reading: reading.slice(0, 3).map((b) => {
            const info = b.page ? describe(b, b.pages, today) : null; // null: no page logged yet
            return { id: b.id, title: b.title, author: b.author, cover: b.cover, pages: b.pages || null, page: info ? info.page : null,
                percent: info ? info.percent : null, canFinish: !b.pages || !!(info && info.done), text: info ? info.text.split(' · ')[0] : 'No page logged yet' };
        }),
        goal: goalLine(books, target, now),
        // the last few you finished, newest first, to stand on the home page's little shelf
        recent: books.filter((b) => b.dateRead).sort((a, b) => b.dateRead.localeCompare(a.dateRead)).slice(0, 6)
            .map((b) => ({ title: b.title, cover: b.cover })),
        streak: run.length >= 2 ? { text: `${run.length}-day reading streak`, nudge: run.doneToday ? '' : 'read today to keep it going' } : null,
        health
    };
}

module.exports = { buildDashboard, goalLine, streak };
