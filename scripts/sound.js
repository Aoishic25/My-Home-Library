// Soft sounds for the room: a crackling fire or falling rain. They are made with the
// browser's own audio, so there is nothing to download, and they start only when chosen.
(() => {
    const select = document.getElementById('sound');
    const slider = document.getElementById('sound-volume');
    if (!select || !slider) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
        select.disabled = true;
        slider.disabled = true;
        return;
    }

    let ctx = null;
    let master = null;
    let noise = null;
    let current = null; // { bus, sources, timer }

    const saved = Number(localStorage.getItem('soundVolume'));
    slider.value = Number.isFinite(saved) && localStorage.getItem('soundVolume') !== null ? saved : 50;

    function whiteNoise() {
        const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        return buffer;
    }

    // noise, through a filter, at a level: one strand of a sound
    function strand(bus, sources, type, frequency, q, level) {
        const source = ctx.createBufferSource();
        source.buffer = noise;
        source.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = type;
        filter.frequency.value = frequency;
        filter.Q.value = q;
        const gain = ctx.createGain();
        gain.gain.value = level;
        source.connect(filter).connect(gain).connect(bus);
        source.start(0, Math.random() * 1.5);
        sources.push(source);
        return gain;
    }

    // the snap of a burning log: a few milliseconds of noise
    function pop(bus) {
        const t = ctx.currentTime;
        const source = ctx.createBufferSource();
        source.buffer = noise;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 700 + Math.random() * 3800;
        filter.Q.value = 1 + Math.random() * 3;
        const gain = ctx.createGain();
        const peak = Math.random() < 0.12 ? 1.1 : 0.12 + Math.random() * 0.45;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(peak, t + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.02 + Math.random() * 0.06);
        source.connect(filter).connect(gain).connect(bus);
        source.start(t, Math.random() * 1.5, 0.15);
    }

    const sounds = {
        rain(bus, sources) {
            const patter = strand(bus, sources, 'bandpass', 2600, 0.35, 0.5);
            strand(bus, sources, 'highpass', 7000, 0.7, 0.07);
            strand(bus, sources, 'lowpass', 380, 0.7, 0.22);
            // the rain comes and goes a little
            const swell = ctx.createOscillator();
            const depth = ctx.createGain();
            swell.frequency.value = 0.11;
            depth.gain.value = 0.12;
            swell.connect(depth).connect(patter.gain);
            swell.start();
            sources.push(swell);
        },
        fire(bus, sources, state) {
            const roar = strand(bus, sources, 'lowpass', 190, 0.8, 0.55);
            strand(bus, sources, 'bandpass', 5200, 0.8, 0.035);
            const crackle = () => {
                pop(bus);
                roar.gain.setTargetAtTime(0.45 + Math.random() * 0.2, ctx.currentTime, 0.2);
                // snaps come in little runs
                state.timer = setTimeout(crackle, Math.random() < 0.3 ? 15 + Math.random() * 50 : 90 + Math.random() * 450);
            };
            crackle();
        }
    };

    function stopSound(sound) {
        if (!sound) return;
        clearTimeout(sound.state.timer);
        sound.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
        setTimeout(() => { sound.sources.forEach((s) => { try { s.stop(); } catch { /* already stopped */ } }); sound.bus.disconnect(); }, 900);
    }

    function setVolume() {
        localStorage.setItem('soundVolume', slider.value);
        if (master) master.gain.setTargetAtTime((slider.value / 100) ** 2, ctx.currentTime, 0.05);
    }

    function choose(mode) {
        if (mode !== 'off' && !ctx) {
            ctx = new AudioContextClass();
            master = ctx.createGain();
            master.connect(ctx.destination);
            noise = whiteNoise();
            setVolume();
        }
        stopSound(current);
        current = null;
        if (mode === 'off') {
            setTimeout(() => { if (select.value === 'off' && ctx) ctx.suspend(); }, 1000);
            return;
        }
        ctx.resume();
        const bus = ctx.createGain();
        bus.gain.value = 0;
        bus.connect(master);
        current = { bus, sources: [], state: {} };
        sounds[mode](bus, current.sources, current.state);
        bus.gain.setTargetAtTime(1, ctx.currentTime, 0.3);
    }

    select.onchange = () => choose(select.value);
    slider.oninput = setVolume;
    // no sound from a tab nobody is looking at
    document.addEventListener('visibilitychange', () => {
        if (!ctx || select.value === 'off') return;
        if (document.hidden) ctx.suspend(); else ctx.resume();
    });
})();
