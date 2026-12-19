// Things added with no connection wait here, on this phone, and are sent when it is back online.
// Included on the home page and the quick add page, so either one empties it.
(function () {
    const KEY = 'mhl-outbox';
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (err) { return []; } };
    const write = (items) => { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (err) { /* storage full or off: nothing can wait */ } };
    let sending = false;

    async function send(item) {
        const res = await fetch('/share/add', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) });
        const reply = await res.json().catch(() => ({}));
        return { ok: res.ok, error: reply.error, where: reply.where, status: res.status };
    }

    // Sends what is waiting, oldest first. Returns what was added and what was turned down.
    async function flush() {
        const result = { added: [], refused: [] };
        if (sending || !read().length) return result;
        sending = true;
        try {
            for (const item of read()) {
                let reply;
                try { reply = await send(item); } catch (err) { break; } // still offline: keep the rest
                if (reply.status === 401) break; // signed out: keep it for after sign-in
                write(read().filter((x) => x.at !== item.at));
                (reply.ok ? result.added : result.refused).push({ item, reply });
            }
        } finally {
            sending = false;
        }
        window.dispatchEvent(new CustomEvent('outbox', { detail: result }));
        return result;
    }

    window.Outbox = {
        list: read,
        // Adds now if it can; otherwise keeps it. Returns { sent: true, where } or { sent: false }
        async add(entry) {
            const item = { ...entry, at: Date.now() + Math.random() };
            try {
                const reply = await send(item);
                if (!reply.ok) throw Object.assign(new Error(reply.error || 'That did not work.'), { refused: true });
                return { sent: true, where: reply.where };
            } catch (err) {
                if (err.refused) throw err;
                write([...read(), item]);
                return { sent: false };
            }
        },
        flush
    };

    window.addEventListener('online', flush);
    if (navigator.onLine) setTimeout(flush, 1500);
})();
