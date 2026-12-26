const test = require('node:test');
const assert = require('node:assert/strict');
const { askHardcover, nextInSeries, parseSeries, spellings } = require('../lib/tracker/series');

test('the series and number come from the title', () => {
    assert.deepEqual(parseSeries('Stone of Farewell (Memory, Sorrow & Thorn, #2)'), { title: 'Stone of Farewell', series: 'Memory, Sorrow & Thorn', number: 2 });
    assert.equal(parseSeries('Children of Virtue (Legacy of Orisha #2)').number, 2);
    assert.equal(parseSeries('Circe'), null);
    assert.equal(parseSeries('Feluda, Vol. 2 (Feluda #17-35)'), null);
    assert.ok(spellings(['Memory, Sorrow & Thorn']).includes('Memory, Sorrow, and Thorn'));
});

test('a book you own is next; a series you are part way through is left out', async () => {
    const book = (id, title, status, dateRead = null) => ({ id, title, author: 'A Writer', status, dateRead });
    const asked = [];
    const out = await nextInSeries([
        book(1, 'One (Saga, #1)', 'read', '2026-01-01'), book(2, 'Two (Saga, #2)', 'to-read'),
        book(3, 'Alpha (Other, #1)', 'read', '2026-02-01'),
        book(4, 'Red (Third, #1)', 'read', '2026-03-01'), book(5, 'Blue (Third, #2)', 'currently-reading')
    ], async (q) => { asked.push(q.names[0]); return 'Beta'; });
    assert.deepEqual(asked, ['Other']);
    assert.deepEqual(out.map((e) => [e.series, e.next, e.mine]), [['Other', 'Beta', false], ['Saga', 'Two', true]]);
});

test('Hardcover: the same author only, and a second half is not a new book', async () => {
    const get = (series) => async () => ({ ok: true, json: async () => ({ data: { series } }) });
    const q = { names: ['Saga'], number: 3, author: 'Tad Williams', title: 'To Green Angel Tower' };
    const entry = (name, ...titles) => ({ author: { name }, book_series: titles.map((title) => ({ book: { title } })) });
    assert.equal(await askHardcover(q, 't', get([entry('Tad Williams', 'To Green Angel Tower: Part II')])), null);
    assert.equal(await askHardcover(q, 't', get([entry('Tad Williams', 'The Next One by Tad Williams')])), 'The Next One');
    assert.equal(await askHardcover(q, 't', get([entry('Someone Else', 'Wrong')])), undefined);
    assert.equal(await askHardcover(q, '', get([])), undefined);
    assert.equal(await askHardcover(q, 't', get([entry('Tad Williams', 'Гаррі Поттер і прокляте дитя')])), null);
    const potter = { names: ['Harry Potter'], number: 7, author: 'J.K. Rowling', title: 'Harry Potter and the Deathly Hallows' };
    assert.equal(await askHardcover(potter, 't', get([entry('J.K. Rowling', 'Harry Potter y el legado maldito')])), null);
});
