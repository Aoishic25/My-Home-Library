// "My 2026 in books": a picture of the year's reading to save and share. It is drawn on a
// canvas from the numbers on the page, so it contains no covers and nothing is sent anywhere.
(function () {
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    // What the picture says, worked out from the year's summary (the data behind My Reading)
    function facts(data) {
        const busiest = data.months.reduce((best, m, i) => (m.books > data.months[best].books ? i : best), 0);
        const top = [...data.read].sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
        return {
            year: data.year,
            books: data.count,
            pages: data.pages,
            rating: data.rating,
            busiest: data.count ? { name: FULL[busiest], books: data.months[busiest].books } : null,
            top: top && top.rating ? { title: top.title, author: top.author, rating: top.rating } : null,
            longest: data.longest ? { title: data.longest.title, pages: data.longest.pages } : null,
            author: data.authors[0] && data.authors[0].count > 1 ? data.authors[0] : null,
            goal: data.goal ? { target: data.goal, done: data.count >= data.goal } : null,
            months: data.months.map((m) => m.books)
        };
    }

    function fit(ctx, text, width) {
        if (ctx.measureText(text).width <= width) return text;
        let cut = text.length;
        while (cut > 1 && ctx.measureText(`${text.slice(0, cut)}…`).width > width) cut--;
        return `${text.slice(0, cut).trim()}…`;
    }

    function draw(canvas, data) {
        const f = facts(data);
        const W = 1080;
        const H = 1350;
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        const serif = 'Georgia, "Times New Roman", serif';
        const sans = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';

        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#3a2f55');
        sky.addColorStop(1, '#1b1830');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(255, 210, 122, 0.07)';
        for (let i = 0; i < 70; i++) { // a few stars, in places that do not change between pictures
            ctx.beginPath();
            ctx.arc((i * 337) % W, (i * 211) % 520, 1 + (i % 3), 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd27a';
        ctx.font = `600 34px ${sans}`;
        ctx.fillText('MY YEAR IN BOOKS', W / 2, 120);
        ctx.fillStyle = '#fff3d6';
        ctx.font = `700 190px ${serif}`;
        ctx.fillText(String(f.year), W / 2, 300);

        // the big numbers
        const tiles = [[String(f.books), f.books === 1 ? 'book' : 'books'], [f.pages.toLocaleString('en'), 'pages'], [f.rating ? f.rating.toFixed(1) : '–', 'average rating']];
        tiles.forEach(([value, label], i) => {
            const x = 190 + i * 350;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
            ctx.beginPath();
            ctx.roundRect(x - 150, 360, 300, 190, 22);
            ctx.fill();
            ctx.fillStyle = '#ffd27a';
            ctx.font = `700 84px ${serif}`;
            ctx.fillText(value, x, 462);
            ctx.fillStyle = '#d8cfee';
            ctx.font = `28px ${sans}`;
            ctx.fillText(label, x, 515);
        });

        // books per month
        const top = Math.max(1, ...f.months);
        const base = 880;
        f.months.forEach((n, i) => {
            const x = 100 + i * 77;
            const h = n ? Math.max(14, 240 * n / top) : 5;
            ctx.fillStyle = n === top && n > 0 ? '#ffd27a' : n ? '#c79f3a' : 'rgba(255, 255, 255, 0.18)';
            ctx.beginPath();
            ctx.roundRect(x, base - h, 52, h, 8);
            ctx.fill();
            ctx.fillStyle = '#d8cfee';
            ctx.font = `22px ${sans}`;
            ctx.fillText(MONTHS[i], x + 26, base + 34);
            if (n) { ctx.fillStyle = '#fff3d6'; ctx.fillText(String(n), x + 26, base - h - 12); }
        });

        // the highlights
        const lines = [];
        if (f.busiest) lines.push(['Busiest month', `${f.busiest.name}: ${f.busiest.books} ${f.busiest.books === 1 ? 'book' : 'books'}`]);
        if (f.top) lines.push(['Top rated', `${'★'.repeat(f.top.rating)} ${f.top.title}`]);
        if (f.longest) lines.push(['Longest', `${f.longest.title} (${f.longest.pages} pages)`]);
        if (f.author) lines.push(['Most read author', `${f.author.name} (${f.author.count} books)`]);
        if (f.goal) lines.push(['Reading goal', f.goal.done ? `Reached: ${f.books} of ${f.goal.target} books` : `${f.books} of ${f.goal.target} books`]);
        ctx.textAlign = 'left';
        lines.slice(0, 5).forEach(([label, text], i) => {
            const y = 1010 + i * 52;
            ctx.fillStyle = '#ffd27a';
            ctx.font = `600 22px ${sans}`;
            ctx.fillText(label.toUpperCase(), 100, y);
            ctx.fillStyle = '#fff3d6';
            ctx.font = `28px ${sans}`;
            ctx.fillText(fit(ctx, text, 560), 400, y);
        });

        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(216, 207, 238, 0.6)';
        ctx.font = `24px ${sans}`;
        ctx.fillText('My Home Library', W / 2, H - 50);
        return f;
    }

    const api = { facts, draw };
    if (typeof module !== 'undefined') module.exports = api;
    else window.WrapUp = api;
})();
