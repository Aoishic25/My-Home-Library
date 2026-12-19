// Saves a copy of every database by itself, keeps the newest few, and checks each copy is whole.
//
// The files are the same ones backup.cmd makes, so restore.cmd puts either kind back.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const NAME = /^library-\d{4}-\d{2}-\d{2}-\d{6}\.sql$/; // other files in the folder are never touched
const DATABASES = ['shelf', 'collection', 'names', 'writer', 'tracker'];
const CHECK_EVERY = 30 * 60 * 1000;

const pad = (n) => String(n).padStart(2, '0');
const stamp = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;

// Feeds a dump file to the database server, as restore.cmd does
function mysqlload(config, file) {
    const args = ['-h', config.host, '-P', String(config.port || 3306), '-u', config.user, '--skip-ssl'];
    const attempt = (program, rest) => new Promise((resolve, reject) => {
        const child = spawn(program, args, { env: { ...process.env, MYSQL_PWD: config.password } });
        let errors = '';
        child.stderr.on('data', (chunk) => { errors += chunk; });
        child.on('error', (err) => (err.code === 'ENOENT' && rest.length
            ? attempt(rest[0], rest.slice(1)).then(resolve, reject)
            : reject(new Error(`could not run ${program}: ${err.message}`))));
        child.on('spawn', () => fs.createReadStream(file).on('error', reject).pipe(child.stdin));
        child.stdin.on('error', () => {});
        child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(errors.trim().split('\n').pop() || `${program} stopped with code ${code}`))));
    });
    return attempt('mariadb', ['mysql']);
}

// Writes the dump of every database to a stream. The Docker image has mariadb-dump; a computer
// that has only MySQL has mysqldump
function mysqldump(config, out) {
    const args = ['-h', config.host, '-P', String(config.port || 3306), '-u', config.user, '--skip-ssl',
        '--databases', ...DATABASES, '--add-drop-database', '--routines', '--triggers', '--single-transaction', '--hex-blob'];
    const attempt = (program, rest) => new Promise((resolve, reject) => {
        const child = spawn(program, args, { env: { ...process.env, MYSQL_PWD: config.password } });
        let errors = '';
        child.stderr.on('data', (chunk) => { errors += chunk; });
        child.on('error', (err) => (err.code === 'ENOENT' && rest.length
            ? attempt(rest[0], rest.slice(1)).then(resolve, reject)
            : reject(new Error(`could not run ${program}: ${err.message}`))));
        child.on('spawn', () => child.stdout.pipe(out, { end: false }));
        out.on('error', reject);
        child.on('close', (code) => (code === 0 ? out.end(resolve) : reject(new Error(errors.trim().split('\n').pop() || `${program} stopped with code ${code}`))));
    });
    return attempt('mariadb-dump', ['mysqldump']);
}

// A finished dump ends with a line saying so
function isWhole(file) {
    const size = fs.statSync(file).size;
    if (size < 200) return false;
    const fd = fs.openSync(file, 'r');
    try {
        const tail = Buffer.alloc(Math.min(size, 400));
        fs.readSync(fd, tail, 0, tail.length, size - tail.length);
        return tail.toString('utf8').includes('Dump completed');
    } finally {
        fs.closeSync(fd);
    }
}

function createBackups({ dir, config, dump = mysqldump, load = mysqlload, keep = 14, everyHours = 20, now = () => new Date() }) {
    let running = null;
    const state = { lastTried: null, lastError: '' };

    const list = () => {
        if (!fs.existsSync(dir)) return [];
        return fs.readdirSync(dir).filter((name) => NAME.test(name)).map((name) => {
            const info = fs.statSync(path.join(dir, name));
            return { name, size: info.size, time: info.mtime };
        }).sort((a, b) => b.time - a.time || (a.name < b.name ? 1 : -1));
    };

    function prune() {
        for (const old of list().slice(keep)) fs.unlinkSync(path.join(dir, old.name));
    }

    async function make() {
        fs.mkdirSync(dir, { recursive: true });
        const file = path.join(dir, `library-${stamp(now())}.sql`);
        const part = `${file}.part`;
        try {
            await dump(config, fs.createWriteStream(part));
            if (!isWhole(part)) throw new Error('the backup came out incomplete, so it was thrown away');
            fs.renameSync(part, file);
        } catch (err) {
            fs.rmSync(part, { force: true });
            throw err;
        }
        prune();
        return path.basename(file);
    }

    // One at a time: asking while one is running waits for that one
    function create() {
        if (!running) {
            state.lastTried = now();
            running = make().then((name) => { state.lastError = ''; return name; }, (err) => { state.lastError = err.message; throw err; })
                .finally(() => { running = null; });
        }
        return running;
    }

    // Puts a backup back. A fresh copy of what is there now is saved first, so a mistake can be undone.
    async function restore(name) {
        if (!NAME.test(name)) throw new Error('That is not one of the saved backups.');
        const file = path.join(dir, name);
        if (!fs.existsSync(file) || !isWhole(file)) throw new Error('That backup is missing or incomplete, so nothing was changed.');
        // the safety copy may make the oldest backup fall off the end of the list, so work from a copy
        const copy = `${file}.restoring`;
        fs.copyFileSync(file, copy);
        try {
            const safety = await create();
            await load(config, copy);
            return safety;
        } finally {
            fs.rmSync(copy, { force: true });
        }
    }

    async function ensureRecent() {
        const newest = list()[0];
        if (newest && now() - newest.time < everyHours * 3600 * 1000) return null;
        try {
            return await create();
        } catch (err) {
            console.log('Automatic backup failed:', err.message);
            return null;
        }
    }

    // Checks soon after the app starts, then twice an hour: this catches up after the computer was off
    function start() {
        setTimeout(ensureRecent, 45 * 1000).unref();
        setInterval(ensureRecent, CHECK_EVERY).unref();
    }

    return { list, create, restore, ensureRecent, start, state, isRunning: () => Boolean(running), dir };
}

module.exports = { NAME, DATABASES, createBackups, isWhole, mysqlload, stamp };
