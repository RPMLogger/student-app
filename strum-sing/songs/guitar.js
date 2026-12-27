/* Strum & Sing — chord shapes + strum sound: recorded steel-string guitar notes (samples/guitar, Fluid R3 GM,
   CC BY 3.0), one per string, staggered into a strum. Until they have loaded, a Karplus–Strong pluck stands in.
   Guitar.shape('G/F#')                     → frets low E → high e, null = not played
   Guitar.strum(t, chord, kind, shift)      kind D / U / B / X ; shift = semitones (tuning + capo)
   Guitar.click(t, accent)                  metronome */
window.Guitar = (() => {
  const TUNE = [40, 45, 50, 55, 59, 64];              // E2 A2 D3 G3 B3 E4
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const OPEN_SRC = {
    'A': 'x02220', 'Am': 'x02210', 'A7': 'x02020', 'Am7': 'x02010', 'Amaj7': 'x02120', 'Asus2': 'x02200',
    'Asus4': 'x02230', 'A7sus4': 'x02030', 'Aadd9': 'x02420', 'A6': 'x02222', 'Am6': 'x02212',
    'B7': 'x21202',
    'C': 'x32010', 'C7': 'x32310', 'Cmaj7': 'x32000', 'Cadd9': 'x32033', 'Csus2': 'x30033', 'Csus4': 'x33010', 'C6': 'x32210',
    'D': 'xx0232', 'Dm': 'xx0231', 'D7': 'xx0212', 'Dmaj7': 'xx0222', 'Dm7': 'xx0211', 'Dsus2': 'xx0230', 'Dsus4': 'xx0233', 'D6': 'xx0202',
    'E': '022100', 'Em': '022000', 'E7': '020100', 'Em7': '022030', 'Emaj7': '021100', 'Esus4': '022200', 'E5': '022xxx',
    'Eadd9': '024100', 'E7sus4': '020200',
    'F': '133211', 'Fmaj7': 'xx3210',
    'G5': '3x003x', 'D5': 'xx023x',                    // open power chords: the high strings give the up strums a sound
    'G': '320033', 'G7': '320001', 'Gmaj7': '320002', 'G6': '320000', 'Gsus4': '330013',
    'G/F#': '2x0033', 'D/F#': '2x0232', 'C/G': '332010', 'Am/G': '3x2210', 'G/B': 'x20033', 'C/E': '032010', 'D/A': 'x00232',
  };
  const fr = s => [...s].map(c => c === 'x' ? null : +c);
  const BARRE = {
    E: { '': [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], '7': [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0],
         maj7: [0, null, 1, 1, 0, null], sus4: [0, 2, 2, 2, 0, 0], '5': [0, 2, 2, null, null, null], '7sus4': [0, 2, 0, 2, 0, 0] },
    A: { '': [null, 0, 2, 2, 2, 0], m: [null, 0, 2, 2, 1, 0], '7': [null, 0, 2, 0, 2, 0], m7: [null, 0, 2, 0, 1, 0],
         maj7: [null, 0, 2, 1, 2, 0], sus2: [null, 0, 2, 2, 0, 0], sus4: [null, 0, 2, 2, 3, 0], '5': [null, 0, 2, 2, null, null],
         dim: [null, 0, 1, 2, 1, null], aug: [null, 0, 3, 2, 2, null], add9: [null, 0, 2, 4, 2, 0], '6': [null, 0, 2, 2, 2, 2],
         m6: [null, 0, 2, 2, 1, 2], '7sus4': [null, 0, 2, 0, 3, 0], m7b5: [null, 0, 1, 0, 1, null] },
  };
  const QMAP = { '': '', maj: '', M: '', m: 'm', min: 'm', mi: 'm', '-': 'm', '7': '7', m7: 'm7', min7: 'm7', '-7': 'm7',
    maj7: 'maj7', M7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', ma7: 'maj7', sus: 'sus4', sus4: 'sus4', sus2: 'sus2', '2': 'sus2',
    add9: 'add9', add2: 'add9', '6': '6', m6: 'm6', dim: 'dim', '°': 'dim', o: 'dim', dim7: 'dim', aug: 'aug', '+': 'aug',
    '5': '5', '9': '7', m9: 'm7', maj9: 'maj7', '11': '7', '13': '7', '7sus4': '7sus4', '7sus': '7sus4', m7b5: 'm7b5',
    'ø': 'm7b5', madd9: 'm', mmaj7: 'm' };
  const normQ = q => (q in QMAP ? QMAP[q] : /^(m|min|-)(?!aj)/.test(q) ? 'm' : '');
  const norm = n => String(n || '').replace(/♯/g, '#').replace(/♭/g, 'b').trim();
  const RX = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/;
  const pcOf = (l, acc) => (PC[l] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0) + 12) % 12;

  const OPEN = {}, BY_PC = {};
  Object.entries(OPEN_SRC).forEach(([k, v]) => {
    OPEN[k] = fr(v);
    const m = k.match(RX);
    if (m && !m[4]) BY_PC[pcOf(m[1], m[2]) + '|' + normQ(m[3])] = OPEN[k];
  });

  function barre(root, q) {
    const opts = [];
    if (BARRE.E[q]) opts.push({ r: (root - 4 + 12) % 12, t: BARRE.E[q] });
    if (BARRE.A[q]) opts.push({ r: (root - 9 + 12) % 12, t: BARRE.A[q] });
    if (!opts.length) return barre(root, '');
    opts.sort((a, b) => a.r - b.r);
    const { r, t } = opts[0];
    return t.map(v => v == null ? null : v + r);
  }
  function addBass(sh, b) {
    const s = sh.slice();
    const fE = (b - 4 + 12) % 12, fA = (b - 9 + 12) % 12, fD = (b - 2 + 12) % 12;
    if (fE <= 3) s[0] = fE;
    else if (fA <= 4) { s[0] = null; s[1] = fA; }
    else if (fD <= 4) { s[0] = null; s[1] = null; s[2] = fD; }
    else s[0] = fE;
    return s;
  }
  const shapeCache = {};
  function shape(name) {
    const n = norm(name);
    if (n in shapeCache) return shapeCache[n];
    let res = null;
    if (OPEN[n]) res = OPEN[n];
    else {
      const m = n.match(RX);
      if (m) {
        const root = pcOf(m[1], m[2]), q = normQ(m[3]);
        res = BY_PC[root + '|' + q] || barre(root, q);
        if (m[4]) res = addBass(res, pcOf(m[4], m[5]));
      }
    }
    return (shapeCache[n] = res);
  }

  /* ---------- sound ---------- */
  let ctx, master, ringing = [], noiseBuf;
  const level = { strum: 1, voice: 1 }, bus = {};      // 1 = normal loudness; set by the volume sliders
  function vol(k, v) {
    level[k] = v;
    if (bus[k]) bus[k].gain.setTargetAtTime(v, ctx.currentTime, 0.015);
  }
  /* Reverb: one small room shared by the strums and the melody (the metronome and the recording stay dry).
     SEND = how much of each goes in: the melody is a plain tone, so it gets more. wet: 0 = dry, 1 = the slider's end. */
  const SEND = { strum: 0.8, voice: 1.7 };
  let wet = 0, wetGain;
  function reverb(v) {
    wet = v;
    if (wetGain) wetGain.gain.setTargetAtTime(v, ctx.currentTime, 0.03);
  }
  function room(ac, secs) {               // the room's echo: noise that dies away, a little different left and right
    const sr = ac.sampleRate, n = Math.floor(sr * secs), buf = ac.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c); let lp = 0;
      for (let i = 0; i < n; i++) {
        const x = i / n;
        lp += (0.75 - 0.6 * x) * (Math.random() * 2 - 1 - lp);            // the tail gets darker, like a real room
        d[i] = lp * Math.pow(10, -3 * x) * Math.min(1, i / (sr * 0.004));  // -60 dB at the end
      }
    }
    return buf;
  }
  function addRoom(out) {
    const pre = ctx.createDelay(0.1), cv = ctx.createConvolver(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter();
    wetGain = ctx.createGain(); wetGain.gain.value = wet;
    pre.delayTime.value = 0.018;                                          // a gap before the room answers: keeps the attack clear
    hp.type = 'highpass'; hp.frequency.value = 220; lp.type = 'lowpass'; lp.frequency.value = 5500;   // no boom, no hiss
    cv.buffer = room(ctx, 1.7);
    for (const k in SEND) { const s = ctx.createGain(); s.gain.value = SEND[k]; bus[k].connect(s).connect(pre); }   // after the volumes
    pre.connect(cv).connect(hp).connect(lp).connect(wetGain).connect(out);
  }
  const bufCache = {};
  function audio() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      // soft ceiling: untouched below 0.7, rounded off above it, so full volume doesn't crackle
      const pre = ctx.createGain(), lim = ctx.createWaveShaper(), curve = new Float32Array(8193);
      for (let i = 0; i < 8193; i++) { const x = (i / 4096 - 1) * 4, v = Math.abs(x); curve[i] = v <= 0.7 ? x : Math.sign(x) * (0.7 + 0.28 * Math.tanh((v - 0.7) / 0.28)); }
      pre.gain.value = 0.25; lim.curve = curve; pre.connect(lim).connect(ctx.destination);
      for (const k in level) { bus[k] = ctx.createGain(); bus[k].gain.value = level[k]; bus[k].connect(pre); }
      addRoom(pre);
      // the strum is only evened out a little (the default squashes every strum flat); volume comes after the compressor
      const c = ctx.createDynamicsCompressor(); master = ctx.createGain(); master.gain.value = 0.7;
      c.threshold.value = -14; c.knee.value = 12; c.ratio.value = 3; c.attack.value = 0.01; c.release.value = 0.2;
      master.connect(c).connect(bus.strum);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  /* recorded notes: D2–C6 (low enough for 1 step down, high enough for barre chords with a capo) */
  const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], S_LO = 38, S_HI = 84, smp = {};
  const HERE = (document.currentScript && document.currentScript.src) || location.href;   // this file's address, read while it loads
  let loading = null;
  function loadSamples() {              // starts as the page opens; decoded offline, so it needs no click first
    if (loading) return loading;
    const base = new URL('../../samples/guitar/', HERE), dec = new OfflineAudioContext(1, 1, 44100);
    const jobs = [];
    for (let m = S_LO; m <= S_HI; m++) {
      jobs.push(fetch(new URL(NAMES[m % 12] + (Math.floor(m / 12) - 1) + '.mp3', base)).then(r => r.ok ? r.arrayBuffer() : null)
        .then(b => b && new Promise((res, rej) => dec.decodeAudioData(b, res, rej))).then(buf => { if (buf) smp[m] = buf; }).catch(() => {}));
    }
    return (loading = Promise.all(jobs));
  }
  function sample(midi) {                // the note itself, or the nearest one pitched up/down (outside D2–C6)
    if (smp[midi]) return { buf: smp[midi], rate: 1 };
    const m = clampN(midi, S_LO, S_HI);
    return smp[m] ? { buf: smp[m], rate: Math.pow(2, (midi - m) / 12) } : null;
  }
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const SAMPLE_GAIN = 7;                  // the recordings are ~8× quieter than the synth (measured RMS); this matches them
  function pluck(midi) {
    if (bufCache[midi]) return bufCache[midi];
    const sr = ctx.sampleRate, f = 440 * Math.pow(2, (midi - 69) / 12);
    const len = Math.floor(sr * 2.4), N = Math.max(2, Math.round(sr / f));
    const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    // soft pluck: smoothed noise (a thumb/felt pick, not a sharp pick), then a darker string loss
    const ex = new Float32Array(N);
    for (let i = 0; i < N; i++) ex[i] = Math.random() * 2 - 1;
    for (let pass = 0; pass < 3; pass++) { let p = ex[N - 1]; for (let i = 0; i < N; i++) { p += 0.45 * (ex[i] - p); ex[i] = p; } }
    let mx = 0; for (let i = 0; i < N; i++) mx = Math.max(mx, Math.abs(ex[i]));
    for (let i = 0; i < N; i++) d[i] = ex[i] / (mx || 1);
    const k = 0.9955;
    for (let i = N; i < len; i++) d[i] = k * (0.42 * d[i - N] + 0.58 * d[i - N - 1 < 0 ? 0 : i - N - 1]);
    const fade = Math.floor(sr * 0.15);
    for (let i = 0; i < fade; i++) d[len - 1 - i] *= i / fade;
    return (bufCache[midi] = buf);
  }
  function damp(t, soft) {               // soft = let the old strum fade under the new one (smoother)
    ringing.forEach(g => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, soft ? 0.07 : 0.025); });
    ringing = [];
  }
  function noise(t, vol, freq) {                  // chuck / muted brush
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.08), ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 0.9;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    src.connect(bp).connect(g).connect(master); src.start(t); src.stop(t + 0.08);
  }
  /* stac = staccato: the length of a 16th in seconds (0 / omitted = let it ring). The strum sounds, then the hand
     chokes it a moment after the last string, with the soft thud of the mute. */
  function strum(t, chord, kind, shift, accent, stac) {
    audio();
    const sh = chord ? shape(chord) : null;
    if (kind === 'X' || !sh) { damp(t); noise(t, (kind === 'X' ? 0.3 : 0.14) * (typeof accent === 'number' ? accent : 1), kind === 'X' ? 1400 : 2200); return; }
    let strings = sh.map((f, s) => f == null ? null : { s, midi: TUNE[s] + f + (shift || 0) }).filter(Boolean);
    let gap = 0.016, vol = 0.24;
    if (kind === 'U') {                      // up = the high strings; a low chord (power chord) gives its top 3, so it's never silent
      const high = strings.filter(x => x.s >= 3);
      strings = (high.length > 1 ? high : strings.slice(-3)).reverse(); vol = 0.13; gap = 0.012;
    }
    else if (kind === 'B') { strings = strings.slice(0, 2); vol = 0.28; gap = 0.024; }
    const boost = accent === true ? 1.08 : +accent || 1;        // true = bar downbeat, number = accent strength
    vol *= boost;
    damp(t, true);
    const rec = strings.every(x => sample(x.midi));
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5;
    if (rec) lp.frequency.value = (kind === 'U' ? 9000 : kind === 'B' ? 3500 : 7000) * (boost > 1.2 ? 1.4 : 1);  // accent = brighter too
    else lp.frequency.value = kind === 'U' ? 2600 : kind === 'B' ? 1500 : 2000;
    lp.connect(master);
    const mine = []; let last = t;
    if (rec) {                                 // recorded notes: a hand is never exactly even, so each strum varies a little
      const g0 = gap * (0.85 + Math.random() * 0.3);
      strings.forEach((x, i) => {
        const { buf, rate } = sample(x.midi), src = ctx.createBufferSource(), g = ctx.createGain();
        const st = t + i * g0 + (i ? (Math.random() - 0.5) * 0.004 : 0);
        const v = vol * SAMPLE_GAIN * (0.88 + Math.random() * 0.24) * (kind === 'D' && i === 0 && strings.length > 4 ? 0.8 : 1);
        src.buffer = buf; src.playbackRate.value = rate;
        g.gain.setValueAtTime(v, st);
        src.connect(g).connect(lp); src.start(st); ringing.push(g); mine.push(g); last = Math.max(last, st);
      });
    } else {
      strings.forEach((x, i) => {
        const src = ctx.createBufferSource(), g = ctx.createGain(), st = t + i * gap;
        src.buffer = pluck(x.midi);
        g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(vol, st + 0.006);   // no pick click
        g.gain.setTargetAtTime(vol * 0.35, st + 0.05, 0.5);                                         // settles, rings softly
        src.connect(g).connect(lp); src.start(st); ringing.push(g); mine.push(g); last = Math.max(last, st);
      });
    }
    if (stac > 0) {                            // staccato: choke it ~a 16th after the last string (60–120 ms)
      const cut = last + Math.max(0.06, Math.min(0.12, stac * 0.8));
      mine.forEach(g => { g.gain.cancelScheduledValues(cut); g.gain.setTargetAtTime(0, cut, 0.012); });
      noise(cut, 0.05 * Math.min(boost, 1.4), 1600);
    }
  }
  function click(t, acc) {
    audio();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = acc ? 1760 : 1180;
    g.gain.setValueAtTime(acc ? 0.3 : 0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.06);
  }
  /* The melody: one sung syllable = one breath of a soft "oo". notes = [{ at, m, d }] (seconds from t, midi, seconds):
     a syllable over several notes glides from one to the next instead of starting again, like a voice. */
  function sing(t, notes) {
    audio();
    const hz = m => 440 * Math.pow(2, (m - 69) / 12), last = notes[notes.length - 1];
    const end = t + Math.max(0.08, last.at + last.d), f0 = hz(notes[0].m);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), vib = ctx.createOscillator(), vg = ctx.createGain();
    const lp = ctx.createBiquadFilter(), g = ctx.createGain(), o2g = ctx.createGain();
    o1.type = 'triangle'; o2.type = 'sine';
    o1.frequency.setValueAtTime(f0, t); o2.frequency.setValueAtTime(f0 * 2, t);
    for (let k = 1; k < notes.length; k++) {                     // slide into the next note just as it starts
      const a = hz(notes[k - 1].m), b = hz(notes[k].m), at = t + notes[k].at, gl = Math.min(0.07, notes[k - 1].d * 0.5);
      o1.frequency.setValueAtTime(a, at - gl); o1.frequency.exponentialRampToValueAtTime(b, at + 0.01);
      o2.frequency.setValueAtTime(a * 2, at - gl); o2.frequency.exponentialRampToValueAtTime(b * 2, at + 0.01);
    }
    const len = end - t;
    vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f0 * 0.006, t + Math.min(0.5, len));
    vib.connect(vg); vg.connect(o1.frequency); vg.connect(o2.frequency);      // a little vibrato that grows on long notes
    lp.type = 'lowpass'; lp.frequency.value = Math.min(3200, f0 * 4); lp.Q.value = 0.7;
    o2g.gain.value = 0.18;
    o1.connect(lp); o2.connect(o2g).connect(lp); lp.connect(g); g.connect(bus.voice);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.025);
    g.gain.setTargetAtTime(0.24, t + 0.04, 0.15);
    g.gain.setTargetAtTime(0.0001, end - 0.03, 0.025);                       // let go just before the next syllable
    [o1, o2, vib].forEach(o => { o.start(t); o.stop(end + 0.2); });
  }
  loadSamples();
  const now = () => (ctx ? ctx.currentTime : 0);
  return { shape, audio, strum, click, sing, damp, now, vol, reverb };
})();
