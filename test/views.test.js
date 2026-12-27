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
