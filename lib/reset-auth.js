// Run inside the app container (reset-password.cmd does this): forgets the site password,
// so the next person to open the site chooses a new one.
const mysql = require('mysql2/promise');

(async () => {
    const db = await mysql.createConnection({
        host: process.env.DATABASE_HOST,
        port: process.env.DATABASE_PORT ? Number(process.env.DATABASE_PORT) : 3306,
        user: process.env.DATABASE_USER,
        password: process.env.DATABASE_PASSWORD
    });
    const [result] = await db.query("DELETE FROM tracker.settings WHERE name IN ('auth_hash', 'auth_secret')");
    await db.end();
    console.log(result.affectedRows ? 'The password is forgotten. Open the site to choose a new one.' : 'No password was set.');
})().catch((err) => {
    console.error('Could not reset the password:', err.message);
    process.exit(1);
});
