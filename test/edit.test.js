const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const { createEditRouter } = require('../lib/tracker/edit');

test('status, stars, a finish date and a cover of your own can be set after a book is added', async (t) => {
    const calls = [];
    const books = { 1: { id: 1, status: 'read', started: '2020-05-01' }, 2: { id: 2, status: 'to-read' } };
    const store = {
        editable: async (id) => books[id] || null,
        setFinished: async (id, day) => calls.push(['date', id, day]),
        goodreadsShelves: async () => ({ statuses: ['tbr'] }),
        setChoice: async (id, status, rating) => calls.push(['choice', id, status, rating]),
        saveCover: async (id, type) => calls.push(['cover', id, type]),
        deleteCover: async (id) => calls.push(['original', id])
    };
    const app = express();
    app.use(express.json());
    app.use(createEditRouter(store));
    const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    t.after(() => server.close());
    const send = async (method, path, body, type = 'application/json') => (await fetch(`http://127.0.0.1:${server.address().port}${path}`,
        { method, headers: { 'content-type': type }, body })).status;
    const date = (id, finished) => send('PUT', `/books/${id}/finished`, JSON.stringify({ finished }));

    const choose = (status, rating) => send('PUT', '/books/2/choice', JSON.stringify({ status, rating }));
    assert.equal(await choose('tbr', 4), 200);
    for (const [status, rating] of [['sold', 3], ['read', 6], ['read', '5'], ['read', 1.5]]) assert.equal(await choose(status, rating), 400, `${status} ${rating}`);
    assert.equal(await date(1, '2020-06-01'), 200);
    assert.equal(await date(1, ''), 200);
    for (const [id, day] of [[1, '2020-04-01'], [1, '2999-01-01'], [2, '2020-06-01'], [9, '2020-06-01']]) assert.equal(await date(id, day), 400, `${id} ${day}`);
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1]);
    assert.equal(await send('PUT', '/books/1/cover', jpeg, 'image/jpeg'), 200);
    assert.equal(await send('PUT', '/books/1/cover', 'not a picture', 'image/jpeg'), 400);
    assert.equal(await send('DELETE', '/books/1/cover'), 200);
    assert.deepEqual(calls, [['choice', 2, 'tbr', 4], ['date', 1, '2020-06-01'], ['date', 1, null], ['cover', 1, 'image/jpeg'], ['original', 1]]);
});
