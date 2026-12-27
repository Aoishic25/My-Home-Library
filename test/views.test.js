const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// On a phone, 'localhost' is the phone, so pages must not name it
test('no page or browser script links to localhost', () => {
    for (const folder of ['views', 'scripts']) {
        const dir = path.join(__dirname, '..', folder);
        for (const name of fs.readdirSync(dir, { recursive: true })) {
            if (fs.statSync(path.join(dir, name)).isDirectory()) continue;
            assert.doesNotMatch(fs.readFileSync(path.join(dir, name), 'utf8'), /localhost|127\.0\.0\.1/, `${folder}/${name}`);
        }
    }
});

// A typo in a template only shows when the page is opened, so read them all here
test('every page template can be read', () => {
    const Handlebars = require('handlebars');
    const views = path.join(__dirname, '..', 'views');
    for (const name of fs.readdirSync(views, { recursive: true })) {
        if (name.endsWith('.hbs')) assert.doesNotThrow(() => Handlebars.precompile(fs.readFileSync(path.join(views, name), 'utf8')), name);
    }
});
