// Unit tests for bookcase arrangements, themes and uploads. No database.
const test = require('node:test');
const assert = require('node:assert/strict');
const { ShelfError } = require('../lib/tracker/shelves');
const { DEFAULT_THEME, cleanTheme, cleanItems, arrange, cleanLooks, imageType } = require('../lib/tracker/bookcase');

test('cleanTheme keeps known values and defaults the rest', () => {
    assert.deepEqual(cleanTheme({ wood: 'oak', wall: '#AABBCC', view: 'covers', paper: 'brick', light: 'night' }),
        { wood: 'oak', wall: '#AABBCC', view: 'covers', paper: 'brick', light: 'night' });
    assert.deepEqual(cleanTheme({ wood: 'glass', wall: 'red;}', view: 1 }), DEFAULT_THEME);
    assert.deepEqual(cleanTheme(), DEFAULT_THEME);
});

test('cleanTheme keeps your own look beside the theme in use', () => {
    const own = { wood: 'oak', wall: '#bb5c5d', paper: 'leaves' };
    assert.deepEqual(cleanTheme({ own: { ...own, extra: 1 } }).own, own);
    assert.equal('own' in cleanTheme({ own: { ...own, wall: 'red' } }), false);
});

test('cleanItems drops unknown items and repeated books', () => {
    assert.deepEqual(
        cleanItems([{ book: 1, o: 'lean' }, { decor: 'plant' }, { book: 1 }, { book: 2, o: 'upside-down' },
            { decor: 'dragon' }, { book: '3' }, null]),
        [{ book: 1, o: 'lean' }, { decor: 'plant' }, { book: 2, o: 'upright' }]
    );
    assert.throws(() => cleanItems('nope'), ShelfError);
    assert.throws(() => cleanItems(new Array(2001).fill({ decor: 'plant' })), ShelfError);
});

test('a switched-off light is remembered, and only lights can be switched off', () => {
    assert.deepEqual(cleanItems([{ decor: 'lamp', o: 'off' }, { decor: 'plant', o: 'off' }, { decor: 'candle', o: 'on' }]),
        [{ decor: 'lamp', o: 'off' }, { decor: 'plant' }, { decor: 'candle' }]);
    assert.deepEqual(arrange([{ book_id: null, decor: 'lantern', orientation: 'off' }], []), [{ decor: 'lantern', o: 'off' }]);
});

test('the reading trophy is a decoration that cannot be switched off', () => {
    assert.deepEqual(cleanItems([{ decor: 'trophy' }, { decor: 'trophy', o: 'off' }]), [{ decor: 'trophy' }, { decor: 'trophy' }]);
});

test('a window remembers its weather, and the tree its lights', () => {
    assert.deepEqual(cleanItems([{ decor: 'window', o: 'snow' }, { decor: 'window', o: 'hail' }, { decor: 'tree', o: 'off' }, { decor: 'stockings', o: 'off' }]),
        [{ decor: 'window', o: 'snow' }, { decor: 'window' }, { decor: 'tree', o: 'off' }, { decor: 'stockings' }]);
});

test('arrange keeps the saved order, drops books that left and appends new ones', () => {
    const saved = [
        { book_id: 3, decor: null, orientation: 'pile' },
        { book_id: null, decor: 'candle', orientation: 'upright' },
        { book_id: 9, decor: null, orientation: 'lean' },
        { book_id: 1, decor: null, orientation: 'face' }
    ];
    assert.deepEqual(arrange(saved, [1, 2, 3]),
        [{ book: 3, o: 'pile' }, { decor: 'candle' }, { book: 1, o: 'face' }, { book: 2, o: 'upright' }]);
});

test('cleanLooks accepts only a hex colour and a sensible shape', () => {
    const good = { id: 1, colour: '#102030', aspect: 1.5 };
    assert.deepEqual(cleanLooks([good, { id: 2, colour: 'blue', aspect: 1.5 }, { id: 3, colour: '#102030', aspect: 9 }]), [good]);
});

test('imageType recognises pictures by content, not by name', () => {
    const pad = (bytes) => Buffer.concat([Buffer.from(bytes), Buffer.alloc(12)]);
    assert.equal(imageType(pad([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
    assert.equal(imageType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'image/png');
    assert.equal(imageType(Buffer.from('RIFF0000WEBPVP8 ')), 'image/webp');
    assert.equal(imageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), null);
    assert.equal(imageType('text'), null);
});

test('the ink drawing is a valid wood, and the new decorations can be saved', () => {
    const { WOODS, DECOR } = require('../lib/tracker/bookcase');
    assert.ok(WOODS.includes('ink'));
    for (const type of ['flowers', 'jar', 'pens']) assert.ok(DECOR.includes(type), type);
    assert.equal(cleanTheme({ wood: 'ink', wall: '#fdfcf8', paper: 'plain' }).wood, 'ink');
});

test('the to-read shelf is shown as Want to read', () => {
    const { shelfLabel } = require('../lib/tracker/shelves');
    assert.equal(shelfLabel('to-read'), 'Want to read');
    assert.equal(shelfLabel('tbr'), 'tbr');
});
