/* Rhythm Trainer — every one-beat pair of a 16th-note strum (guitar) and 16th-note lyrics (voice).
   16 guitar cells x 16 voice cells = 256; the silent pair is dropped → 255 exercises.
   Each exercise loops one beat. Looping means the end of each beat runs into the next,
   so syncopation across the beat line is already inside these loops.
   Area = how many syllables land where the guitar misses (0–4). Tutor walks the list easy → hard. */
(() => {
  const SL = ['1', 'e', '&', 'a'];
  const ST = ['↓', '↑', '↓', '↑'];
  const AREAS = ['Sing on the strums', 'One off the strum', 'Two off the strum', 'Three off the strum', 'Voice alone'];
  const AREA_COL = ['var(--a0)', 'var(--a1)', 'var(--a2)', 'var(--a3)', 'var(--a4)'];
  const pc = b => (b & 1) + (b >> 1 & 1) + (b >> 2 & 1) + (b >> 3 & 1);
  const slots = b => [0, 1, 2, 3].filter(i => b >> i & 1);
  const nm = b => b ? slots(b).map(i => SL[i]).join(' ') : 'rest';
  const sixteenths = b => (b >> 1 & 1) + (b >> 3 & 1);        // hits on e or a

  /* ---------- the exercises, in teaching order ---------- */
  const cellOrder = [...Array(16).keys()].sort((x, y) => {
    const a = slots(x), b = slots(y);
    if (a.length !== b.length) return a.length - b.length;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  });
  const rank = b => cellOrder.indexOf(b);
  const EX = [];
  for (let g = 0; g < 16; g++) for (let v = 0; v < 16; v++) {
    if (!g && !v) continue;
    EX.push({ g, v, id: g * 16 + v, k: pc(v & ~g & 15) });
  }
  EX.sort((a, b) => a.k - b.k
    || (sixteenths(a.g) + sixteenths(a.v)) - (sixteenths(b.g) + sixteenths(b.v))
    || (pc(a.g) + pc(a.v)) - (pc(b.g) + pc(b.v))
    || rank(a.g) - rank(b.g) || rank(a.v) - rank(b.v));
  EX.forEach((e, i) => e.no = i + 1);
  const byId = {}; EX.forEach(e => byId[e.id] = e);

  /* ---------- saved state ---------- */
  const KEY = 'rhythmTrainer.v1';
  let S = { mode: 'tutor', done: [], cur: EX[0].id, bpm: 70, count: true, gtr: true, ghost: true, voice: true };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  let done = new Set(S.done);
  const firstOpen = () => EX.find(e => !done.has(e.id));
  const isOpen = e => S.mode === 'free' || done.has(e.id) || e === firstOpen();
  if (!byId[S.cur] || !isOpen(byId[S.cur])) S.cur = (firstOpen() || EX[0]).id;

  const $ = id => document.getElementById(id);
  const cur = () => byId[S.cur];

  /* ---------- list ---------- */
  const mini = (b, cls) => `<span class="mr ${cls}">${[0, 1, 2, 3].map(i => `<i class="${b >> i & 1 ? 'on' : ''}"></i>`).join('')}</span>`;
  function renderList() {
    $('list').innerHTML = AREAS.map((name, k) => {
      const list = EX.filter(e => e.k === k);
      const nd = list.filter(e => done.has(e.id)).length;
      return `<div class="area"><div class="ahd"><span class="sw" style="background:${AREA_COL[k]}"></span>Area ${k}: ${name}<small>${nd} / ${list.length}</small></div>
        <div class="items">${list.map(e => `<button class="it${done.has(e.id) ? ' done' : ''}${e.id === S.cur ? ' cur' : ''}" data-id="${e.id}" ${isOpen(e) ? '' : 'disabled'} title="No. ${e.no}: voice ${nm(e.v)}, guitar ${nm(e.g)}"><span class="no">${e.no}</span>${mini(e.v, 'v')}${mini(e.g, 'g')}</button>`).join('')}</div></div>`;
    }).join('');
    const n = done.size;
    $('nDone').textContent = n; $('nAll').textContent = EX.length;
    $('pct').textContent = Math.round(n / EX.length * 100) + '%';
    $('barFill').style.width = (n / EX.length * 100) + '%';
    $('mTutor').classList.toggle('on', S.mode === 'tutor');
    $('mFree').classList.toggle('on', S.mode === 'free');
  }

  /* ---------- the rolling window ---------- */
  let W = 70, PH = 0, cols = [], colCount = 0, labelBase = null;
  function layout() {
    const ww = $('win').clientWidth;
    W = Math.max(44, Math.min(96, Math.floor(ww / 11)));
    PH = Math.round(Math.max(110, ww * 0.32));
    colCount = Math.ceil(Math.max(0, ww - PH) / W / 4) * 4 + 24;
    $('ph').style.left = PH + 'px';
    renderStrip();
  }
  function renderStrip() {
    const e = cur(), strip = $('strip');
    strip.style.gridTemplateColumns = `repeat(${colCount}, ${W}px)`;
    strip.style.width = colCount * W + 'px';
    let ct = '', vo = '', gt = '';
    for (let c = 0; c < colCount; c++) {
      const s = c % 4, bt = s === 0 ? ' bt' : '';
      ct += `<div class="ct${s === 0 ? ' b1' : ''}${bt}">${SL[s]}</div>`;
      vo += `<div class="vo${e.v >> s & 1 ? ' on' : ''}${bt}"><span>${e.v >> s & 1 ? 'ta' : ''}</span></div>`;
      gt += `<div class="gt${e.g >> s & 1 ? ' on' : ''}${bt}"><span>${ST[s]}</span></div>`;
    }
    strip.innerHTML = ct + vo + gt;
    const kids = strip.children;
    cols = [];
    for (let c = 0; c < colCount; c++) cols.push([kids[c], kids[colCount + c], kids[2 * colCount + c]]);
    labelBase = null; lit = -1;
    draw(curPos());
  }
  let lit = -1;
  const mod = (a, n) => ((a % n) + n) % n;
  function draw(pos) {
    const beat = Math.floor(pos / 4), within = mod(pos, 4);
    // strip column 16 = this beat's "1"; a slot's centre crosses the playhead the moment it sounds
    const tx = PH - (within + 16) * W - W / 2;
    $('strip').style.transform = `translateX(${tx}px)`;
    if (labelBase !== beat) {                       // beat numbers 1-4 on the "1" slots
      labelBase = beat;
      for (let c = 0; c < colCount; c += 4) cols[c][0].textContent = String(mod(beat - 4 + c / 4, 4) + 1);
    }
    const col = playing && pos >= 0 ? Math.floor(within) + 16 : -1;
    if (col !== lit) {
      if (lit >= 0 && cols[lit]) cols[lit].forEach(el => el.classList.remove('lit'));
      if (col >= 0 && cols[col]) cols[col].forEach(el => el.classList.add('lit'));
      lit = col;
    }
  }

  /* ---------- sound ---------- */
  let ctx, noiseBuf;
  function audio() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const now = () => (ctx ? ctx.currentTime : 0);
  function noise() {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.06), ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }
  function burst(t, type, freq, q, vol, len) {      // filtered noise hit
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noise(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    n.connect(f).connect(g).connect(ctx.destination); n.start(t); n.stop(t + len + 0.01);
  }
  function tone(t, type, f0, f1, vol, len) {        // short pitched knock
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.01);
  }
  function stroke(t, up, accent) {                  // down = low woody tok, up = high light tik
    audio();
    const a = accent ? 1.25 : 1;
    if (!up) { tone(t, 'sine', 520, 300, 0.55 * a, 0.09); burst(t, 'bandpass', 1300, 1.2, 0.22 * a, 0.04); }
    else { tone(t, 'triangle', 1900, 1500, 0.28 * a, 0.045); burst(t, 'bandpass', 4200, 1.5, 0.14 * a, 0.025); }
  }
  function ghost(t) { audio(); burst(t, 'highpass', 6500, 0.7, 0.045, 0.018); }
  function countClick(t, acc) {
    audio();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = acc ? 1760 : 1180;
    g.gain.setValueAtTime(acc ? 0.3 : 0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.06);
  }
  function ta(t) {                                  // a short sung "ta" so the voice row can be heard
    audio();
    const o = ctx.createOscillator(), f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(392, t); o.frequency.linearRampToValueAtTime(386, t + 0.15);
    f1.type = 'bandpass'; f1.frequency.value = 760; f1.Q.value = 3;
    f2.type = 'bandpass'; f2.frequency.value = 1250; f2.Q.value = 4;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    o.connect(f1).connect(g); o.connect(f2).connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + 0.2);
    burst(t, 'highpass', 3500, 0.7, 0.18, 0.02);
  }

  /* ---------- transport: look-ahead scheduler ---------- */
  let playing = false, timer = null, raf = null, nextSlot = 0, nextT = 0, queue = [], t0 = 0;
  const spb = () => 60 / S.bpm / 4;                 // seconds per 16th
  function curPos() {
    if (!playing) return 0;
    const tNow = now();
    if (tNow < t0) return -(t0 - tNow) / spb();       // count-in rolls the window in
    while (queue.length > 1 && queue[1].t <= tNow) queue.shift();
    const q = queue[0];
    return q ? q.s + Math.min(1, (tNow - q.t) / spb()) : 0;
  }
  function schedule() {
    const tNow = now();
    while (nextT < tNow + 0.12) {
      const e = cur(), s = mod(nextSlot, 4);
      if (e.g >> s & 1) { if (S.gtr) stroke(nextT, s % 2 === 1, s === 0); }
      else if (S.ghost) ghost(nextT);
      if (S.voice && e.v >> s & 1) ta(nextT);
      queue.push({ s: nextSlot, t: nextT });
      nextSlot++; nextT += spb();
    }
  }
  function frame() { draw(curPos()); updCount(); raf = requestAnimationFrame(frame); }
  function updCount() {
    const tNow = now();
    $('countin').textContent = playing && tNow < t0 ? 'Count-in ' + (4 - Math.floor((t0 - tNow) / (spb() * 4))) : '';
  }
  function start() {
    audio();
    playing = true; queue = []; nextSlot = 0;
    const st = now() + 0.08;
    if (S.count) {
      for (let b = 0; b < 4; b++) countClick(st + b * 4 * spb(), b === 0);
      t0 = st + 16 * spb();
    } else t0 = st;
    nextT = t0;
    schedule();
    timer = setInterval(schedule, 25);
    raf = requestAnimationFrame(frame);
    $('play').textContent = '■ Stop'; $('play').classList.add('on');
  }
  function stop() {
    playing = false; clearInterval(timer); cancelAnimationFrame(raf);
    $('play').textContent = '▶ Play'; $('play').classList.remove('on');
    $('countin').textContent = '';
    draw(0);
  }

  /* ---------- picking an exercise ---------- */
  function show() {
    const e = cur(), alone = e.v & ~e.g & 15;
    $('meta').textContent = `No. ${e.no} of ${EX.length} · Area ${e.k}: ${AREAS[e.k]}`;
    $('title').textContent = `Voice ${nm(e.v)} / Guitar ${nm(e.g)}`;
    const vs = e.v ? `Sing <b>ta</b> on <b>${nm(e.v)}</b>` : 'Voice <b>silent</b> (strum only)';
    const gs = e.g ? `strum on <b>${nm(e.g)}</b>` : 'the hand <b>keeps moving but misses every stroke</b>';
    const as = alone ? ` The <b>${nm(alone)}</b> ${pc(alone) > 1 ? 'are' : 'is'} sung between strums.` : (e.v && e.g ? ' Every ta lands on a strum.' : '');
    $('say').innerHTML = `${vs}, ${gs}.${as}`;
    const d = done.has(e.id);
    $('gotit').textContent = d ? '✓ Got it' : 'Got it';
    $('gotit').classList.toggle('done', d);
    $('gotHint').textContent = d ? 'Done. Tap again to un-mark it.'
      : S.mode === 'tutor' ? 'Tap when you can sing and play it clean for a few loops. The next one opens.'
      : 'Tap when you can sing and play it clean for a few loops.';
    renderStrip(); renderList();
    document.querySelector('.it.cur')?.scrollIntoView({ block: 'nearest' });
  }
  function pick(id) { if (!byId[id] || !isOpen(byId[id])) return; S.cur = id; save(); show(); }
  function step(d) {
    let i = EX.indexOf(cur()) + d;
    while (EX[i] && !isOpen(EX[i])) i += d;
    if (EX[i]) pick(EX[i].id);
  }
  function gotIt() {
    const e = cur();
    if (done.has(e.id)) { done.delete(e.id); S.done = [...done]; save(); show(); return; }
    done.add(e.id); S.done = [...done];
    const next = S.mode === 'tutor' ? firstOpen() : EX.slice(EX.indexOf(e) + 1).find(x => !done.has(x.id));
    if (next) S.cur = next.id;
    save(); show();
  }

  /* ---------- controls ---------- */
  const bind = (id, key) => { $(id).checked = S[key]; $(id).onchange = () => { S[key] = $(id).checked; save(); }; };
  bind('oCount', 'count'); bind('oGtr', 'gtr'); bind('oGhost', 'ghost'); bind('oVoice', 'voice');
  $('bpm').value = S.bpm; $('bpmV').textContent = S.bpm;
  $('bpm').oninput = () => { S.bpm = +$('bpm').value; $('bpmV').textContent = S.bpm; save(); };
  $('play').onclick = () => playing ? stop() : start();
  $('gotit').onclick = gotIt;
  $('prev').onclick = () => step(-1);
  $('next').onclick = () => step(1);
  $('list').onclick = ev => { const b = ev.target.closest('.it'); if (b && !b.disabled) pick(+b.dataset.id); };
  $('mTutor').onclick = () => { S.mode = 'tutor'; if (!isOpen(cur())) S.cur = firstOpen().id; save(); show(); };
  $('mFree').onclick = () => { S.mode = 'free'; save(); show(); };
  let sureTimer;
  $('reset').onclick = () => {
    const b = $('reset');
    if (!b.classList.contains('sure')) {
      b.classList.add('sure'); b.textContent = 'Sure? Tap again to erase all progress';
      clearTimeout(sureTimer); sureTimer = setTimeout(() => { b.classList.remove('sure'); b.textContent = 'Reset progress'; }, 4000);
      return;
    }
    b.classList.remove('sure'); b.textContent = 'Reset progress';
    done = new Set(); S.done = []; S.cur = EX[0].id; save(); show();
  };
  document.addEventListener('keydown', ev => {
    if (ev.target.closest('input, select') && ev.key !== ' ') return;
    if (ev.key === ' ') { ev.preventDefault(); playing ? stop() : start(); }
    else if (ev.key === 'Enter') { ev.preventDefault(); gotIt(); }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); step(-1); }
    else if (ev.key === 'ArrowRight') { ev.preventDefault(); step(1); }
  });
  const ro = new ResizeObserver(() => layout());
  ro.observe($('win'));

  show();
})();
