const test = require('node:test');
const assert = require('node:assert/strict');
const { reminders } = require('../lib/loans');

test('lent books that are overdue or due within three days are reminded, most urgent first', () => {
    const out = reminders([
        { title: 'Far', lentTo: 'A', due: '2026-12-30' },
        { title: 'Soon', lentTo: 'B', due: '2026-12-18' },
        { title: 'Late', lentTo: 'C', due: '2026-12-14' },
        { title: 'Today', lentTo: 'D', due: '2026-12-16' },
        { title: 'Tomorrow', lentTo: 'E', due: '2026-12-17' },
        { title: 'Yesterday', lentTo: 'F', due: '2026-12-15' }
    ], '2026-12-16');
    assert.deepEqual(out.map((l) => [l.title, l.text, l.overdue]), [
        ['Late', '2 days overdue', true], ['Yesterday', '1 day overdue', true], ['Today', 'due today', false],
        ['Tomorrow', 'due tomorrow', false], ['Soon', 'due in 2 days', false]
    ]);
});

test('books lent without a due date, or with an unreadable one, are not nagged about; months and years roll over', () => {
    assert.deepEqual(reminders([{ title: 'x', lentTo: 'y', due: '' }, { title: 'x', lentTo: 'y', due: null }, { title: 'x', lentTo: 'y', due: 'soon' }], '2026-12-16'), []);
    assert.equal(reminders([{ title: 'x', lentTo: 'y', due: '2027-01-01' }], '2026-12-30')[0].text, 'due in 2 days');
});
