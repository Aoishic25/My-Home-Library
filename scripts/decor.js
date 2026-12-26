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

    // The cat is a brown tabby with a white blaze, chest and paws, like the one at home, drawn flat
    // with true cat proportions: a small head, long body, round haunches. She faces left.
    // It has three resting poses: asleep, stretching and sitting up. Only the first shows until
    // a tap; style11.css plays the others.
    const FUR = '#867665', FUR_DARK = '#342a24', FUR_FAR = '#66594c', EDGE = '#5d5045', WHITE = '#fbf8f2', PINK = '#eeaca2', SOCK_FAR = '#d8d0c3';
    const GINGER = '#bb8a60';
    const path = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
    const line = (d, colour, wide, extra = '') => `<path d="${d}" stroke="${colour}" stroke-width="${wide}" stroke-linecap="round" fill="none"${extra}/>`;
    // fine, broken tabby markings, like hers
    const stripes = (d, wide = 1.5) => line(d, FUR_DARK, wide);
    const flecks = (d) => line(d, FUR_DARK, 0.8, ' opacity=".65"');
    // a patch of colour or a shape that melts into the one under it: no outline of its own, even in ink
    const patch = (d, fill) => `<path d="${d}" fill="${fill}" stroke="none"/>`;
    const paw = (x, y, fill = WHITE) => `<ellipse cx="${x}" cy="${y}" rx="5.2" ry="2.7" fill="${fill}"/>` + line(`M${x - 1.8} ${y + 0.4}v2M${x + 1.4} ${y + 0.4}v2`, '#b3a99b', 0.6);

    // the head, drawn around 0,0 so each pose can put it where it belongs: wide, with tufted cheeks,
    // a ginger patch over one eye and the tabby M on her forehead
    const ear = (side) => {
        const x = (v) => (v * side).toFixed(1);
        return `<g class="ear ${side < 0 ? 'left' : 'right'}">` + path(`M${x(14.5)} -2C${x(15.5)} -10 ${x(15)} -18 ${x(13)} -18.5C${x(10.500)} -18 ${x(6)} -14 ${x(3.500)} -9.5Z`, FUR)
            + patch(`M${x(12.5)} -7C${x(13)} -11 ${x(13)} -15.5 ${x(12)} -15.5C${x(10)} -15 ${x(8)} -12.5 ${x(6.500)} -9.5Z`, PINK)
            + line(`M${x(9)} -10l${x(1.500)} 2.500M${x(10.500)} -11l${x(1)} 3`, '#f3ede2', 0.5) + '</g>';
    };
    const catHead = (eyes, mouth = '') => ear(-1) + ear(1)
        + path('M0 -11.500C8 -11.500 13.500 -8 14.800 -1.500C15.400 2 17 4.500 18 6.500C15.500 6.500 14.500 7 13.500 8C10.500 11 5 12.200 0 12.200C-5 12.200 -10.500 11 -13.500 8C-14.500 7 -15.500 6.500 -18 6.500C-17 4.500 -15.400 2 -14.800 -1.500C-13.500 -8 -8 -11.500 0 -11.500Z', FUR)
        + patch('M2 -10.500C7 -10.500 12.500 -7 13.500 -2C14 2 11 3.500 8 2.500C4 1 2.500 -4 2 -10.500Z', GINGER)
        + stripes('M-6 -10L-4.500 -6.500L-2 -9L0 -5.500L2 -9L4.500 -6.500L6 -10M-15 1L-11 2M-15.500 4.500L-11.500 5M15 1L11 2M15.500 4.500L11.500 5', 1.2)
        + flecks('M-10 -5l2 1M-9 -7.500l1.500 1.500M9 -6l-2 1')
        + patch('M0 -5C1.200 -5 1.500 0 3.500 2C9 2.500 11 9.500 0 12.200C-11 9.500 -9 2.500 -3.500 2C-1.500 0 -1.200 -5 0 -5Z', WHITE)
        + eyes + path('M-1.700 4H1.700L0 6Z', PINK) + line('M0 6V7.500Q-1.500 9.500 -3.200 8M0 7.500Q1.500 9.500 3.200 8', '#6b5346', 0.7)
        + line('M-7 5.500L-22 3.500M-7 7.500L-21 9.500M7 5.500L22 3.500M7 7.500L21 9.500', '#efe9de', 0.5) + mouth;
    const eyeLine = (d) => line(d, FUR_DARK, 1.2);
    const asleep = eyeLine('M-9.500 -0.500Q-6.500 2.500 -3.500 -0.500M3.500 -0.500Q6.500 2.500 9.500 -0.500');
    const squeezed = eyeLine('M-9.500 1Q-6.500 -2.500 -3.500 1M3.500 1Q6.500 -2.500 9.500 1');
    const eye = (x) => `<ellipse cx="${x}" cy="-0.500" rx="3.300" ry="3" fill="#bfc25a" stroke="${FUR_DARK}" stroke-width=".9"/><ellipse cx="${x}" cy="-0.500" rx="1.200" ry="2.400" fill="#1d1209"/><circle cx="${x - 0.900}" cy="-1.600" r=".8" fill="#fff"/>`;
    const open = eye(-6.500) + eye(6.500);
    const yawn = '<g class="yawn"><path d="M-3.500 7Q0 5 3.500 7Q4 15 0 15.500Q-4 15 -3.500 7Z" fill="#6e2a20"/><ellipse cx="0" cy="13" rx="2" ry="1.600" fill="#e8847c"/><path d="M-2.600 6.800L-1.900 9L-1 6.400ZM1 6.400L1.900 9L2.600 6.800Z" fill="#fff"/></g>';

    // a tail: one smooth stroke, ringed, with a dark tip (the last curve of it)
    const tail = (d, tip, wide) => line(d, FUR, wide) + `<path d="${d}" stroke="${FUR_DARK}" stroke-width="${wide}" stroke-dasharray="3.400 3.600" fill="none"/>` + line(tip, FUR_DARK, wide);

    // lying down with her front paws out and her tail brought round: one soft loaf
    const curled = () => '<g class="pose-curled"><g class="breathe">'
        + path('M24 55.500C17 52 17 43 24 37C30 31 39 30 46 28C55 21 68 19 79 22C93 26 102 37 101 46C100 53 94 55.500 86 55.500Z', FUR)
        + patch('M71 29C77 25 88 29 88 35C87 41 79 39 74 40C69 40 66 33 71 29Z', GINGER)
        + stripes('M45 29Q41 34 44 40M52 25Q48 32 52 39M59 23Q56 29 60 35M66 22Q63 26 66 31M82 25Q79 30 82 34M91 30Q87 35 90 39M97 38Q93 42 95 46M76 43Q73 48 76 52M84 41Q81 47 84 52M91 44Q89 48 92 51')
        + flecks('M49 34l2 2M56 30l1.500 2.500M63 38l2 1.500M70 24l2 2M75 33l2 1M86 33l1.500 2M93 45l2 1.500M56 43l2 1')
        + line('M66 55C60 46 67 36 79 36C89 36 95 43 96 50', EDGE, 0.8)
        + patch('M26 55.500C22 47 31 42 41 43C51 44 56 50 59 55.500Z', WHITE) + patch('M68 55.500C73 49 83 49 89 55.500Z', WHITE) + '</g>'
        + `<g transform="translate(31 41)"><g class="cat-head"><g class="eyes-shut">${catHead(asleep)}</g><g class="eyes-open" display="none">${catHead(open)}</g></g></g>`
        + paw(21, 53.500) + paw(38, 53.500)
        + `<g class="nap-tail">${tail('M98 47C100 57 82 53 60 53', 'M64 53H60', 6.800)}</g></g>`;

    // the play bow: chest nearly on the floor, front legs reaching out flat, the back sweeping up
    // to a high rump over upright hind legs
    const stretching = () => '<g class="pose-stretch" display="none">'
        + `<g class="tail">${tail('M93 14C104 9 104 -7 96 -12C91 -15 86 -12 88 -8', 'M96 -12C91 -15 86 -12 88 -8', 6.800)}</g>`
        // the two far legs, behind the body
        + path('M74 28C68 38 69 45 71 51C68 52 68 54.500 71 54.500H78C80 53 79 50 78 48C77 43 80 38 84 34Z', FUR_FAR)
        + path('M42 35C30 38 19 43 8 44.500C2 45 1 50 7 50.500C20 51 36 48 46 43Z', FUR_FAR)
        + `<ellipse cx="6.500" cy="47.700" rx="4" ry="2.500" fill="${SOCK_FAR}"/>` + `<ellipse cx="73" cy="53" rx="4.500" ry="2" fill="${SOCK_FAR}"/>`
        // the body, one line from the shoulders up over the back
        + path('M24 40C28 31 40 33 52 27C63 20 70 6 83 6C95 6 101 17 99 28C98 34 94 38 92 42L80 42C74 36 69 36 64 39C56 44 50 52 40 53C30 54 24 49 24 40Z', FUR)
        + patch('M66 14C72 7 84 9 84 16C83 23 73 21 69 24C63 26 61 19 66 14Z', GINGER)
        + stripes('M45 31Q45 38 50 42M53 27Q53 34 59 39M62 19Q62 27 68 31M71 10Q69 17 74 23M80 7Q78 14 82 19M90 9Q87 15 90 19')
        + flecks('M57 33l1.500 2M66 27l2 1.500M76 15l1 2.500M86 20l2 1')
        + patch('M64 39C56 44 50 52 40 53C34 53.500 29 52 27 48C36 51 45 47 51 43C56 39 60 38 64 39Z', WHITE)
        // near hind leg: a full thigh flowing out of the back, then down to the paw
        + patch('M74 23C76 11 95 11 99 24C101 33 96 37 94 41C92 45 93 48 93 51C94 54 91 55 88 55H83C80 54 81 51 84 50C85 47 84 44 82 41C76 37 72 31 74 23Z', FUR)
        + line('M99 24C101 33 96 37 94 41C92 45 93 48 93 51C94 54 91 55 88 55H83C80 54 81 51 84 50C85 47 84 44 82 41C77 37 73 32 74 24', EDGE, 0.8)
        + stripes('M92 19Q96 20 98 23M92 26Q96 27 99 29M90 33Q93 34 96 35')
        + patch('M84 50C81 51 80 54 83 55H89C93 55 94 53 93 50C90 51 87 51 84 50Z', WHITE)
        // near front leg, stretched out from the shoulder
        + patch('M50 36C40 44 24 46 4 49C-5 50 -5 55 1 55C18 55.500 40 55 54 45Z', FUR)
        + line('M50 36C40 44 24 46 4 49C-5 50 -5 55 1 55C18 55.500 40 55 52 46', EDGE, 0.8)
        + patch('M14 47.700L4 49C-5 50 -5 55 1 55L15 55C12 53 12 50 14 47.700Z', WHITE) + line('M-1 52.500v2M2.500 53v2', '#b3a99b', 0.6)
        + `<g transform="translate(33 29)">${catHead(squeezed, yawn)}</g></g>`;

    // sitting up: a soft pear shape, shoulders running into round haunches, tail curled beside her
    const sitting = () => '<g class="pose-sit" display="none">'
        + `<g class="tail">${tail('M70 52C84 58 95 50 91 40C90 36 85 36 85 40', 'M91 40C90 36 85 36 85 40', 6.800)}</g>`
        + path('M45 16C45 24 37 29 35 37C28 41 26 55.500 40 55.500H68C82 55.500 80 41 73 37C71 29 63 24 63 16C58 12 50 12 45 16Z', FUR)
        + patch('M66 34C73 33 78 40 76 46C73 50 67 48 66 43C64 39 63 35 66 34Z', GINGER)
        + stripes('M43 24Q45 27 48 28M39 31Q42 33 45 34M65 24Q63 27 60 28M69 31Q66 33 63 34M31 43Q35 43 38 45M30 48Q34 48 37 50M77 43Q73 43 70 45M78 48Q74 48 71 50')
        + flecks('M37 38l2 1.500M71 39l-2 1.500M41 45l1.500 2M67 50l-1.500 2')
        + line('M44 55C45 47 42 40 35 40M64 55C63 47 66 40 73 40', EDGE, 0.8)
        + paw(36, 54) + paw(72, 54)
        + '<path d="M47 30C46 38 48 45 47.500 52C45 55.500 53 56.500 54 53C55 56.500 63 55.500 60.500 52C60 45 62 38 61 30Z" fill="#fbf8f2"/>'
        + line('M54 38V53', '#cfc6b8', 0.8)
        + '<path class="chest" d="M54 20C48 22 44 27 46 33C49 39 59 39 62 33C64 27 60 22 54 20Z" fill="#fbf8f2" stroke="none"/>'
        + paw(50, 54) + paw(58, 54)
        + `<g transform="translate(54 12)"><g class="sit-head">${catHead(`<g class="sit-eyes">${open}</g>`)}</g></g></g>`;

    // ---- her walk ----
    // Each paw is planted for most of the step and slides back exactly as far as she moves forward,
    // then swings through in an arc. The four follow one another: near hind, near front, far hind,
    // far front. \`phase\` is how many steps she has taken.
    const STRIDE = 26, PLANTED = 0.66, GROUND = 53;
    const LEGS = { nb: [83, 23, 0, true], nf: [43, 25, 0.25, false], fb: [77, 24, 0.5, true], ff: [51, 25, 0.75, false] };
    function gait(phase, leg, dy = 0, amp = 1) {
        const [x, top, offset, hind] = LEGS[leg];
        const y = top + dy;
        const u = ((phase + offset) % 1 + 1) % 1;
        let px, lift = 0, curl = 0;
        if (u < PLANTED) {
            px = x - STRIDE / 2 + STRIDE * (u / PLANTED);
        } else {
            const v = (u - PLANTED) / (1 - PLANTED);
            px = x + STRIDE / 2 - STRIDE * v * v * (3 - 2 * v);
            lift = Math.sin(Math.PI * v ** 0.75); // picked up quickly, set down softly
            curl = Math.sin(Math.PI * v) * (1 - 1.25 * v);
        }
        // at a slower pace the steps are shorter and lower; at none she simply stands
        px = x + (px - x) * amp;
        lift *= amp;
        curl *= amp;
        const py = GROUND - lift * 6.5;
        const n = (v) => v.toFixed(1);
        // a hind leg has its knee forward and its hock back; a front paw folds back at the wrist
        const bend = hind ? `C${n(x - 11 + lift * 2)} ${n(y + 13)} ${n(px + 11 + lift * 3)} ${n(py - 13)}`
            : `C${n(x + 1.500)} ${n(y + 12)} ${n(px + 1 + lift * 9)} ${n(py - 10 - lift * 3)}`;
        return { d: `M${x} ${y}${bend} ${n(px)} ${n(py)}`, paw: `translate(${n(px)} ${n(py + 0.5)}) rotate(${n(curl * (hind ? 45 : 85))})` };
    }
    window.CatGait = { gait, stride: STRIDE / PLANTED };

    const walkLeg = (name, far) => {
        const { d, paw: at } = gait(0.1, name);
        const bone = (colour, wide, extra = '') => line(d, colour, wide, ` class="bone"${extra}`);
        // thicker at the thigh and shoulder than at the ankle
        const upper = ' pathLength="100" stroke-dasharray="38 200"';
        return `<g class="leg ${name}">` + (far ? bone(FUR_FAR, 8.600, upper) + bone(FUR_FAR, 5.400)
            // outlined only below the shoulder or thigh, so the top of the leg flows into her body
            : bone(EDGE, 7.400, ' pathLength="100" stroke-dasharray="62 200" stroke-dashoffset="-38"') + bone(FUR, 10.400, upper) + bone(FUR, 6.200))
            // the white sock: only the last part of the leg
            + (far ? '' : bone(WHITE, 6.200, ' pathLength="100" stroke-dasharray="34 200" stroke-dashoffset="-68"'))
            + `<g class="paw" transform="${at}"><ellipse rx="${far ? 4.2 : 5}" ry="${far ? 2.4 : 2.8}" fill="${far ? SOCK_FAR : WHITE}"/></g></g>`;
    };

    // A cat's chest is deep, her waist tucked up behind it, and her back dips between the shoulder
    // blades and the hips. f moves the shoulders, h the hips, and the middle follows both
    function torso(f = 0, h = 0) {
        const m = (f + h) / 2;
        const y = (v, d) => (v + d).toFixed(1);
        return {
            fur: `M24 ${y(14, f)}C30 ${y(7, f)} 42 ${y(6, f * 1.5)} 51 ${y(10, f)}C58 ${y(13, m)} 63 ${y(13, m)} 70 ${y(10, h)}C76 ${y(7, h)} 84 ${y(6, h)} 90 ${y(9, h)}C98 ${y(12, h)} 99 ${y(22, h)} 94 ${y(29, h)}C90 ${y(33, h)} 82 ${y(31, h)} 76 ${y(29, h)}C70 ${y(26, m)} 64 ${y(27, m)} 58 ${y(30, m)}C52 ${y(35, f)} 46 ${y(39, f)} 38 ${y(38, f)}C30 ${y(37, f)} 27 ${y(29, f)} 26 ${y(23, f)}C25 ${y(20, f)} 24 ${y(17, f)} 24 ${y(14, f)}Z`,
            belly: `M76 ${y(29, h)}C70 ${y(26, m)} 64 ${y(27, m)} 58 ${y(30, m)}C52 ${y(35, f)} 46 ${y(39, f)} 38 ${y(38, f)}C32 ${y(37, f)} 28 ${y(31, f)} 27 ${y(23, f)}C32 ${y(31, f)} 45 ${y(33, f)} 58 ${y(26, m)}C64 ${y(22, m)} 70 ${y(24, m)} 76 ${y(29, h)}Z`,
            stripes: `M47 ${y(9, f)}Q45 ${y(14, f)} 48 ${y(18, f)}M53 ${y(11, f)}Q50 ${y(17, f)} 54 ${y(23, f)}M59 ${y(12, m)}Q57 ${y(16, m)} 60 ${y(20, m)}M65 ${y(12, m)}Q62 ${y(18, m)} 66 ${y(23, m)}M71 ${y(10, h)}Q69 ${y(14, h)} 72 ${y(18, h)}`
        };
    }
    window.CatGait.torso = torso;

    // out for a stroll: side on, head turned to you, tail up, the body carried high
    const walking = () => '<g class="pose-walk" display="none">'
        + `<g class="tail">${tail('M93 14C105 12 99 -3 104 -11C106 -15 101 -17 99 -14', 'M104 -11C106 -15 101 -17 99 -14', 6.500)}</g>`
        + walkLeg('ff', true) + walkLeg('fb', true)
        + `<g class="trunk"><path class="fur" d="${torso().fur}" fill="${FUR}"/><path class="stripes" d="${torso().stripes}" stroke="${FUR_DARK}" stroke-width="1.6" stroke-linecap="round" fill="none"/><path class="belly" d="${torso().belly}" fill="${WHITE}" stroke="none"/></g>`
        + walkLeg('nf') + walkLeg('nb')
        + '<g class="haunch">' + patch('M82 10C90 7 96 13 96 21C96 28 91 33 86 35C82 36 79 36 77 35C75 31 76 23 77 17C78 13 80 11 82 10Z', FUR)
        + patch('M81 11C88 9 93 14 92 19C90 23 84 21 81 23C77 24 77 14 81 11Z', GINGER)
        + stripes('M88 14Q92 16 95 19M87 22Q91 23 95 25M85 28Q88 29 91 30') + line('M77 35C75 31 76 23 77 17', EDGE, 0.8) + line('M96 21C96 28 91 33 86 35', EDGE, 0.8) + '</g>'
        + `<g transform="translate(29 10)"><g class="walk-head">${catHead(open)}</g></g></g>`;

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

    // a daisy: eight petals round a yellow heart, at x,y
    const daisy = (x, y, r) => `<g transform="translate(${x} ${y})">` + Array.from({ length: 8 }, (_, i) =>
        `<ellipse cx="0" cy="${-r * 0.78}" rx="${r * 0.3}" ry="${r * 0.5}" transform="rotate(${i * 45})" fill="#ffffff"/>`).join('')
        + `<circle r="${r * 0.32}" fill="#e9b949"/></g>`;

    // a pot of daisies
    const flowersArt = () => '<g stroke="#4d8a4a" stroke-width="1.6" fill="none" stroke-linecap="round"><path d="M35 70C34 58 28 48 22 38M35 70C36 56 40 44 48 34M35 70C35 52 36 40 36 22M35 70C30 62 20 60 14 54M35 70C41 62 50 60 56 54"/></g>'
        + '<ellipse cx="25" cy="58" rx="7" ry="3" transform="rotate(-30 25 58)" fill="#5aa05a"/><ellipse cx="46" cy="60" rx="7" ry="3" transform="rotate(30 46 60)" fill="#5aa05a"/>'
        + daisy(22, 36, 10) + daisy(48, 32, 10) + daisy(36, 20, 11) + daisy(14, 52, 7) + daisy(56, 52, 7)
        + '<path d="M17 70H53L49 98H21Z" fill="#cf7650"/><rect x="14" y="66" width="42" height="8" rx="2" fill="#dd8a62"/><path d="M19 84H51" stroke="#a85a38" stroke-width="1" fill="none"/>';

    // a glass jar of sprigs, tied with twine
    const SPRIGS = [[20, 26], [24, 36], [36, 22], [38, 34], [46, 36], [26, 48]];
    const jarArt = () => '<g stroke="#4d8a4a" stroke-width="1.4" fill="none" stroke-linecap="round"><path d="M30 60C28 46 24 34 18 22M30 60C31 44 34 30 40 14M30 60C36 50 44 42 50 34"/></g>'
        + SPRIGS.map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="4.6" ry="2.2" transform="rotate(${i % 2 ? 40 : -40} ${x} ${y})" fill="#7bb06a"/>`).join('')
        + '<path d="M14 58H46V94Q46 98 42 98H18Q14 98 14 94Z" fill="#dcecf0" fill-opacity=".55" stroke="#8ea9b0" stroke-width="1.2"/>'
        + '<rect x="16" y="52" width="28" height="7" rx="2" fill="#dcecf0" fill-opacity=".7" stroke="#8ea9b0" stroke-width="1.2"/>'
        + '<path d="M16 62C24 66 36 66 44 62" stroke="#c79f45" stroke-width="2" fill="none"/><path d="M30 64L24 70M30 64L36 70" stroke="#c79f45" stroke-width="1.6" fill="none" stroke-linecap="round"/>';

    // a cup of pencils
    const pensArt = () => '<path d="M14 40L11 10L16 9L18 40Z" fill="#e0a23b"/><path d="M22 40L24 6L29 6L28 40Z" fill="#d45d5d"/><path d="M32 40L40 12L44 14L37 40Z" fill="#5b8fd0"/>'
        + '<path d="M11 10L13.500 3L16 9Z" fill="#f2d8b0"/><path d="M24 6L26.500 0L29 6Z" fill="#f2d8b0"/><path d="M40 12L44.500 6L44 14Z" fill="#f2d8b0"/>'
        + '<path d="M8 38H46L43 68Q43 70 41 70H13Q11 70 11 68Z" fill="#9a8fc4"/><path d="M27 62C21 57 20 51 24 50C26 50 27 52 27 53C27 52 28 50 30 50C34 51 33 57 27 62Z" fill="#fbf8f2"/>';

    const ART = {
        flowers: { name: 'Pot of daisies', w: 70, h: 100, svg: flowersArt() },
        jar: { name: 'Jar of sprigs', w: 60, h: 100, svg: jarArt() },
        pens: { name: 'Cup of pencils', w: 54, h: 72, svg: pensArt() },
        plant: { name: 'Plant', w: 62, h: 108, svg: plant() },
        lamp: { name: 'Lamp', w: 66, h: 132, svg: '<rect x="17" y="123" width="32" height="8" rx="3" fill="#a8854a"/><path d="M27 124C12 117 10 97 22 85C27 80 29 74 29 68H37C37 74 39 80 44 85C56 97 54 117 39 124Z" fill="#3f7f8c"/><path d="M21 92Q15 105 24 117" stroke="#fff" stroke-opacity=".4" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M15 103Q33 110 51 103" stroke="#d9b96a" stroke-width="1.5" fill="none"/><rect x="30" y="56" width="6" height="13" fill="#b8975a"/><ellipse class="bulb" cx="33" cy="61" rx="26" ry="3.5" fill="#fff6cf"/><path class="shade" d="M17 16H49L61 60Q33 66 5 60Z" fill="#f4d79a"/><path d="M41 16H49L61 60Q54 62 48 62Z" fill="#8a5a20" opacity=".22"/><path d="M19 17L10 60M26 17L21 62M33 17V63M40 17L45 62M47 17L56 60" stroke="#b88a42" stroke-opacity=".4" fill="none"/><path d="M17 16H49" stroke="#b8894a" stroke-width="3" stroke-linecap="round"/><path d="M5 60Q33 66 61 60" stroke="#b8894a" stroke-width="3" fill="none"/><path d="M33 15V10" stroke="#b8975a" stroke-width="2"/><circle cx="33" cy="9" r="3" fill="#b8975a"/>' },
        cat: { name: 'Sleeping cat', w: 108, h: 58, svg: curled() + stretching() + sitting() + walking() },
        ivy: { name: 'Trailing ivy', w: 70, h: 120, svg: trailingIvy() },
        bookend: { name: 'Bookend', w: 40, h: 90, svg: '<path d="M7 82V9Q7 5 12 6C28 12 35 42 35 82Z" fill="#d8d3ca"/><path d="M10 20Q18 30 14 40T24 62Q27 70 25 80M7 58Q13 62 12 72M18 14Q22 24 31 34" stroke="#8d8a86" stroke-opacity=".65" stroke-width=".8" fill="none"/><path d="M10 9V80" stroke="#fff" stroke-opacity=".6" stroke-width="2"/><circle cx="21" cy="56" r="8" fill="#b8975a"/><circle cx="21" cy="56" r="5" fill="#8d6a32"/><path d="M21 52L22.5 55L26 56L22.5 57L21 60L19.5 57L16 56L19.5 55Z" fill="#e8cd7c"/><rect x="2" y="81" width="36" height="7" rx="1.5" fill="#b8975a"/><path d="M4 83H36" stroke="#fff" stroke-opacity=".35"/>' },
        candle: { name: 'Candle', w: 34, h: 82, svg: '<path d="M2 75Q3 82 17 82Q31 82 32 75Z" fill="#8f6628"/><ellipse cx="17" cy="75" rx="15" ry="3.6" fill="#c0924a"/><path d="M28 74C35 73 34 65 27 68" stroke="#a87d36" stroke-width="2" fill="none"/><path d="M10 33Q17 30 24 33V74Q17 77 10 74Z" fill="#efe3c8"/><ellipse cx="17" cy="33" rx="7" ry="2.3" fill="#fff0d0"/><path d="M10 33Q9 41 11.5 45Q13.8 46 13 40V34.5ZM20.5 34.5V50Q22 53.5 23.5 50L24 33Z" fill="#faf2df"/><rect x="11" y="71" width="12" height="5" rx="1" fill="#a87d36"/><path d="M17 33Q16.4 29 17.4 25" stroke="#3a2a1a" stroke-width="1.4" fill="none"/><g class="flame"><path d="M17 5C24 14 23.5 27 17 28C10.5 27 10 16 17 5Z" fill="#ffb03a"/><path d="M17 13C21 19 20.5 26.5 17 26.5C13.5 26.5 13 20 17 13Z" fill="#ffd27a"/><ellipse cx="17" cy="23" rx="1.8" ry="3" fill="#fff6cf"/></g>' },
        globe: { name: 'Globe', w: 68, h: 102, svg: '<ellipse cx="34" cy="98" rx="20" ry="4" fill="#6b4528"/><path d="M31 75H37L38.5 97H29.5Z" fill="#a9813f"/><path d="M45 14.8A32 32 0 0 1 19 73.2" stroke="#c79f45" stroke-width="3.5" stroke-linecap="round" fill="none"/><path d="M45 14.8L42 21.5M19 73.2L22 66.5" stroke="#c79f45" stroke-width="2.5"/><circle cx="32" cy="44" r="27" fill="#3f78a8"/><clipPath id="globe-sea"><circle cx="32" cy="44" r="27"/></clipPath><g clip-path="url(#globe-sea)"><g class="land"><path id="globe-land" d="M29 21Q35 17 41 21L38 25L44 27L40 32L35 31L32 35L28 31L31 28L27 26ZM31 37Q38 34 42 39L49 40Q48 46 44 48L42 57Q38 63 36 56L35 48Q29 46 30 41ZM11 30Q15 23 22 23L24 27L19 30L20 35L16 37L12 35ZM16 43Q22 43 24 49L21 54L20 63Q17 64 16 59L13 51Q13 45 16 43ZM50 54Q55 53 54 58L49 61Q47 57 50 54Z" fill="#8cb56a"/><use href="#globe-land" x="54"/></g></g><g fill="none" stroke="#fff" stroke-opacity=".2" stroke-width=".6"><ellipse cx="32" cy="44" rx="13" ry="27"/><path d="M5 44H59M9 31H55M9 57H55M32 17V71"/></g><path d="M13 35Q18 22 31 20" stroke="#fff" stroke-opacity=".4" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="45.5" cy="14" r="2.5" fill="#e8cd7c"/>' },
        teacup: { name: 'Cup of tea', w: 60, h: 66, svg: '<g class="steam" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".55"><path d="M20 24q-6-7 0-13t0-10"/><path d="M34 24q-6-7 0-13t0-10"/></g><ellipse cx="28" cy="62" rx="27" ry="4" fill="#d9cdb8"/><path d="M8 32h40q0 28-20 28T8 32z" fill="#f4ece0"/><path d="M47 37q14 0 10 9t-14 8" stroke="#f4ece0" stroke-width="4" fill="none"/><path d="M10 40h36" stroke="#7a9bc4" stroke-width="3"/><ellipse cx="28" cy="32" rx="20" ry="3.5" fill="#f4ece0"/><ellipse cx="28" cy="32.5" rx="17" ry="2.5" fill="#a4571f"/><path d="M13 37q1 16 9 21" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/><path d="M10 43h36" stroke="#c79f45" stroke-width=".8"/>' },
        hourglass: { name: 'Hourglass', w: 48, h: 94, svg: '<path d="M10 11H38C38 32 26 40 26 47S38 62 38 83H10C10 62 22 54 22 47S10 32 10 11Z" fill="#cfe8ee" opacity=".45"/><clipPath id="hg-glass"><path d="M10 11H38C38 32 26 40 26 47S38 62 38 83H10C10 62 22 54 22 47S10 32 10 11Z"/></clipPath><g clip-path="url(#hg-glass)"><path class="sand-top" d="M8 15Q24 20 40 15V47H8Z" fill="#e0b867"/><path class="grain" d="M24 44V82" stroke="#e0b867" stroke-width="1.6" stroke-dasharray="3 4"/><path class="sand-bottom" style="scale:1 .04" d="M8 83V68C16 66 21 49 24 49C27 49 32 66 40 68V83Z" fill="#e0b867"/></g><path d="M14 14Q13 30 22 41M22 53Q14 64 14 78" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" stroke-linecap="round" fill="none"/><path d="M6 11V83M42 11V83" stroke="#9a7338" stroke-width="3"/><ellipse cx="6" cy="47" rx="3" ry="6" fill="#a9813f"/><ellipse cx="42" cy="47" rx="3" ry="6" fill="#a9813f"/><circle cx="6" cy="22" r="2.6" fill="#a9813f"/><circle cx="42" cy="22" r="2.6" fill="#a9813f"/><circle cx="6" cy="72" r="2.6" fill="#a9813f"/><circle cx="42" cy="72" r="2.6" fill="#a9813f"/><rect x="2" y="2" width="44" height="8" rx="3" fill="#7d5a2a"/><rect x="5" y="9" width="38" height="3.5" fill="#a9813f"/><rect x="5" y="81.5" width="38" height="3.5" fill="#a9813f"/><rect x="2" y="84" width="44" height="8" rx="3" fill="#7d5a2a"/><path d="M5 4H43M5 86.5H43" stroke="#fff" stroke-opacity=".3"/>' },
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
        owl: [106, 159], frame: [140, 174], lantern: [86, 183], pumpkin: [150, 122], clock: [135, 154],
        flowers: [104, 148], jar: [88, 147], pens: [74, 100]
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
        owl: [80.5, 28, 22], frame: [89, 37, 33], lantern: [95, 23, 17], pumpkin: [62, 38, 30], clock: [80, 35, 33],
        flowers: [98, 35, 20], jar: [98, 30, 16], pens: [70, 27, 19]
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

    // Ink drawing: every fill turns white and every shape gets a black outline, like a colouring page.
    // Dark parts (eyes, stripes, outlines) stay dark.
    const luminance = (hex) => {
        const c = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
        return 0.299 * parseInt(c.slice(1, 3), 16) + 0.587 * parseInt(c.slice(3, 5), 16) + 0.114 * parseInt(c.slice(5, 7), 16);
    };
    const GREY = { '#66594c': '#d6d6d6' }; // the far side of the cat, so it can be told from the near side
    const INNER = ['#867665', '#fbf8f2']; // the fill of her legs, drawn as a thick line on a darker one
    const OUTLINES = ['#5d5045']; // the cat's outline colour is a mid brown but must stay dark
    const DARK = '#1b1b1b';
    function inkify(svg) {
        const tone = (hex) => GREY[hex.toLowerCase()] || (OUTLINES.includes(hex.toLowerCase()) || luminance(hex) < 62 ? DARK : '#ffffff');
        return svg
            .replace(/fill="url\(#[^"]*\)"/g, 'fill="#ffffff"')
            .replace(/fill="(#[0-9a-fA-F]{3,6})"/g, (m, hex) => `fill="${tone(hex)}"`)
            // a coloured line becomes black; only white and the cat's own fur colours (her inner legs) stay light
            .replace(/stroke="(#[0-9a-fA-F]{3,6})"/g, (m, hex) => `stroke="${GREY[hex.toLowerCase()] || (INNER.includes(hex.toLowerCase()) || luminance(hex) > 215 ? '#ffffff' : DARK)}"`)
            // a shape with a fill and no stroke of its own gets an outline
            .replace(/<(path|rect|circle|ellipse|polygon)\b([^<>]*?)(\/?)>/g, (m, tag, attrs, close) => (/fill="#/.test(attrs) && !/stroke=/.test(attrs)
                ? `<${tag}${attrs} stroke="${DARK}" stroke-width="1" stroke-linejoin="round"${close}>` : m));
    }

    function draw(type, ink = false) {
        const item = ART[type];
        const w = SIZES[type][0];
        const [bottom, middle, half] = FOOT[type];
        // the cat is drawn flat on purpose, so she gets no shading
        const { defs, art } = ink ? { defs: '', art: inkify(item.svg) } : type === 'cat' ? { defs: '', art: item.svg } : shaded(type, item.svg, item.w, bottom);
        // one soft shadow where it stands, leaning away from the light
        const soft = `<radialGradient id="${type}-shadow"><stop offset=".45" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`;
        const shadow = ink ? '' : `<ellipse cx="${middle + 2}" cy="${bottom - 0.5}" rx="${half * 1.3}" ry="3" fill="url(#${type}-shadow)"/>`;
        return {
            // the box ends where the drawing touches, so it stands on the plank
            name: item.name, w, h: Math.round(w * bottom / item.w),
            svg: `<svg viewBox="0 0 ${item.w} ${bottom}" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><defs>${defs}${soft}</defs>${shadow}${art}</svg>`
        };
    }

    window.DecorInk = Object.fromEntries(Object.keys(ART).map((type) => [type, draw(type, true)]));
    return Object.fromEntries(Object.keys(ART).map((type) => [type, draw(type)]));
})();
