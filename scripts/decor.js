// The shelf decorations: line art, given light, shade and a shadow to stand in.
// `box` is the drawing's own coordinates; `w` and `h` are its size beside the books.
window.Decor = (() => {
    // one pointed, lobed leaf with its midrib, hanging from 0,0
    const leaf = (x, y, turn, size, colour) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn}) scale(${size})">`
        + `<path d="M0 0C-3-2-8 0-7 4q-3 3 1 5q1 4 6 6q5-2 6-6q4-2 1-5c1-4-4-6-7-4z" fill="${colour}"/>`
        + '<path d="M0 1v12M0 6l-4-2M0 8l4-2" stroke="#d8efc4" stroke-opacity=".55" stroke-width=".6" fill="none"/></g>';

    // a stem along a curve, with leaves to either side that get smaller towards the tip
    function strand(curve, count, late) {
        const [a, b, c, d] = curve;
        const at = (t, i) => (1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i];
        const leaves = Array.from({ length: count }, (_, n) => {
            const t = (n + 1) / count;
            const side = n % 2 ? 1 : -1;
            return leaf(at(t, 0), at(t, 1), side * (35 + (n * 17) % 30), (0.75 - t * 0.28).toFixed(2), ['#4f8a4b', '#6da85f', '#3f7440'][n % 3]);
        }).join('');
        return `<g class="vine${late ? ' late' : ''}"><path d="M${a}C${b} ${c} ${d}" fill="none" stroke="#3f6e3c" stroke-width="1.2"/>${leaves}</g>`;
    }

    function trailingIvy() {
        const crown = [[20, 31, 70], [27, 24, 150], [35, 21, 185], [43, 24, 215], [49, 31, 290], [29, 30, 130], [40, 29, 235], [34, 27, 175]]
            .map(([x, y, turn], n) => leaf(x, y, turn, 0.85, ['#4f8a4b', '#6da85f', '#3f7440'][n % 3])).join('');
        return strand([[24, 34], [2, 34], [14, 78], [8, 114]], 11)
            + '<path d="M18 34h30l-4 26H22z" fill="#b5653a"/><path d="M16 32h34v6H16z" fill="#c8774a"/>'
            + strand([[43, 35], [68, 36], [50, 70], [59, 102]], 9, true)
            + strand([[30, 36], [20, 44], [32, 54], [27, 68]], 4, true)
            + crown;
    }

    const ART = {
        plant: { name: 'Plant', w: 62, h: 108, svg: '<path d="M14 66h34l-5 40H19z" fill="#b5603b"/><path d="M11 60h40v9H11z" fill="#cc7047"/><g fill="#4f8a52"><g class="leaf"><ellipse cx="31" cy="34" rx="8" ry="28"/></g><g class="leaf late"><ellipse cx="17" cy="44" rx="7" ry="22" transform="rotate(-36 17 44)"/></g><g class="leaf later"><ellipse cx="45" cy="44" rx="7" ry="22" transform="rotate(36 45 44)"/></g></g>' },
        lamp: { name: 'Lamp', w: 66, h: 132, svg: '<ellipse cx="33" cy="127" rx="20" ry="4" fill="#8d7441"/><path d="M31 56h4v70h-4z" fill="#b8975a"/><path d="M15 18h36l12 40H3z" fill="#f4d79a"/><path d="M15 18h36l2 6H13z" fill="#fff0c4"/><path class="bulb" d="M8 58h50l-4 7H12z" fill="#fff6cf"/>' },
        cat: { name: 'Sleeping cat', w: 108, h: 58, svg: '<g class="breathe"><ellipse cx="58" cy="38" rx="40" ry="19" fill="#d08a4a"/><path d="M44 22q4 14 0 30M62 20q4 16 0 34M80 25q3 11 0 24" stroke="#a9672f" stroke-width="4" fill="none"/><circle cx="24" cy="36" r="17" fill="#d99657"/><path d="M11 26l1-16 12 10zM27 20l12-9-1 17z" fill="#d99657"/><path d="M15 36q4 3 8 0M28 36q4 3 8 0" stroke="#3b2414" stroke-width="1.6" fill="none"/><path d="M23 43l3 2 3-2" stroke="#3b2414" stroke-width="1.4" fill="none"/></g><path class="tail" d="M92 44q16 2 8 9-12 3-50 0" stroke="#c07b3d" stroke-width="7" stroke-linecap="round" fill="none"/>' },
        ivy: { name: 'Trailing ivy', w: 70, h: 120, svg: trailingIvy() },
        bookend: { name: 'Bookend', w: 40, h: 90, svg: '<path d="M4 2h10v76h24v10H4z" fill="#2f3238"/><path d="M6 4h3v72H6z" fill="#6c727c"/>' },
        candle: { name: 'Candle', w: 34, h: 82, svg: '<path class="flame" d="M17 4c9 13 7 22 0 22S8 17 17 4z" fill="#ffc857"/><rect x="8" y="30" width="18" height="48" rx="3" fill="#f3ead8"/><path d="M17 24v8" stroke="#333" stroke-width="2"/><ellipse cx="17" cy="79" rx="15" ry="3" fill="#8d7441"/>' },
        globe: { name: 'Globe', w: 68, h: 102, svg: '<ellipse cx="34" cy="98" rx="20" ry="4" fill="#5a3a20"/><path d="M31 76h6v20h-6z" fill="#8d6a32"/><path d="M52 14A34 34 0 0 1 20 74" stroke="#c79f45" stroke-width="4" fill="none"/><circle cx="32" cy="44" r="27" fill="#4a7fa8"/><path d="M14 30q12-12 24-6t2 16q-12 0-12 10t-12 2zM40 48q14-4 16 4t-12 16q-8-6-4-20z" fill="#7fae6a"/><circle cx="23" cy="33" r="9" fill="#fff" opacity=".18"/>' },
        teacup: { name: 'Cup of tea', w: 60, h: 66, svg: '<g class="steam" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".55"><path d="M20 24q-6-7 0-13t0-10"/><path d="M34 24q-6-7 0-13t0-10"/></g><ellipse cx="28" cy="62" rx="27" ry="4" fill="#d9cdb8"/><path d="M8 32h40q0 28-20 28T8 32z" fill="#f4ece0"/><path d="M47 37q14 0 10 9t-14 8" stroke="#f4ece0" stroke-width="4" fill="none"/><path d="M10 40h36" stroke="#7a9bc4" stroke-width="3"/>' },
        hourglass: { name: 'Hourglass', w: 48, h: 94, svg: '<path d="M4 2h40v8H4zM4 84h40v8H4z" fill="#8d6a32"/><path d="M10 10h28c0 22-12 30-12 37s12 15 12 37H10c0-22 12-30 12-37S10 32 10 10z" fill="#cfe8ee" opacity=".55"/><path d="M15 22h18c-3 10-7 14-9 22-2-8-6-12-9-22zM13 84q11-26 22 0z" fill="#e0b867"/><path class="grain" d="M24 46v24" stroke="#e0b867" stroke-width="2" stroke-dasharray="3 4"/>' },
        orb: { name: 'Crystal ball', w: 66, h: 80, svg: '<path d="M16 60h34l8 18H8z" fill="#4a3060"/><path d="M14 74h38" stroke="#c79f45" stroke-width="3"/><circle cx="33" cy="36" r="28" fill="#8f7bd6" opacity=".85"/><g class="swirl" fill="none" stroke="#e8dcff" stroke-width="2.5" stroke-linecap="round" opacity=".75"><path d="M18 40q6-18 24-12"/><path d="M48 34q-4 20-24 14"/></g><ellipse cx="23" cy="22" rx="7" ry="10" fill="#fff" opacity=".45" transform="rotate(35 23 22)"/>' },
        owl: { name: 'Owl', w: 56, h: 84, svg: '<path d="M8 40q0-32 20-32t20 32v16q0 22-20 22T8 56z" fill="#8a6748"/><path d="M11 16L8 2l14 8zM45 16l3-14-14 8z" fill="#8a6748"/><ellipse cx="28" cy="58" rx="13" ry="17" fill="#d9bd93"/><g class="blink"><circle cx="19" cy="30" r="9" fill="#fff3c4"/><circle cx="37" cy="30" r="9" fill="#fff3c4"/><circle cx="19" cy="30" r="4" fill="#20140b"/><circle cx="37" cy="30" r="4" fill="#20140b"/></g><path d="M28 36l-4 6 4 5 4-5z" fill="#e09a3e"/><path d="M18 78h8M30 78h8" stroke="#e09a3e" stroke-width="5" stroke-linecap="round"/>' },
        frame: { name: 'Framed picture', w: 74, h: 92, svg: '<rect x="3" y="3" width="68" height="86" rx="3" fill="#c79f45"/><rect x="10" y="10" width="54" height="72" fill="#9fd0e6"/><circle cx="48" cy="28" r="8" fill="#ffe08a"/><path d="M10 66l18-24 14 18 8-10 14 16v16H10z" fill="#5f8f6a"/><path d="M10 72q20-10 54 0v10H10z" fill="#3f6e4c"/>' },
        lantern: { name: 'Lantern', w: 46, h: 98, svg: '<path d="M16 14q7-18 14 0" stroke="#2f3238" stroke-width="3" fill="none"/><path d="M8 26l15-13 15 13z" fill="#2f3238"/><rect x="10" y="26" width="26" height="58" fill="#ffd27a" opacity=".55"/><path class="flame" d="M23 46c8 11 6 20 0 20s-8-9 0-20z" fill="#ffb03a"/><path d="M10 26v58M36 26v58M23 26v14" stroke="#2f3238" stroke-width="3"/><rect x="6" y="84" width="34" height="11" rx="2" fill="#2f3238"/>' },
        pumpkin: { name: 'Pumpkin', w: 76, h: 62, svg: '<path d="M36 14q0-12 10-12l1 5q-5 1-5 9z" fill="#5f7a3a"/><ellipse cx="22" cy="38" rx="19" ry="22" fill="#d9731f"/><ellipse cx="54" cy="38" rx="19" ry="22" fill="#d9731f"/><ellipse cx="38" cy="38" rx="20" ry="24" fill="#ec8a2e"/><path d="M38 16q-10 22 0 44M38 16q10 22 0 44" stroke="#c2661a" stroke-width="2" fill="none"/>' },
        clock: { name: 'Mantel clock', w: 70, h: 80, svg: '<path d="M6 76V36a29 29 0 0 1 58 0v40z" fill="#5f3d29"/><rect x="2" y="73" width="66" height="7" rx="2" fill="#3d2618"/><circle cx="35" cy="39" r="23" fill="#f6efdd" stroke="#c79f45" stroke-width="3"/><path d="M35 20v4M35 54v4M16 39h4M50 39h4" stroke="#333" stroke-width="2"/><path class="hand hour" d="M35 39V27" stroke="#222" stroke-width="3" stroke-linecap="round"/><path class="hand minute" d="M35 39V22" stroke="#222" stroke-width="2" stroke-linecap="round"/>' }
    };

    // size on the shelf, next to books 160 to 215 tall
    const SIZES = {
        plant: [112, 195], lamp: [107, 214], cat: [190, 102], ivy: [120, 206], bookend: [70, 158],
        candle: [58, 140], globe: [128, 192], teacup: [95, 105], hourglass: [80, 157], orb: [116, 140],
        owl: [106, 159], frame: [140, 174], lantern: [86, 183], pumpkin: [150, 122], clock: [135, 154]
    };

    // fine detail drawn over the shaded shapes
    const DETAIL = {
        plant: '<ellipse cx="31" cy="66" rx="17" ry="3" fill="#3d2a1c"/><path d="M12 63h38" stroke="#fff" stroke-opacity=".3"/><g stroke="#cfe8c0" stroke-opacity=".5" fill="none" stroke-width=".8"><g class="leaf"><path d="M31 60V9"/></g><g class="leaf late"><path d="M29 62L6 29"/></g><g class="leaf later"><path d="M33 62l23-33"/></g></g>',
        cat: '<g class="breathe"><path d="M14 25l1-9 6 6zM29 19l7-6-1 9z" fill="#f0b3a0"/><ellipse cx="62" cy="47" rx="22" ry="8" fill="#f2d3ab" opacity=".55"/><ellipse cx="24" cy="43" rx="8" ry="5" fill="#f6e0c2"/><path d="M21 40h6l-3 3z" fill="#c9675c"/><path d="M17 43L2 40M17 45L3 47M31 43l15-3M31 45l14 2" stroke="#fff" stroke-opacity=".8" stroke-width=".6"/><ellipse cx="33" cy="53" rx="9" ry="4" fill="#e8b47c"/></g>',
        globe: '<g fill="none" stroke="#fff" stroke-opacity=".28" stroke-width=".7"><ellipse cx="32" cy="44" rx="13" ry="27"/><path d="M5 44h54M10 30h44M10 58h44M32 17v54"/></g><circle cx="52" cy="14" r="2.5" fill="#e8cd7c"/><circle cx="20" cy="74" r="2.5" fill="#e8cd7c"/>',
        teacup: '<ellipse cx="28" cy="32" rx="20" ry="3.5" fill="#f4ece0"/><ellipse cx="28" cy="32.5" rx="17" ry="2.5" fill="#a4571f"/><path d="M13 37q1 16 9 21" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/><path d="M10 43h36" stroke="#c79f45" stroke-width=".8"/>',
        hourglass: '<path d="M6 10v74M42 10v74" stroke="#a9813f" stroke-width="3"/><path d="M15 14q-1 16 7 27M22 53q-7 12-7 25" stroke="#fff" stroke-width="1.6" fill="none" opacity=".75"/><path d="M4 4h40M4 86h40" stroke="#fff" stroke-opacity=".35"/>',
        orb: '<g fill="#fff"><circle cx="42" cy="24" r="1.2"/><circle cx="26" cy="46" r=".9"/><circle cx="47" cy="44" r="1"/><circle cx="35" cy="17" r=".7"/></g><path d="M52 50q-8 14-25 13" stroke="#fff" stroke-width="1.5" fill="none" opacity=".35"/>',
        owl: '<g fill="none" stroke="#8a6748" stroke-width="1"><path d="M20 52q4 4 8 0t8 0M18 60q5 4 10 0t10 0M20 68q4 4 8 0t8 0"/><path d="M11 44q-1 14 8 24M45 44q1 14-8 24" stroke="#5f432d" stroke-width="2"/></g><g fill="#fff"><circle cx="17" cy="28" r="1.5"/><circle cx="35" cy="28" r="1.5"/></g>',
        frame: '<rect x="7" y="7" width="60" height="78" fill="none" stroke="#7a5c1e" stroke-width="2"/><rect x="5" y="5" width="64" height="82" fill="none" stroke="#fff0b8" stroke-opacity=".6"/><path d="M12 12h26L12 52z" fill="#fff" opacity=".14"/>',
        lantern: '<path d="M14 30v50" stroke="#fff" stroke-width="2.5" opacity=".4"/><circle cx="23" cy="13" r="2.5" fill="#777d86"/><path d="M11 26h24" stroke="#fff" stroke-opacity=".3"/>',
        pumpkin: '<ellipse cx="28" cy="27" rx="7" ry="4" fill="#fff" opacity=".22" transform="rotate(-30 28 27)"/><path d="M36 16q8-2 14 4q-9 3-14-4z" fill="#6f8f45"/>',
        clock: '<g stroke="#555" stroke-width=".7"><path d="M45 22l-1.5 2.5M52 30l-2.500 1.500M52 48l-2.500-1.500M45 56l-1.500-2.500M25 56l1.500-2.500M18 48l2.500-1.500M18 30l2.500 1.500M25 22l1.500 2.500"/></g><circle cx="35" cy="39" r="2" fill="#c79f45"/><path d="M19 32q6-13 19-13" stroke="#fff" stroke-width="3" fill="none" opacity=".5"/><path d="M10 68h50M10 71h50" stroke="#8a5d3c" stroke-width=".8"/>',
        candle: '<path d="M8 31q9-4 18 0v4q-3 1-3 9q-2 3-3 0v-7q-4-1-6 1v13q-2 3-4 0V35z" fill="#fffaf0"/><ellipse cx="17" cy="31" rx="9" ry="2" fill="#e7d9bd"/>',
        lamp: '<path d="M18 20l-8 36M27 19l-3 38M39 19l3 38M48 20l8 36" stroke="#c99f55" stroke-opacity=".5" fill="none"/><path d="M3 58h60" stroke="#b8975a" stroke-width="2"/><circle cx="33" cy="15" r="3" fill="#b8975a"/>',
        bookend: '<path d="M14 80h24" stroke="#fff" stroke-opacity=".3"/><circle cx="9" cy="72" r="2" fill="#9aa1ab"/>'
    };

    // the ivy trails from a pot, so it needs something to stand on
    const BEHIND = { ivy: '<path d="M18 60h30v5H18z" fill="#8a5d3c"/><path d="M22 65h4l-3 55h-4zM40 65h4l3 55h-4z" fill="#6b4528"/>' };

    const mix = (hex, to, amount) => '#' + [0, 2, 4].map((i) => {
        const v = parseInt(hex.slice(i, i + 2), 16);
        return Math.round(v + (to - v) * amount).toString(16).padStart(2, '0');
    }).join('');

    // Where each drawing meets the shelf, and the middle and half-width of what touches it
    const FOOT = {
        plant: [106, 31, 14], lamp: [131, 33, 20], cat: [57, 56, 44], ivy: [120, 31, 14], bookend: [88, 21, 18],
        candle: [82, 17, 15], globe: [102, 34, 20], teacup: [66, 28, 26], hourglass: [92, 24, 20], orb: [78, 33, 24],
        owl: [80.5, 28, 16], frame: [89, 37, 33], lantern: [95, 23, 17], pumpkin: [62, 38, 30], clock: [80, 35, 33]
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
        const { defs, art } = shaded(type, (BEHIND[type] || '') + item.svg, item.w, bottom);
        // one soft shadow where it stands, leaning away from the light
        const soft = `<radialGradient id="${type}-shadow"><stop offset=".45" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`;
        const shadow = `<ellipse cx="${middle + 2}" cy="${bottom - 0.5}" rx="${half * 1.3}" ry="3" fill="url(#${type}-shadow)"/>`;
        return {
            // the box ends where the drawing touches, so it stands on the plank
            name: item.name, w, h: Math.round(w * bottom / item.w),
            svg: `<svg viewBox="0 0 ${item.w} ${bottom}" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><defs>${defs}${soft}</defs>${shadow}${art}${DETAIL[type] || ''}</svg>`
        };
    }

    return Object.fromEntries(Object.keys(ART).map((type) => [type, draw(type)]));
})();
