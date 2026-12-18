// Makes the decorations move like real things. Every movement is drawn frame by frame from waves
// that never line up again, and each decoration starts at its own point, so nothing moves in step
// or visibly repeats.
(function () {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');

    // smooth wandering between -1 and 1: three slow waves with unrelated speeds
    const drift = (t, seed) => (Math.sin(t + seed) + Math.sin(t * 0.43 + seed * 2.3) * 0.7 + Math.sin(t * 2.17 + seed * 5.1) * 0.3) / 2;
    // wind: mostly a breath of air, now and then a gust
    const wind = (t) => 0.55 + 0.45 * drift(t * 0.21, 4) + Math.max(0, drift(t * 0.13, 9)) ** 2 * 2.2;
    const set = (node, name, value) => { node.style[name] = value; };
    const all = (node, selector) => [...node.querySelectorAll(selector)];
    const f = (n) => n.toFixed(2);

    // ---- what each decoration is made of, found once ----
    const parts = new WeakMap();
    function partsOf(node) {
        let p = parts.get(node);
        if (p) return p;
        p = {
            seed: Math.random() * 100,
            flames: all(node, '.flame'),
            groups: all(node, '.leaf, .vine'),
            // each ivy leaf also turns a little on its own stem
            leaves: node.classList.contains('is-ivy') ? all(node, 'svg g[transform^="translate"]').map((n) => [n, n.getAttribute('transform')]) : [],
            steam: all(node, '.steam path'),
            breathe: all(node, '.breathe'),
            tail: node.querySelector('.nap-tail'),
            head: node.querySelector('.cat-head'),
            swirls: all(node, '.swirl path'),
            sparks: node.classList.contains('is-orb') ? all(node, 'svg g[fill="#fff"]:not(.swirl) circle') : [],
            core: node.querySelector('circle[fill="url(#orb-core)"]'),
            blink: node.querySelector('.blink'),
            nextBlink: 0,
            body: node.querySelector('svg'),
            sandTop: node.querySelector('.sand-top'),
            sandBottom: node.querySelector('.sand-bottom'),
            land: node.querySelector('.land'),
            spun: 0, speed: 0,
            clouds: all(node, '.clouds ellipse'),
            stars: all(node, '.stars circle'),
            flakes: all(node, '.flake'),
            bulbs: all(node, '.tree-bulb'),
            treeStar: node.querySelector('.tree-star'),
            stockings: all(node, '.stock'),
            trophy: node.querySelector('.trophy-star'),
            second: node.querySelector('.second'),
            legs: all(node, '.pose-walk .leg'),
            trunk: node.querySelector('.trunk'),
            walkHead: node.querySelector('.walk-head'),
            trunkPaths: ['fur', 'belly', 'stripes'].map((c) => [c, node.querySelector(`.trunk .${c}`)]),
            haunch: node.querySelector('.haunch'),
            tails: all(node, '.tail').map(tailOf),
            sitHead: node.querySelector('.sit-head'),
            sitEyes: node.querySelector('.sit-eyes'),
            chest: node.querySelector('.chest'),
            ears: all(node, '.ear').map((e) => ({ e, at: 0 })),
            look: { x: 0, tilt: 0, toX: 0, toTilt: 0, next: 0, blink: 0 },
            steps: 0, was: null,
            kicked: -9
        };
        parts.set(node, p);
        return p;
    }

    function move(node, t, dt) {
        const p = partsOf(node);
        const s = p.seed;
        const gust = wind(t);
        const kick = t - p.kicked; // seconds since it was last tapped

        // a flame leans and stretches with the draught, and the glow on the wall follows it
        p.flames.forEach((flame, i) => {
            const flick = drift(t * 9, s + i) * 0.5 + drift(t * 23, s * 3) * 0.25 + drift(t * 2.3, s) * 0.25;
            const lean = drift(t * 3.1, s + 7) * 4 + Math.max(0, drift(t * 0.7, s)) * 3;
            set(flame, 'transform', `skewX(${f(lean)}deg) scale(${f(1 - flick * 0.07)}, ${f(1 + flick * 0.16)})`);
            set(flame, 'opacity', f(0.93 + flick * 0.07));
            node.style.setProperty('--flick', f(0.82 + flick * 0.3));
        });
        if (node.classList.contains('is-lamp') || node.classList.contains('is-orb')) node.style.setProperty('--flick', f(0.85 + drift(t * 0.9, s) * 0.15));

        p.groups.forEach((g, i) => set(g, 'rotate', `${f(drift(t * (0.8 + i * 0.09), s + i * 1.7) * 3.2 * gust)}deg`));
        p.leaves.forEach(([leaf, base], i) => leaf.setAttribute('transform', `${base} rotate(${f(drift(t * 1.9, s + i * 2.9) * 5 * gust)})`));

        // steam curls upwards, thinning as it rises
        p.steam.forEach((path, i) => {
            const x = i ? 34 : 20;
            let d = '';
            for (let k = 0; k <= 10; k++) {
                const rise = k / 10;
                const sway = Math.sin(rise * 5.5 - t * 2.1 + i * 2 + s) * (1 + rise * 4.5) + drift(t * 0.8, s + i) * rise * 5;
                d += `${k ? 'L' : 'M'}${f(x + sway)} ${f(25 - rise * 25)}`;
            }
            path.setAttribute('d', d);
            set(path, 'opacity', f(0.55 + drift(t * 1.3, s + i * 4) * 0.4));
        });

        // the sleeping cat breathes in faster than she breathes out, and her tail tip stirs
        const lung = (t / 4.2 + s) % 1;
        const full = lung < 0.4 ? (1 - Math.cos(Math.PI * lung / 0.4)) / 2 : (1 + Math.cos(Math.PI * (lung - 0.4) / 0.6)) / 2;
        const asleep = !/awake|strolling|settling/.test(node.className);
        p.breathe.forEach((b) => set(b, 'scale', `${f(1 + full * 0.012)} ${f(1 + full * 0.045)}`));
        if (p.head) set(p.head, 'translate', asleep ? `0 ${f(-full * 0.9)}px` : '');
        if (p.tail) set(p.tail, 'rotate', `${f(asleep ? Math.max(0, drift(t * 0.9, s)) ** 3 * Math.sin(t * 9) * 9 : 0)}deg`);

        // the mist inside the crystal ball turns at an uneven pace; a tap stirs it
        const stir = Math.exp(-Math.max(0, kick)) * 260;
        p.swirls.forEach((w, i) => set(w, 'rotate', `${f(t * (i ? -23 : 31) + drift(t * 0.5, s + i) * 40 - (i ? -stir : stir))}deg`));
        p.sparks.forEach((c, i) => set(c, 'opacity', f(Math.max(0, drift(t * 2.4, s + i * 3.7)) * 1.6)));
        if (p.core) set(p.core, 'scale', f(1 + drift(t * 1.1, s) * 0.09 + Math.exp(-Math.max(0, kick) * 2) * 0.3));

        // the owl blinks when it feels like it, sometimes twice
        if (p.blink) {
            if (!p.nextBlink) p.nextBlink = t + 1 + Math.random() * 3;
            const since = t - p.nextBlink;
            const shut = since > 0 && since < 0.22 ? Math.sin(Math.PI * since / 0.22) : 0;
            set(p.blink, 'scale', `1 ${f(1 - shut * 0.92)}`);
            if (since >= 0.22) p.nextBlink = t + (Math.random() < 0.25 ? 0.12 : 2 + Math.random() * 5);
            set(p.body, 'scale', `1 ${f(1 + Math.sin(t * 1.7 + s) * 0.008)}`);
        }

        // the sand runs down for a minute, then the glass fills again
        if (p.sandTop) {
            const run = (t + s) % 62;
            const left = run < 60 ? 1 - run / 60 : (1 - Math.cos(Math.PI * (run - 60) / 2)) / 2;
            set(p.sandTop, 'scale', `1 ${f(0.03 + left * 0.97)}`);
            set(p.sandBottom, 'scale', `1 ${f(0.03 + (1 - left) * 0.97)}`);
        }

        // the globe turns slowly; a tap gives it a spin that runs down
        if (p.land) {
            p.speed += (2.5 - p.speed) * Math.min(1, dt * 0.9);
            p.spun = (p.spun + p.speed * dt) % 54;
            set(p.land, 'translate', `${f(-p.spun)}px 0`);
        }

        p.clouds.forEach((c, i) => set(c, 'translate', `${f(Math.sin(t * 0.09 + (i < 3 ? 0 : 2.6) + s) * 11)}px 0`));
        p.stars.forEach((c, i) => set(c, 'opacity', f(0.65 + drift(t * 1.8, s + i * 5) * 0.45)));
        p.flakes.forEach((c, i) => set(c, 'transform', `translateX(${f(drift(t * 1.4, i * 3) * 5)}px)`));
        p.bulbs.forEach((b, i) => set(b, 'opacity', f(0.65 + 0.35 * Math.sin(t * (1.6 + (i % 5) * 0.37) + i * 2.1))));
        if (p.treeStar) set(p.treeStar, 'opacity', f(0.85 + drift(t * 1.5, s) * 0.2));
        p.stockings.forEach((g, i) => set(g, 'rotate',
            `${f(drift(t * (1.1 + i * 0.13), s + i * 2) * 2.4 * gust + Math.sin(t * 5 + i) * 9 * Math.exp(-Math.max(0, kick - i * 0.08) * 1.3))}deg`));
        if (p.trophy) {
            set(p.trophy, 'rotate', `${f(drift(t * 0.8, s) * 14)}deg`);
            set(p.trophy, 'scale', f(1 + drift(t * 2.2, s) * 0.14));
        }
        if (p.second) p.second.setAttribute('transform', `rotate(${f((Date.now() / 1000 % 60) * 6)} 35 39)`);
    }

    // A tail is a chain: the wave starts at the root and runs out to the tip, which moves most
    function tailOf(group) {
        const paths = [...group.querySelectorAll('path')];
        const length = paths[0] ? paths[0].getTotalLength() : 0;
        const points = Array.from({ length: 37 }, (_, i) => paths[0].getPointAtLength(length * i / 36));
        paths.forEach((p) => p.setAttribute('stroke-linejoin', 'round'));
        return { group, paths, points };
    }

    function wave(tail, t, seed, speed, size) {
        const { points, paths } = tail;
        const moved = points.map((p, i) => {
            const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
            const dx = b.x - a.x, dy = b.y - a.y, long = Math.hypot(dx, dy) || 1;
            const reach = (i / (points.length - 1)) ** 1.6;
            const push = size * reach * (Math.sin(t * speed - i * 0.14 + seed) + 0.35 * drift(t * 1.7, seed + i * 0.075));
            return `${f(p.x - dy / long * push)} ${f(p.y + dx / long * push)}`;
        });
        const d = `M${moved.join('L')}`;
        paths[0].setAttribute('d', d);
        paths[1].setAttribute('d', d);
        paths[2].setAttribute('d', `M${moved.slice(28).join('L')}`); // the dark tip
    }

    // What a cat does while she is up: looks at something, eyes first and head after, blinks
    // slowly, flicks an ear, and curls her tail
    function cat(node, p, t, dt) {
        for (const ear of p.ears) {
            if (t > ear.at + 0.35) {
                if (Math.random() < dt * 0.22) ear.at = t;
                set(ear.e, 'rotate', '0deg');
                continue;
            }
            const flick = Math.sin((t - ear.at) / 0.35 * Math.PI * 2) * (1 - (t - ear.at) / 0.35);
            set(ear.e, 'rotate', `${f(flick * (ear.e.classList.contains('left') ? -16 : 16))}deg`);
        }
        const up = node.classList.contains('awake') || node.classList.contains('settling');
        const walking = node.classList.contains('strolling');
        if (!up && !walking) return;
        p.tails.forEach((tail) => wave(tail, t, p.seed, walking ? 4.2 : 2.3, walking ? 4 : 3 + Math.max(0, drift(t * 0.9, p.seed)) * 5));
        if (walking || !p.sitHead) return;
        const look = p.look;
        if (t > look.next) {
            look.toX = (Math.random() - 0.5) * 2;
            look.toTilt = Math.random() < 0.3 ? (Math.random() - 0.5) * 18 : (Math.random() - 0.5) * 5;
            look.next = t + 0.8 + Math.random() * 1.6;
        }
        const ease = 1 - Math.exp(-dt * 4);
        look.x += (look.toX - look.x) * ease;
        look.tilt += (look.toTilt - look.tilt) * ease;
        const breath = Math.sin(t * 2.6 + p.seed);
        set(p.sitHead, 'translate', `${f(look.x * 2.2)}px ${f(breath * 0.45)}px`);
        set(p.sitHead, 'rotate', `${f(look.tilt)}deg`);
        if (p.chest) set(p.chest, 'scale', `${f(1 + breath * 0.035)} ${f(1 + breath * 0.012)}`);
        if (p.sitEyes) {
            if (!look.blink) look.blink = t + 1 + Math.random() * 2;
            const since = t - look.blink;
            const shut = since > 0 && since < 0.55 ? Math.sin(Math.PI * since / 0.55) : 0; // a slow blink
            set(p.sitEyes, 'scale', `1 ${f(1 - shut * 0.92)}`);
            set(p.sitEyes, 'translate', `${f((look.toX - look.x) * 1.1)}px 0`);
            if (since >= 0.55) look.blink = t + 2 + Math.random() * 4;
        }
    }

    // Her legs go round as far as she has actually travelled, so her paws do not skate. Shoulders
    // and hips each rise as their leg passes under them, a quarter step apart, so the back rolls
    const smooth = (v) => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c); };

    // She gets up from sitting, hind end first, builds up speed with short steps, and at the other
    // end slows and lets her hindquarters down again
    function walk(node, p, box, t, dt) {
        if (!node.classList.contains('strolling')) {
            if (!node.classList.contains('settling')) p.was = null;
            return;
        }
        const at = [box.left + window.scrollX, box.top + window.scrollY];
        if (!p.was) {
            p.was = at;
            p.began = t;
            p.steps = 0.62; // a hind paw is the first to lift
            p.amp = p.gone = p.arrived = 0;
        }
        const units = Math.hypot(at[0] - p.was[0], at[1] - p.was[1]) * 108 / box.width; // the drawing is 108 wide
        p.was = at;
        const speed = dt ? units / dt : 0;
        p.gone += units;
        p.amp += (Math.min(1, speed / 35) - p.amp) * Math.min(1, dt * 9);
        // shorter steps come quicker, so a planted paw still stays where it is
        p.steps += Math.min(units / (window.CatGait.stride * Math.max(p.amp, 0.35)), 0.2);
        if (!p.arrived && p.gone > 4 && speed < 3) p.arrived = t;
        const up = smooth((t - p.began) / 0.75);
        const down = p.arrived ? smooth((t - p.arrived) / 0.55) : 0;
        pace(node, p, p.steps, p.amp, Math.max(1 - up, down));
    }

    // low is how far her hindquarters are let down: 1 as she leaves sitting, 0 when standing
    function pace(node, p, steps, amp = 1, low = 0) {
        const turn = steps * Math.PI * 4;
        const bobF = -Math.cos(turn + Math.PI * -0.32) * 1.7 * amp;
        const front = bobF - low * 2.5; // chest up, rump down, as in a sit
        const hips = -Math.cos(turn - Math.PI * 1.32) * 1.5 * amp + low * 17;
        for (const leg of p.legs) {
            const name = leg.classList[1];
            const { d, paw } = window.CatGait.gait(steps, name, name[1] === 'f' ? front : hips, amp);
            leg.querySelectorAll('.bone').forEach((bone) => bone.setAttribute('d', d));
            leg.querySelector('.paw').setAttribute('transform', paw);
        }
        const body = window.CatGait.torso(front, hips);
        p.trunkPaths.forEach(([part, path]) => path.setAttribute('d', body[part]));
        set(p.haunch, 'translate', `0 ${f(hips)}px`);
        p.tails.forEach((tail) => set(tail.group, 'translate', tail.group.closest('.pose-walk') ? `0 ${f(hips)}px` : ''));
        // a cat holds her head level; it only nods a little, forward with each front step
        set(p.walkHead, 'translate', `${f(Math.sin(turn - 1.4) * 0.7 * amp)}px ${f(bobF * 0.35 - low * 4)}px`);
        set(p.walkHead, 'rotate', `${f(Math.sin(turn - 1.9) * 1.6 * amp - low * 4)}deg`);
    }
    window.CatGait.pace = (node, steps, amp, low) => pace(node, partsOf(node), steps, amp, low);

    // A tap makes a decoration rock and settle, like something with weight
    document.addEventListener('click', (event) => {
        const node = event.target.closest && event.target.closest('.decor');
        if (!node || still.matches) return;
        const p = partsOf(node);
        p.kicked = performance.now() / 1000;
        if (p.land) p.speed = 140;
        if (node.classList.contains('is-cat')) return;
        const rock = [0, -5, 3.6, -2.2, 1.2, -0.5, 0].map((deg, i) => ({ rotate: `${deg}deg`, scale: i === 1 ? '1.04 0.94' : '1 1' }));
        node.querySelector('svg').animate(rock, { duration: 900, easing: 'ease-in-out', composite: 'replace' });
    }, true);

    let before = 0;
    function frame(now) {
        const t = now / 1000;
        const dt = Math.min(0.1, t - before);
        before = t;
        if (!still.matches) {
            for (const node of document.querySelectorAll('.decor')) {
                const box = node.getBoundingClientRect();
                if (box.bottom > -60 && box.top < window.innerHeight + 60) { // only what you can see
                    move(node, t, dt);
                    if (node.classList.contains('is-cat')) {
                        cat(node, partsOf(node), t, dt);
                        walk(node, partsOf(node), box, t, dt);
                    }
                }
            }
        }
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
})();
