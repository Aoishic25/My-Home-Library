// The shelf decorations: line art, given light, shade and a shadow to stand in.
// `box` is the drawing's own coordinates; `w` and `h` are its size beside the books.
window.Decor = (() => {
    // one lobed ivy leaf with its veins, hanging from 0,0
    const GREENS = ['#2f5c33', '#417a40', '#5a9450', '#76aa5c'];
    const leaf = (x, y, turn, size, shade) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.round(turn)}) scale(${size.toFixed(2)})">`
        + `<path d="M0 1C-2-1-6-1-7 2C-7 4-6 5-8 7C-6 8-4 8-4 9C-3 11-1 12 0 15C1 12 3 11 4 9C4 8 6 8 8 7C6 5 7 4 7 2C6-1 2-1 0 1Z" fill="${GREENS[shade]}"/>`
        + '<path d="M0 1V11M0 6L-4 4M0 6L4 4" stroke="#c4dca6" stroke-opacity=".28" stroke-width=".4" fill="none"/></g>';

    // a runner along a curve, its leaves turned out to either side and smaller towards the tip
    function runner(curve, count, late) {
        const [a, b, c, d] = curve;
        const at = (t, i) => (1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i];
        const leaves = Array.from({ length: count }, (_, n) => {
            const t = (n + 0.7) / count;
            const side = n % 2 ? 1 : -1;
            return leaf(at(t, 0), at(t, 1), side * (48 + (n * 23) % 34), 0.72 - t * 0.3, 1 + (n * 2) % 3);
        }).join('');
        return `<g class="vine${late ? ' late' : ''}"><path d="M${a}C${b} ${c} ${d}" fill="none" stroke="#4d6b33" stroke-width="1"/>${leaves}</g>`;
    }

    // leaves crowded over the pot: darker ones behind, lighter ones in front
    const crown = (count, rx, ry, cy, size, shade) => Array.from({ length: count }, (_, n) => {
        const angle = n * 2.39996; // the golden angle spreads them without rows
        const reach = Math.sqrt((n + 0.5) / count);
        return leaf(35 + Math.cos(angle) * reach * rx, cy + Math.sin(angle) * reach * ry - 5,
            Math.cos(angle) * 70 + (n * 37) % 40 - 20, size + (n % 3) * 0.08, shade + n % 2);
    }).join('');

    function trailingIvy() {
        return crown(13, 23, 14, 47, 0.9, 0)
            // a broad terracotta planter on a low foot
            + '<path d="M21 120C22 115 25 112 27 109H43C45 112 48 115 49 120Z" fill="#a95b36"/>'
            + '<path d="M14 65H56C57 89 50 107 43 111H27C20 107 13 89 14 65Z" fill="#c4734a"/>'
            + '<rect x="11" y="60" width="48" height="8" rx="3" fill="#d08256"/>'
            + '<path d="M16 80Q35 87 54 80M18 85Q35 92 52 85" stroke="#8f4a2c" stroke-width="1" fill="none"/>'
            + crown(10, 20, 9, 56, 0.76, 2)
            + runner([[18, 61], [1, 62], [13, 92], [7, 112]], 10)
            + runner([[52, 61], [70, 63], [57, 86], [64, 108]], 8, true)
            + runner([[29, 62], [23, 74], [35, 82], [28, 98]], 5, true);
    }

    // one broad pointed leaf on its stalk, growing from the soil at (31, 66)
    function blade(bx, by, tx, ty, wide, fill) {
        const dx = tx - bx, dy = ty - by, length = Math.hypot(dx, dy);
        const nx = (-dy / length) * wide, ny = (dx / length) * wide;
        const p = (along, out) => `${(bx + dx * along + nx * out).toFixed(1)} ${(by + dy * along + ny * out).toFixed(1)}`;
        const veins = [0.2, 0.4, 0.6].map((t) => `M${p(t, 0)}L${p(t + 0.18, 0.62)}M${p(t, 0)}L${p(t + 0.18, -0.62)}`).join('');
        return `<path d="M31 66Q31 ${by} ${bx} ${by}" stroke="#356b35" stroke-width="1.8" fill="none"/>`
            + `<path d="M${p(0, 0)}C${p(0.12, 1)} ${p(0.66, 0.9)} ${p(1, 0)}C${p(0.66, -0.9)} ${p(0.12, -1)} ${p(0, 0)}Z" fill="${fill}"/>`
            + `<path d="M${p(0, 0)}L${p(0.94, 0)}${veins}" stroke="#cfe8b8" stroke-opacity=".45" stroke-width=".6" fill="none"/>`;
    }

    const plant = () => '<path d="M14 70H48L44 103Q43 106 40 106H22Q19 106 18 103Z" fill="#bd6440"/>'
        + '<rect x="11" y="62" width="40" height="10" rx="2" fill="#cf7650"/>'
        + '<ellipse cx="31" cy="64.5" rx="18" ry="2.6" fill="#3d2a1c"/>'
        + `<g class="leaf">${blade(31, 44, 30, 3, 10, '#2f6b3c')}</g>`
        + `<g class="leaf late">${blade(24, 46, 4, 20, 9, '#3f8149')}${blade(23, 57, 2, 47, 7, '#2f6b3c')}</g>`
        + `<g class="leaf later">${blade(38, 46, 59, 19, 9, '#3f8149')}${blade(39, 57, 61, 49, 7, '#2f6b3c')}</g>`
        + `<g class="leaf">${blade(28, 52, 18, 17, 8, '#55995a')}${blade(35, 53, 47, 24, 8, '#4f9255')}</g>`
        + '<path d="M11 66H51V70Q51 72 49 72H13Q11 72 11 70Z" fill="#cf7650"/><path d="M12 67H50" stroke="#fff" stroke-opacity=".3"/>';

    // The cat is a brown tabby with a white chest, muzzle and paws, like the one at home, drawn in
    // flat shapes with no outlines. Poses: lying down asleep, stretching, sitting up and walking.
    // Only the first shows until a tap; style11.css plays the others.
    const FUR = '#9c7c5b', HAUNCH = '#8b6b4c', FAR = '#6f543d', DARK = '#3d2b22', WHITE = '#fbf7f0', SHADE = '#e3dacd', PINK = '#eea79d', EYE = '#cbc653';
    const shape = (d, fill, more = '') => `<path d="${d}" fill="${fill}"${more}/>`;
    const line = (d, colour, wide, more = '') => `<path d="${d}" stroke="${colour}" stroke-width="${wide}" stroke-linecap="round" fill="none"${more}/>`;
    const oval = (cx, cy, rx, ry, fill, more = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${more}/>`;

    const ears = shape('M13 35C11.500 27 12.500 17 15.500 14.500C20 15.500 26 21 28.500 26ZM47 35C48.500 27 47.500 17 44.500 14.500C40 15.500 34 21 31.500 26Z', FUR)
        + shape('M15.500 29C15 24 15.500 20 16.800 18.500C19 19.500 22.500 23 24 25.500ZM44.500 29C45 24 44.500 20 43.200 18.500C41 19.500 37.500 23 36 25.500Z', PINK);
    const catHead = (eyes, mouth = '') => ears
        + shape('M11.500 39C11.500 29 19 24 30 24C41 24 48.500 29 48.500 39C49 42.500 52 45 47 46.500C43.500 52 37.500 54.500 30 54.500C22.500 54.500 16.500 52 13 46.500C8 45 11 42.500 11.500 39Z', FUR)
        // tabby marks on the forehead and cheeks
        + shape('M30 24C32 27 31.200 31 30 33.500C28.800 31 28 27 30 24ZM23.500 25C26 27 26.500 30 26.500 32C24.500 30.500 23 28 23.500 25ZM36.500 25C34 27 33.500 30 33.500 32C35.500 30.500 37 28 36.500 25ZM11.400 37.500L19 40L11.600 40.800ZM12 43.500L18.500 43.800L13 46.500ZM48.600 37.500L41 40L48.400 40.800ZM48 43.500L41.500 43.800L47 46.500Z', DARK)
        + shape('M30 33.500C31.800 37 33 40 36.500 42C42.500 44.500 42.500 50.500 37 52.800C33 54.800 27 54.800 23 52.800C17.500 50.500 17.500 44.500 23.500 42C27 40 28.200 37 30 33.500Z', WHITE)
        + eyes
        + shape('M27.700 43.800Q30 42.800 32.300 43.800Q31.500 46.800 30 46.800Q28.500 46.800 27.700 43.800Z', PINK)
        + line('M30 46.800V48.300M30 48.300Q28.200 50.200 26.500 48.800M30 48.300Q31.800 50.200 33.500 48.800', '#8a6553', 0.8)
        + line('M22 46.500L5 44M22 49L6 50.500M38 46.500L55 44M38 49L54 50.500', '#fff', 0.45, ' stroke-opacity=".85"')
        + mouth;
    const lids = (d) => line(d, DARK, 1.4);
    const asleep = lids('M18.500 39.500Q22.500 43 26.500 39.500M33.500 39.500Q37.500 43 41.500 39.500');
    const squeezed = lids('M18.500 41Q22.500 37 26.500 41M33.500 41Q37.500 37 41.500 41');
    const eye = (x) => shape(`M${x - 4.8} 39.800Q${x} 33.400 ${x + 4.8} 39.800Q${x} 45.200 ${x - 4.8} 39.800Z`, EYE)
        + oval(x, 39.6, 1.7, 2.9, '#1d1209') + `<circle cx="${x - 1.1}" cy="38.300" r=".900" fill="#fff"/>`
        + line(`M${x - 5} 39.600Q${x} 33 ${x + 5} 39.600`, DARK, 1);
    const open = eye(22.5) + eye(37.5);
    const yawn = '<g class="yawn">' + shape('M25.500 47Q30 44.500 34.500 47Q35.500 56 30 57Q24.500 56 25.500 47Z', '#6e2a20')
        + oval(30, 54, 2.8, 2.2, '#e8847c') + shape('M26.800 47L27.800 49.800L29 46.300ZM31 46.300L32.200 49.800L33.200 47Z', '#fff') + '</g>';

    // a tail: one thick stroke, ringed, with a dark tip
    const tail = (d, tip, wide) => line(d, FUR, wide) + line(d, DARK, wide, ' stroke-dasharray="3.500 5" style="stroke-linecap:butt"') + line(tip, DARK, wide);
    const paw = (x, y, wide = 6.2) => oval(x, y, wide, 3.4, WHITE) + line(`M${x - 2} ${y + 0.5}v2.500M${x + 2} ${y + 0.5}v2.500`, SHADE, 0.8);
    const headShade = (x, y) => oval(x, y, 21, 13, DARK, ' opacity=".2"');

    const curled = () => '<g class="pose-curled"><g class="breathe">'
        + shape('M22 56C16 40 32 24 52 23.500C62 23 68 19 80 19C96 19 104 33 102 45C101 53 94 56.500 84 56.500H28Z', FUR)
        // stripes running down from her back
        + shape('M47 24C50 29 50 35 47 40C45 35 44 29 45 24.500ZM59 22.500C63 28 63 34 61 39C58 34 56 28 56 23ZM71 20C76 25 77 31 76 36C72 32 69 26 68 21Z', DARK)
        + shape('M30 56.500C34 45 50 44 60 51C66 49 72 52 74 56.500Z', WHITE)
        + shape('M70 56.500C66 41 79 30 91 33C102 38 103 52 92 56.500Z', HAUNCH)
        + shape('M86 32.500C88 37 87 41 84 44C83 39 83 35 84 32.500ZM97 37C96 42 93 45 89 46C90 42 93 38 95 35.500Z', DARK)
        + '</g>' + headShade(33, 44)
        + `<g class="cat-head"><g class="eyes-shut">${catHead(asleep)}</g><g class="eyes-open" display="none">${catHead(open)}</g></g>`
        + paw(19, 53.5, 7.5) + paw(40, 53.5, 7.5)
        + `<g class="nap-tail">${tail('M98 45C106 55 90 53.500 64 53', 'M70 53.200L64 53', 8)}</g></g>`;

    // front legs out along the shelf, rump and tail in the air
    const stretching = () => '<g class="pose-stretch" display="none">'
        + `<g class="tail">${tail('M90 18C102 14 104 0 96 -7C92 -11 86 -8 89 -3', 'M95 -8C91 -10 87 -7 89 -3', 7.5)}</g>`
        + line('M76 28C84 38 76 45 73 52', FAR, 8.5) + paw(72, 54, 5) + line('M42 45C34 52 26 54 18 54', FAR, 7)
        + shape('M22 44C28 32 46 37 58 26C68 14 80 6 91 13C100 21 98 36 90 42C82 46 76 40 68 43C58 47 50 56 34 56C24 56 18 50 22 44Z', FUR)
        + shape('M57 27.500C62 30 65 34 65 39C61 36 57 32 54 30ZM68 17.500C73 21 76 26 76 31C72 28 68 23 65 20ZM80 10.500C83 15 85 20 84 25C81 21 78 16 76 12Z', DARK)
        + shape('M30 55.800C46 55 58 45 70 42.500C64 50 52 57 38 56.500Z', WHITE)
        + line('M87 30C97 38 90 46 89 52', HAUNCH, 11) + paw(87, 54)
        + line('M38 48C30 53 22 54 14 54', FUR, 9) + line('M22 54H12', WHITE, 8.5) + paw(11, 54)
        + headShade(27, 40)
        + `<g transform="translate(-3 -5)">${catHead(squeezed, yawn)}</g></g>`;

    const sitting = () => '<g class="pose-sit" display="none">'
        + `<g class="tail">${tail('M70 52C88 56 99 46 95 34C93 28 87 29 88 34', 'M91 29.500C88.500 28.500 87 31 88 34', 8)}</g>`
        + shape('M38 56C28 50 32 34 40 24C44 18 46 12 54 12C62 12 64 18 68 24C76 34 80 50 70 56Z', FUR)
        + oval(39, 45, 10, 11.5, HAUNCH) + oval(69, 45, 10, 11.5, HAUNCH)
        + shape('M29.500 40L40 42.500L30 45ZM30 49L39 49.500L32 52.500ZM78.500 40L68 42.500L78 45ZM78 49L69 49.500L76 52.500ZM39 27L47 30L38 32ZM69 27L61 30L70 32Z', DARK)
        + shape('M54 14C64 18 67 30 64 40L62 55H46L44 40C41 30 44 18 54 14Z', WHITE)
        + line('M54 36V54', SHADE, 1.2)
        + paw(49.5, 54.5, 5) + paw(58.5, 54.5, 5) + paw(33, 54.5, 5) + paw(75, 54.5, 5)
        + `<g transform="translate(24 -35)"><g class="sit-head">${catHead(`<g class="sit-eyes">${open}</g>`)}</g></g></g>`;

    // ---- her walk ----
    // Each paw is planted for most of the step and slides back exactly as far as she moves forward,
    // then swings through in an arc. The four follow one another: near hind, near front, far hind,
    // far front. `phase` is how many steps she has taken.
    const STRIDE = 20, PLANTED = 0.66, GROUND = 53;
    const LEGS = { nb: [84, 32, 0, true], nf: [44, 32, 0.25, false], fb: [78, 33, 0.5, true], ff: [52, 33, 0.75, false] };
    function gait(phase, leg) {
        const [x, y, offset, hind] = LEGS[leg];
        const u = ((phase + offset) % 1 + 1) % 1;
        let px, lift = 0;
        if (u < PLANTED) {
            px = x - STRIDE / 2 + STRIDE * (u / PLANTED);
        } else {
            const v = (u - PLANTED) / (1 - PLANTED);
            px = x + STRIDE / 2 - STRIDE * (1 - Math.cos(Math.PI * v)) / 2;
            lift = Math.sin(Math.PI * v);
        }
        const py = GROUND - lift * 5.5;
        const n = (v) => v.toFixed(1);
        // a hind leg has its knee forward and its hock back; a front paw folds back at the wrist
        const bend = hind ? `C${n(x - 9 + lift * 2)} ${n(y + 6)} ${n(px + 9 + lift * 2)} ${n(py - 7)}`
            : `C${n(x + 1)} ${n(y + 7)} ${n(px + 2 + lift * 7)} ${n(py - 5 - lift * 2)}`;
        return { d: `M${x} ${y}${bend} ${n(px)} ${n(py)}`, paw: `translate(${n(px)} ${n(py + 0.5)}) rotate(${n(hind ? lift * 18 : lift * 35)})` };
    }
    window.CatGait = { gait, stride: STRIDE / PLANTED };

    const walkLeg = (name, far) => {
        const { d, paw: at } = gait(0.1, name);
        const bone = (colour, wide, extra = '') => `<path class="bone" d="${d}" stroke="${colour}" stroke-width="${wide}" stroke-linecap="round" fill="none"${extra}/>`;
        return `<g class="leg ${name}">${bone(far ? FAR : name[1] === 'b' ? HAUNCH : FUR, far ? 6.5 : 7.5)}`
            // the white sock: only the last part of the leg
            + (far ? '' : bone(WHITE, 7.2, ' pathLength="100" stroke-dasharray="34 200" stroke-dashoffset="-68"'))
            + `<g class="paw" transform="${at}"><ellipse rx="${far ? 4.4 : 5.4}" ry="${far ? 2.5 : 3}" fill="${far ? SHADE : WHITE}"/></g></g>`;
    };

    // out for a stroll: side on, head up, tail in the air
    const walking = () => '<g class="pose-walk" display="none">'
        + `<g class="tail">${tail('M90 24C104 20 106 6 98 -1', 'M101 3C100 1 99 0 98 -1', 7.5)}</g>`
        + walkLeg('ff', true) + walkLeg('fb', true)
        + '<g transform="translate(0 -6)"><g class="trunk">'
        + shape('M32 32C36 23 48 26 62 26C72 22 90 21 95 32C99 43 90 49 80 46.500C68 45 58 48 48 47.500C36 48 30 41 32 32Z', FUR)
        + oval(84, 36, 11, 10.5, HAUNCH)
        + shape('M55 26C58 30 58 35 56 39C53 35 52 30 52 26.500ZM66 25C70 29 71 34 69 38C66 34 63 29 63 25.500ZM78 23.500C82 27 84 31 83 35C79 32 76 28 74 24.500Z', DARK)
        + shape('M36 43C46 50 58 44.500 72 45.500C62 51 44 51 36 43Z', WHITE)
        + '</g></g>'
        + walkLeg('nf') + walkLeg('nb')
        + headShade(28, 27)
        + `<g transform="translate(-4 -18)"><g class="walk-head">${catHead(open)}</g></g></g>`;

    // ---- the window: the sky, hills and weather follow the time of day (style11.css sets the colours) ----
    const SKY = (n) => [...Array(n).keys()];
    const flakes = SKY(14).map((i) => `<circle class="flake" cx="${15 + (i * 37) % 50}" cy="8" r="${i % 3 ? 1 : 1.5}" fill="#ffffff"/>`).join('');
    const drops = SKY(16).map((i) => `<path class="drop" d="M${16 + (i * 29) % 50} 8l-2 6" stroke="#c4d8f2" stroke-width=".9" stroke-linecap="round" fill="none"/>`).join('');
    const stars = [[20, 17], [33, 24], [58, 16], [47, 38], [24, 40], [60, 32], [38, 14]]
        .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 2 ? 0.8 : 1.2}" fill="#ffffff"/>`).join('');
    const sky = (css) => `style="fill:var(${css})"`;
    const windowArt = () => '<defs><linearGradient id="win-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sky-a)"/><stop offset="1" style="stop-color:var(--sky-b)"/></linearGradient><clipPath id="win-glass"><rect x="13" y="11" width="54" height="76"/></clipPath></defs>'
        + '<rect x="6" y="4" width="68" height="90" rx="4" fill="#efe6d0"/><rect x="13" y="11" width="54" height="76" fill="url(#win-sky)"/>'
        + '<g clip-path="url(#win-glass)">'
        + `<g class="stars">${stars}</g><circle class="sun" cx="52" cy="30" r="7" fill="#fff0a0"/>`
        + '<path class="moon" d="M50 22a8 8 0 1 0 6.500 12.500a6.500 6.500 0 0 1-6.500-12.500z" fill="#fffbe6"/>'
        + '<g class="clouds" fill="#ffffff"><ellipse cx="28" cy="27" rx="9" ry="3.500"/><ellipse cx="34" cy="24.500" rx="6" ry="3.500"/><ellipse cx="55" cy="46" rx="8" ry="3"/><ellipse cx="60" cy="44" rx="5" ry="3"/></g>'
        + `<path d="M13 70Q30 58 46 68T67 62V87H13Z" ${sky('--hill')}/><path d="M13 78Q26 70 40 77T67 74V87H13Z" ${sky('--hill2')}/>`
        + `<g ${sky('--hill2')}><path d="M20 76l3-9 3 9ZM26 77l2.500-7 2.500 7ZM54 74l3-10 3 10Z"/></g>`
        + '<path class="snowcover" d="M13 70Q30 58 46 68T67 62V66Q52 71 42 66Q28 61 13 74ZM13 80Q26 72 40 79T67 76V80Q52 77 40 82Q26 76 13 84Z" fill="#ffffff"/>'
        + `<g class="snow">${flakes}</g><g class="rain">${drops}</g></g>`
        + '<rect x="39" y="11" width="2.400" height="76" fill="#efe6d0"/><rect x="13" y="47" width="54" height="2.400" fill="#efe6d0"/><rect x="12" y="10" width="56" height="78" fill="none" stroke="#c9bb98" stroke-width="1.600"/>'
        + '<path d="M10 9H25C22 30 25 60 18 88H10Z" fill="#a3333f"/><path d="M70 9H55C58 30 55 60 62 88H70Z" fill="#a3333f"/>'
        + '<path d="M16 12C15 35 17 60 14 86M20 12C19 35 21 60 17 86M64 12C65 35 63 60 66 86M60 12C61 35 59 60 63 86" stroke="#6e1f29" stroke-width=".8" fill="none"/>'
        + '<circle cx="19" cy="58" r="2.200" fill="#c79f45"/><circle cx="61" cy="58" r="2.200" fill="#c79f45"/>'
        + '<rect x="3" y="5" width="74" height="3.500" rx="1.700" fill="#b8975a"/><circle cx="3.500" cy="6.700" r="2.600" fill="#c79f45"/><circle cx="76.500" cy="6.700" r="2.600" fill="#c79f45"/>'
        + '<rect x="2" y="88" width="76" height="6" rx="2" fill="#e4d8bd"/><rect x="10" y="94" width="6" height="8" fill="#cdbf9f"/><rect x="64" y="94" width="6" height="8" fill="#cdbf9f"/>';

    // ---- a Christmas tree whose lights twinkle, and a rack of stockings ----
    const bulb = (x, y, colour) => `<circle class="tree-bulb" cx="${x}" cy="${y}" r="1.500" style="fill:${colour}"/>`;
    const treeArt = () => '<rect x="27" y="82" width="8" height="8" fill="#5b3a22"/><path d="M18 88H44L42 98H20Z" fill="#9b2f2f"/><rect x="16" y="86" width="30" height="4" rx="1" fill="#b83a3a"/>'
        + '<path d="M31 12L45 40H17Z" fill="#2f7d4a"/><path d="M31 26L51 60H11Z" fill="#368a52"/><path d="M31 44L57 84H5Z" fill="#2a6e3f"/>'
        + '<path d="M19 37Q31 43 43 37M15 56Q31 64 47 56M11 76Q31 86 51 76" stroke="#e8c25a" stroke-width="1.600" fill="none"/>'
        + '<circle cx="24" cy="50" r="2.600" fill="#d6333a"/><circle cx="38" cy="51" r="2.600" fill="#e8b83a"/><circle cx="30" cy="68" r="2.800" fill="#3a6fd6"/><circle cx="17" cy="80" r="2.600" fill="#d6333a"/><circle cx="46" cy="78" r="2.600" fill="#e8b83a"/><circle cx="31" cy="34" r="2" fill="#d6333a"/>'
        + [[26, 30, '#ff7b7b'], [36, 34, '#ffe27a'], [20, 52, '#7be0ff'], [43, 55, '#ff7b7b'], [31, 58, '#ffe27a'], [13, 70, '#7bff9b'], [26, 74, '#7be0ff'], [38, 72, '#ff7b7b'], [50, 83, '#ffe27a'], [31, 82, '#7bff9b'], [11, 84, '#7be0ff']].map(([x, y, c]) => bulb(x, y, c)).join('')
        + '<path class="tree-star" d="M31 2L33.200 8L39.500 8.200L34.500 12L36.300 18L31 14.500L25.700 18L27.500 12L22.500 8.200L28.800 8Z" fill="#fff0a0"/>';

    const stocking = (cx, top, colour, band) => `<g class="stock"><path d="M${cx} ${top - 2}V${top}" stroke="#c79f45" stroke-width="1.200"/>`
        + `<path d="M${cx - 5} ${top}H${cx + 5}V${top + 20}C${cx + 5} ${top + 23} ${cx + 7} ${top + 25} ${cx + 10} ${top + 26}C${cx + 15} ${top + 28} ${cx + 14} ${top + 35} ${cx + 8} ${top + 35}C${cx} ${top + 35} ${cx - 5} ${top + 30} ${cx - 5} ${top + 20}Z" fill="${colour}"/>`
        + `<path d="M${cx - 5} ${top + 12}H${cx + 5}M${cx - 5} ${top + 16}H${cx + 5}" stroke="${band}" stroke-width="1.800"/>`
        + `<ellipse cx="${cx + 10}" cy="${top + 31}" rx="3.500" ry="3" fill="${band}"/><rect x="${cx - 6.500}" y="${top - 1}" width="13" height="6" rx="3" fill="#ffffff"/></g>`;
    const stockingsArt = () => '<rect x="3" y="95" width="16" height="4" rx="1.500" fill="#6b4528"/><rect x="41" y="95" width="16" height="4" rx="1.500" fill="#6b4528"/>'
        + '<rect x="8" y="12" width="4" height="84" fill="#8a5a34"/><rect x="48" y="12" width="4" height="84" fill="#8a5a34"/>'
        + '<rect x="5" y="9" width="50" height="5" rx="2.500" fill="#b83232"/><path d="M10 11.500H50" stroke="#ffffff" stroke-width="2" stroke-dasharray="3 4"/>'
        + '<circle cx="10" cy="9" r="3" fill="#c79f45"/><circle cx="50" cy="9" r="3" fill="#c79f45"/>'
        + stocking(17, 17, '#c4323a', '#ffffff') + stocking(32, 17, '#2f7d4a', '#e8c25a') + stocking(46, 17, '#ffffff', '#c4323a');

    // ---- the reading trophy: its cup fills as you work towards the year's reading goal ----
    const BOWL = 'M18 14H52V32C52 45 44 54 35 54C26 54 18 45 18 32Z';
    const trophyArt = () => `<defs><clipPath id="trophy-bowl"><path d="${BOWL}"/></clipPath></defs>`
        + '<path d="M18 20H9C9 33 14 40 24 42M52 20H61C61 33 56 40 46 42" stroke="#9c7424" stroke-width="4.200" fill="none" stroke-linecap="round"/>'
        + '<path d="M18 20H9C9 33 14 40 24 42M52 20H61C61 33 56 40 46 42" stroke="#d9b24a" stroke-width="2" fill="none" stroke-linecap="round"/>'
        + '<rect x="31" y="53" width="8" height="15" fill="#b78a2e"/><path d="M24 67H46L49 76H21Z" fill="#c79f3a"/>'
        + '<rect x="16" y="76" width="38" height="10" rx="2" fill="#5b3a22"/><rect x="26" y="78.500" width="18" height="5" rx="1" fill="#e8d9b0"/>'
        + `<path d="${BOWL}" fill="#efe6cf" opacity=".5"/>`
        + `<g clip-path="url(#trophy-bowl)"><rect class="goal-fill" x="16" y="54" width="40" height="0" fill="#ffb03a"/></g>`
        + `<path d="${BOWL}" stroke="#9c7424" stroke-width="2.200" fill="none" stroke-linejoin="round"/>`
        + '<path d="M16 14H54" stroke="#d9b24a" stroke-width="3.200" stroke-linecap="round"/>'
        + '<path d="M23 21Q22 34 29 45" stroke="#ffffff" stroke-opacity=".6" stroke-width="2.600" fill="none" stroke-linecap="round"/>'
        + '<path class="trophy-star" display="none" d="M35 -4L37.600 2.200L44.200 2.800L39.200 7.200L40.700 13.600L35 10.200L29.300 13.600L30.800 7.200L25.800 2.800L32.400 2.200Z" fill="#fff0a0"/>';

    const ART = {
        plant: { name: 'Plant', w: 62, h: 108, svg: plant() },
        lamp: { name: 'Lamp', w: 66, h: 132, svg: '<rect x="17" y="123" width="32" height="8" rx="3" fill="#a8854a"/><path d="M27 124C12 117 10 97 22 85C27 80 29 74 29 68H37C37 74 39 80 44 85C56 97 54 117 39 124Z" fill="#3f7f8c"/><path d="M21 92Q15 105 24 117" stroke="#fff" stroke-opacity=".4" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M15 103Q33 110 51 103" stroke="#d9b96a" stroke-width="1.5" fill="none"/><rect x="30" y="56" width="6" height="13" fill="#b8975a"/><ellipse class="bulb" cx="33" cy="61" rx="26" ry="3.5" fill="#fff6cf"/><path class="shade" d="M17 16H49L61 60Q33 66 5 60Z" fill="#f4d79a"/><path d="M41 16H49L61 60Q54 62 48 62Z" fill="#8a5a20" opacity=".22"/><path d="M19 17L10 60M26 17L21 62M33 17V63M40 17L45 62M47 17L56 60" stroke="#b88a42" stroke-opacity=".4" fill="none"/><path d="M17 16H49" stroke="#b8894a" stroke-width="3" stroke-linecap="round"/><path d="M5 60Q33 66 61 60" stroke="#b8894a" stroke-width="3" fill="none"/><path d="M33 15V10" stroke="#b8975a" stroke-width="2"/><circle cx="33" cy="9" r="3" fill="#b8975a"/>' },
        cat: { name: 'Sleeping cat', w: 108, h: 58, svg: curled() + stretching() + sitting() + walking() },
        ivy: { name: 'Trailing ivy', w: 70, h: 120, svg: trailingIvy() },
        bookend: { name: 'Bookend', w: 40, h: 90, svg: '<path d="M7 82V9Q7 5 12 6C28 12 35 42 35 82Z" fill="#d8d3ca"/><path d="M10 20Q18 30 14 40T24 62Q27 70 25 80M7 58Q13 62 12 72M18 14Q22 24 31 34" stroke="#8d8a86" stroke-opacity=".65" stroke-width=".8" fill="none"/><path d="M10 9V80" stroke="#fff" stroke-opacity=".6" stroke-width="2"/><circle cx="21" cy="56" r="8" fill="#b8975a"/><circle cx="21" cy="56" r="5" fill="#8d6a32"/><path d="M21 52L22.5 55L26 56L22.5 57L21 60L19.5 57L16 56L19.5 55Z" fill="#e8cd7c"/><rect x="2" y="81" width="36" height="7" rx="1.5" fill="#b8975a"/><path d="M4 83H36" stroke="#fff" stroke-opacity=".35"/>' },
        candle: { name: 'Candle', w: 34, h: 82, svg: '<path d="M2 75Q3 82 17 82Q31 82 32 75Z" fill="#8f6628"/><ellipse cx="17" cy="75" rx="15" ry="3.6" fill="#c0924a"/><path d="M28 74C35 73 34 65 27 68" stroke="#a87d36" stroke-width="2" fill="none"/><path d="M10 33Q17 30 24 33V74Q17 77 10 74Z" fill="#efe3c8"/><ellipse cx="17" cy="33" rx="7" ry="2.3" fill="#fff0d0"/><path d="M10 33Q9 41 11.5 45Q13.8 46 13 40V34.5ZM20.5 34.5V50Q22 53.5 23.5 50L24 33Z" fill="#faf2df"/><rect x="11" y="71" width="12" height="5" rx="1" fill="#a87d36"/><path d="M17 33Q16.4 29 17.4 25" stroke="#3a2a1a" stroke-width="1.4" fill="none"/><g class="flame"><path d="M17 5C24 14 23.5 27 17 28C10.5 27 10 16 17 5Z" fill="#ffb03a"/><path d="M17 13C21 19 20.5 26.5 17 26.5C13.5 26.5 13 20 17 13Z" fill="#ffd27a"/><ellipse cx="17" cy="23" rx="1.8" ry="3" fill="#fff6cf"/></g>' },
        globe: { name: 'Globe', w: 68, h: 102, svg: '<ellipse cx="34" cy="98" rx="20" ry="4" fill="#6b4528"/><path d="M31 75H37L38.5 97H29.5Z" fill="#a9813f"/><path d="M45 14.8A32 32 0 0 1 19 73.2" stroke="#c79f45" stroke-width="3.5" stroke-linecap="round" fill="none"/><path d="M45 14.8L42 21.5M19 73.2L22 66.5" stroke="#c79f45" stroke-width="2.5"/><circle cx="32" cy="44" r="27" fill="#3f78a8"/><clipPath id="globe-sea"><circle cx="32" cy="44" r="27"/></clipPath><g clip-path="url(#globe-sea)"><g class="land"><path id="globe-land" d="M29 21Q35 17 41 21L38 25L44 27L40 32L35 31L32 35L28 31L31 28L27 26ZM31 37Q38 34 42 39L49 40Q48 46 44 48L42 57Q38 63 36 56L35 48Q29 46 30 41ZM11 30Q15 23 22 23L24 27L19 30L20 35L16 37L12 35ZM16 43Q22 43 24 49L21 54L20 63Q17 64 16 59L13 51Q13 45 16 43ZM50 54Q55 53 54 58L49 61Q47 57 50 54Z" fill="#8cb56a"/><use href="#globe-land" x="54"/></g></g><g fill="none" stroke="#fff" stroke-opacity=".2" stroke-width=".6"><ellipse cx="32" cy="44" rx="13" ry="27"/><path d="M5 44H59M9 31H55M9 57H55M32 17V71"/></g><path d="M13 35Q18 22 31 20" stroke="#fff" stroke-opacity=".4" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="45.5" cy="14" r="2.5" fill="#e8cd7c"/>' },
        teacup: { name: 'Cup of tea', w: 60, h: 66, svg: '<g class="steam" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".55"><path d="M20 24q-6-7 0-13t0-10"/><path d="M34 24q-6-7 0-13t0-10"/></g><ellipse cx="28" cy="62" rx="27" ry="4" fill="#d9cdb8"/><path d="M8 32h40q0 28-20 28T8 32z" fill="#f4ece0"/><path d="M47 37q14 0 10 9t-14 8" stroke="#f4ece0" stroke-width="4" fill="none"/><path d="M10 40h36" stroke="#7a9bc4" stroke-width="3"/><ellipse cx="28" cy="32" rx="20" ry="3.5" fill="#f4ece0"/><ellipse cx="28" cy="32.5" rx="17" ry="2.5" fill="#a4571f"/><path d="M13 37q1 16 9 21" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/><path d="M10 43h36" stroke="#c79f45" stroke-width=".8"/>' },
        hourglass: { name: 'Hourglass', w: 48, h: 94, svg: '<path d="M10 11H38C38 32 26 40 26 47S38 62 38 83H10C10 62 22 54 22 47S10 32 10 11Z" fill="#cfe8ee" opacity=".45"/><path class="sand-top" d="M14 24H34C32 34 26 38 24 46C22 38 16 34 14 24Z" fill="#e0b867"/><path class="sand-bottom" d="M12.5 82C17 81 20 68 24 68C28 68 31 81 35.5 82Z" fill="#e0b867"/><path class="grain" d="M24 46V68" stroke="#e0b867" stroke-width="1.6" stroke-dasharray="3 4"/><path d="M14 14Q13 30 22 41M22 53Q14 64 14 78" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" stroke-linecap="round" fill="none"/><path d="M6 11V83M42 11V83" stroke="#9a7338" stroke-width="3"/><ellipse cx="6" cy="47" rx="3" ry="6" fill="#a9813f"/><ellipse cx="42" cy="47" rx="3" ry="6" fill="#a9813f"/><circle cx="6" cy="22" r="2.6" fill="#a9813f"/><circle cx="42" cy="22" r="2.6" fill="#a9813f"/><circle cx="6" cy="72" r="2.6" fill="#a9813f"/><circle cx="42" cy="72" r="2.6" fill="#a9813f"/><rect x="2" y="2" width="44" height="8" rx="3" fill="#7d5a2a"/><rect x="5" y="9" width="38" height="3.5" fill="#a9813f"/><rect x="5" y="81.5" width="38" height="3.5" fill="#a9813f"/><rect x="2" y="84" width="44" height="8" rx="3" fill="#7d5a2a"/><path d="M5 4H43M5 86.5H43" stroke="#fff" stroke-opacity=".3"/>' },
        orb: { name: 'Crystal ball', w: 66, h: 80, svg: '<defs><radialGradient id="orb-core" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".45" stop-color="#d9c8ff" stop-opacity=".35"/><stop offset="1" stop-color="#d9c8ff" stop-opacity="0"/></radialGradient></defs><ellipse cx="33" cy="74" rx="22" ry="4" fill="#8f6628"/><path d="M23 74Q29 68 27 61H39Q37 68 43 74Z" fill="#b8893f"/><circle cx="33" cy="35" r="28" fill="#6f58c0"/><circle cx="33" cy="38" r="22" fill="url(#orb-core)"/><g class="swirl" fill="#fff"><path d="M17 40Q22 24 40 24Q29 29 27 38Q24 45 17 40Z" opacity=".22"/><path d="M49 34Q48 50 31 52Q41 45 40 39Q43 30 49 34Z" opacity=".18"/></g><g fill="#fff"><circle cx="43" cy="23" r="1.1"/><circle cx="24" cy="46" r=".8"/><circle cx="46" cy="44" r=".9"/><circle cx="35" cy="15" r=".6"/></g><ellipse cx="22" cy="21" rx="6" ry="9" fill="#fff" opacity=".4" transform="rotate(40 22 21)"/><path d="M55 44Q48 60 31 61" stroke="#fff" stroke-opacity=".3" stroke-width="1.5" fill="none"/><path d="M11 49Q13 64 28 65M55 49Q53 64 38 65M33 66V61" stroke="#c79f45" stroke-width="3" stroke-linecap="round" fill="none"/>' },
        owl: { name: 'Owl', w: 56, h: 84, svg: '<rect x="5" y="72" width="46" height="8.5" rx="3" fill="#6b4528"/><ellipse cx="47" cy="76.2" rx="3.6" ry="4" fill="#b98a58"/><path d="M9 75H26M16 78H38" stroke="#3f2815" stroke-width=".8"/><path d="M13 24L9 4Q19 7 24 13ZM43 24L47 4Q37 7 32 13Z" fill="#7d5a3c"/><path d="M28 9C44 9 49 23 49 41C50 61 42 73 28 73C14 73 6 61 7 41C7 23 12 9 28 9Z" fill="#7d5a3c"/><ellipse cx="28" cy="55" rx="14" ry="17" fill="#d9bd93"/><path d="M19 46L21.5 49L24 46M26 46L28.5 49L31 46M33 46L35.5 49L38 46M22 53L24.5 56L27 53M30 53L32.5 56L35 53M19 60L21.5 63L24 60M26 60L28.5 63L31 60M33 60L35.5 63L38 60" stroke="#8a6340" stroke-width="1.1" stroke-linecap="round" fill="none"/><path d="M9 36C4 52 8 66 20 71C15 59 17 46 14 39ZM47 36C52 52 48 66 36 71C41 59 39 46 42 39Z" fill="#5f432d"/><circle cx="19" cy="28" r="10.5" fill="#dcc29a"/><circle cx="37" cy="28" r="10.5" fill="#dcc29a"/><g class="blink"><circle cx="19" cy="28" r="6.5" fill="#f0a92c"/><circle cx="37" cy="28" r="6.5" fill="#f0a92c"/><circle cx="19" cy="28" r="3.6" fill="#1d1209"/><circle cx="37" cy="28" r="3.6" fill="#1d1209"/><circle cx="17.6" cy="26.4" r="1.3" fill="#fff"/><circle cx="35.6" cy="26.4" r="1.3" fill="#fff"/></g><path d="M9 20Q19 14 28 24Q37 14 47 20" stroke="#5a3d26" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M28 30Q33 33 28 40Q23 33 28 30Z" fill="#d9892c"/><path d="M17 71V74M20.5 71V75M24 71V74M32 71V74M35.5 71V75M39 71V74" stroke="#e0a045" stroke-width="1.8" stroke-linecap="round" fill="none"/>' },
        frame: { name: 'Framed picture', w: 74, h: 92, svg: '<rect x="2" y="2" width="70" height="87" rx="3" fill="#c79f45"/><rect x="6" y="6" width="62" height="79" fill="#8d6a2c"/><rect x="9" y="9" width="56" height="73" fill="#f1e7d3"/><rect x="15" y="15" width="44" height="61" fill="#a8d3ea"/><circle cx="46" cy="28" r="6" fill="#ffe08a"/><path d="M20 28Q23 24 27 27Q31 25 33 29H20Z" fill="#fff"/><path d="M15 52L28 34L36 45L45 36L59 53V60H15Z" fill="#7f9bb3"/><path d="M28 34L32.5 40L29 39L27 41L24 39.6Z" fill="#fff"/><path d="M15 55Q27 46 40 55T59 53V64H15Z" fill="#5f8f6a"/><path d="M15 62H59V69H15Z" fill="#6fa6c0"/><path d="M20 65H32M40 66.5H52" stroke="#fff" stroke-opacity=".6"/><path d="M15 70Q30 63 44 70T59 68V76H15Z" fill="#3f6e4c"/><path d="M22 70L25 62L28 70ZM50 70L53 60L56 70Z" fill="#2c5238"/><path d="M15 15H36L15 50Z" fill="#fff" opacity=".12"/><rect x="4" y="4" width="66" height="83" fill="none" stroke="#fff0b8" stroke-opacity=".6"/><g fill="#e8cd7c"><circle cx="6" cy="6" r="2.6"/><circle cx="68" cy="6" r="2.6"/><circle cx="6" cy="85" r="2.6"/><circle cx="68" cy="85" r="2.6"/></g>' },
        lantern: { name: 'Lantern', w: 46, h: 98, svg: '<circle cx="23" cy="8" r="6" stroke="#4a5058" stroke-width="2.4" fill="none"/><rect class="glass" x="11" y="30" width="24" height="54" fill="#ffd27a" opacity=".45"/><rect x="18.5" y="63" width="9" height="20" rx="1" fill="#f3e6c8"/><path d="M23 63V59" stroke="#3a2a1a" stroke-width="1.2"/><g class="flame"><path d="M23 43C28.5 50 28 61 23 61C18 61 17.5 51 23 43Z" fill="#ffb03a"/><path d="M23 50C25.8 54 25.5 59.5 23 59.5C20.5 59.5 20.2 54.5 23 50Z" fill="#ffd27a"/></g><path d="M15 34V76" stroke="#fff" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round"/><rect x="8" y="30" width="4" height="54" fill="#353a41"/><rect x="34" y="30" width="4" height="54" fill="#353a41"/><path d="M12 40Q23 30 34 40" stroke="#353a41" stroke-width="1.4" fill="none"/><path d="M17 17Q23 9 29 17Z" fill="#4a5058"/><path d="M6 28Q11 18 23 15Q35 18 40 28Z" fill="#454b53"/><rect x="5" y="27" width="36" height="4.5" rx="1" fill="#353a41"/><rect x="7" y="83" width="32" height="5" fill="#454b53"/><rect x="4" y="87.5" width="38" height="7.5" rx="2" fill="#353a41"/><path d="M7 29H39M7 89H39" stroke="#fff" stroke-opacity=".25"/>' },
        pumpkin: { name: 'Pumpkin', w: 76, h: 62, svg: '<g stroke="#a9520f" stroke-width=".8"><ellipse cx="17" cy="40" rx="14" ry="20" fill="#cf6a1b"/><ellipse cx="59" cy="40" rx="14" ry="20" fill="#cf6a1b"/><ellipse cx="26" cy="39" rx="15" ry="22.5" fill="#e07c23"/><ellipse cx="50" cy="39" rx="15" ry="22.5" fill="#e07c23"/><ellipse cx="38" cy="39" rx="14" ry="23" fill="#ee8d2f"/></g><ellipse cx="33" cy="28" rx="3.5" ry="8" fill="#fff" opacity=".22" transform="rotate(18 33 28)"/><path d="M34 18C34 10 37 5 44 3L46.5 8C42.5 9 41 12 42 18Z" fill="#74803a"/><path d="M42 17C48 8 58 10 63 17C56 22 48 22 42 17Z" fill="#5d8a3a"/><path d="M43 17Q52 14 60 17" stroke="#cfe8b8" stroke-opacity=".5" stroke-width=".7" fill="none"/><path d="M34 17C26 12 24 19 29 19C32 19 31 15 28 16" stroke="#6d8a36" stroke-width="1" fill="none"/>' },
        clock: { name: 'Mantel clock', w: 70, h: 80, svg: '<rect x="33.5" y="4" width="3" height="5" fill="#a9813f"/><circle cx="35" cy="3.5" r="3" fill="#c79f45"/><path d="M7 71V36a28 28 0 0 1 56 0v35z" fill="#6b442c"/><path d="M11 70V37a24 24 0 0 1 48 0v33" stroke="#8f6340" stroke-width="1.5" fill="none"/><circle cx="35" cy="39" r="21" fill="#c79f45"/><circle cx="35" cy="39" r="18" fill="#f8f1df"/><path d="M35 23V26M35 52V55M19 39H22M48 39H51" stroke="#2b2b2b" stroke-width="1.8"/><path d="M43 25.1L42 26.9M48.9 31L47.1 32M48.9 47L47.1 46M43 52.9L42 51.1M27 52.9L28 51.1M21.1 47L22.9 46M21.1 31L22.9 32M27 25.1L28 26.9" stroke="#555" stroke-width=".9"/><path class="hand hour" d="M35 39V29" stroke="#222" stroke-width="2.6" stroke-linecap="round"/><path class="hand minute" d="M35 39V25" stroke="#222" stroke-width="1.6" stroke-linecap="round"/><path class="second" d="M35 43V23" stroke="#b3332b" stroke-width=".8" stroke-linecap="round"/><circle cx="35" cy="39" r="2" fill="#c79f45"/><path d="M22 34Q26 25 36 23" stroke="#fff" stroke-opacity=".55" stroke-width="2.5" stroke-linecap="round" fill="none"/><path d="M20 65H50" stroke="#c79f45" stroke-width="1.5"/><rect x="2" y="69" width="66" height="7" rx="2" fill="#4a2e1d"/><path d="M5 71H65" stroke="#fff" stroke-opacity=".2"/><ellipse cx="11" cy="77.5" rx="5" ry="2.5" fill="#a9813f"/><ellipse cx="59" cy="77.5" rx="5" ry="2.5" fill="#a9813f"/>' },
        window: { name: 'Window', w: 80, h: 102, svg: windowArt() },
        tree: { name: 'Christmas tree', w: 62, h: 98, svg: treeArt() },
        stockings: { name: 'Stockings', w: 60, h: 100, svg: stockingsArt() },
        trophy: { name: 'Reading trophy', w: 70, h: 90, svg: trophyArt() }
    };

    // size on the shelf, next to books 160 to 215 tall
    const SIZES = {
        trophy: [92, 150], window: [150, 195], tree: [120, 194], stockings: [112, 187],
        plant: [112, 195], lamp: [107, 214], cat: [190, 102], ivy: [120, 206], bookend: [70, 158],
        candle: [58, 140], globe: [128, 192], teacup: [95, 105], hourglass: [80, 157], orb: [116, 140],
        owl: [106, 159], frame: [140, 174], lantern: [86, 183], pumpkin: [150, 122], clock: [135, 154]
    };

    const mix = (hex, to, amount) => '#' + [0, 2, 4].map((i) => {
        const v = parseInt(hex.slice(i, i + 2), 16);
        return Math.round(v + (to - v) * amount).toString(16).padStart(2, '0');
    }).join('');

    // Where each drawing meets the shelf, and the middle and half-width of what touches it
    const FOOT = {
        trophy: [86, 35, 19], window: [102, 40, 34], tree: [98, 31, 26], stockings: [100, 30, 28],
        plant: [106, 31, 16], lamp: [131, 33, 17], cat: [57, 56, 44], ivy: [120, 35, 14], bookend: [88, 21, 18],
        candle: [82, 17, 15], globe: [102, 34, 20], teacup: [66, 28, 26], hourglass: [92, 24, 20], orb: [78, 33, 22],
        owl: [80.5, 28, 22], frame: [89, 37, 33], lantern: [95, 23, 17], pumpkin: [62, 38, 30], clock: [80, 35, 33]
    };

    // flames and lit glass give light, so they are not shaded
    const LIT = ['ffc857', 'ffb03a', 'ffd27a', 'f4d79a'];

    // One light for everything, above and to the left: round parts get a soft highlight
    // there, the rest darken gently towards the lower right of the whole drawing
    function shaded(type, svg, width, height) {
        const gradients = new Map();
        const art = svg.replace(/<(\w+)([^<>]*?)fill="#([0-9a-f]{6}|[0-9a-f]{3})"/gi, (whole, tag, attributes, code) => {
            const hex = (code.length === 3 ? code.replace(/./g, '$&$&') : code).toLowerCase();
            if (LIT.includes(hex) || hex.startsWith('fff')) return whole; // highlights stay as they are
            const round = tag === 'circle' || tag === 'ellipse';
            const id = `${type}-${round ? 'round' : 'flat'}-${hex}`;
            const stops = `<stop offset="0" stop-color="${mix(hex, 255, round ? 0.3 : 0.16)}"/>`
                + `<stop offset=".5" stop-color="#${hex}"/><stop offset="1" stop-color="${mix(hex, 0, 0.34)}"/>`;
            gradients.set(id, round
                ? `<radialGradient id="${id}" cx=".35" cy=".3" r=".8">${stops}</radialGradient>`
                : `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${width}" y2="${height * 0.7}">${stops}</linearGradient>`);
            return `<${tag}${attributes}fill="url(#${id})"`;
        });
        return { defs: [...gradients.values()].join(''), art };
    }

    function draw(type) {
        const item = ART[type];
        const w = SIZES[type][0];
        const [bottom, middle, half] = FOOT[type];
        // the cat is drawn flat on purpose, so she gets no shading
        const { defs, art } = type === 'cat' ? { defs: '', art: item.svg } : shaded(type, item.svg, item.w, bottom);
        // one soft shadow where it stands, leaning away from the light
        const soft = `<radialGradient id="${type}-shadow"><stop offset=".45" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`;
        const shadow = `<ellipse cx="${middle + 2}" cy="${bottom - 0.5}" rx="${half * 1.3}" ry="3" fill="url(#${type}-shadow)"/>`;
        return {
            // the box ends where the drawing touches, so it stands on the plank
            name: item.name, w, h: Math.round(w * bottom / item.w),
            svg: `<svg viewBox="0 0 ${item.w} ${bottom}" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><defs>${defs}${soft}</defs>${shadow}${art}</svg>`
        };
    }

    return Object.fromEntries(Object.keys(ART).map((type) => [type, draw(type)]));
})();
