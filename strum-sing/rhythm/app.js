/* Rhythm Trainer — sing and play.
   ONE BEAT: every one-beat pair of a 16th-note strum (guitar) and 16th-note lyrics (voice).
     16 x 16 = 256; the silent pair is dropped → 255. Looping one beat already holds the
     syncopation across the beat line. Area = syllables that land where the guitar misses (0–4).
   FIXED STRUM: one strum stays the same, the voice works through it. Only the gaps (slots the
     strum misses) are hard, so: single notes → gap sets (2+ gaps) → gaps with every strum sung too.
   Every exercise is a loop of P columns; a column is `res` 16ths long (1 = 16th grid, 2 = 8th grid). */
(() => {
  const SL = ['1', 'e', '&', 'a'];
  const AREAS = ['Sing on the strums', 'One off the strum', 'Two off the strum', 'Three off the strum', 'Voice alone'];
  const LVL_COL = ['var(--a0)', 'var(--a1)', 'var(--a2)', 'var(--a3)', 'var(--a4)'];
  const pc = b => { let n = 0; while (b) { n += b & 1; b >>= 1; } return n; };
  const bits = (b, n) => [...Array(n).keys()].filter(i => b >> i & 1);
  const mod = (a, n) => ((a % n) + n) % n;

  /* ---------- names of slots ---------- */
  const slotName = (c, res) => {                    // column → "1", "1e", "2&" ...
    const s16 = c * res, beat = Math.floor(s16 / 4) + 1, inb = s16 % 4;
    return inb ? `${beat}${SL[inb]}` : String(beat);
  };
  const list = (cs, res, beatOnly) => cs.length ? cs.map(c => beatOnly ? SL[c] : slotName(c, res)).join(' ') : '';

  /* ---------- ONE BEAT exercises ---------- */
  const cellOrder = [...Array(16).keys()].sort((x, y) => {
    const a = bits(x, 4), b = bits(y, 4);
    if (a.length !== b.length) return a.length - b.length;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  });
  const rank = b => cellOrder.indexOf(b);
  const six = b => (b >> 1 & 1) + (b >> 3 & 1);
  const BEAT = [];
  for (let g = 0; g < 16; g++) for (let v = 0; v < 16; v++) {
    if (!g && !v) continue;
    const k = pc(v & ~g & 15);
    BEAT.push({ gb: g, vb: v, k, key: 'b' + (g * 16 + v) });
  }
  BEAT.sort((a, b) => a.k - b.k || (six(a.gb) + six(a.vb)) - (six(b.gb) + six(b.vb))
    || (pc(a.gb) + pc(a.vb)) - (pc(b.gb) + pc(b.vb)) || rank(a.gb) - rank(b.gb) || rank(a.vb) - rank(b.vb));
  BEAT.forEach(e => {
    const alone = e.vb & ~e.gb & 15;
    e.P = 4; e.res = 1; e.accEvery = 4;
    e.g = [0, 1, 2, 3].map(i => e.gb >> i & 1 ? (i % 2 ? 'U' : 'D') : '');
    e.m = ['D', 'U', 'D', 'U'];
    e.v = [0, 1, 2, 3].map(i => !!(e.vb >> i & 1));
    e.lvl = e.k; e.sec = `Area ${e.k}: ${AREAS[e.k]}`;
    e.title = `Voice ${list(bits(e.vb, 4), 1, true) || 'rest'} / Guitar ${list(bits(e.gb, 4), 1, true) || 'rest'}`;
    const vs = e.vb ? `Sing <b>ta</b> on <b>${list(bits(e.vb, 4), 1, true)}</b>` : 'Voice <b>silent</b> (strum only)';
    const gs = e.gb ? `strum on <b>${list(bits(e.gb, 4), 1, true)}</b>` : 'the hand <b>keeps moving but misses every stroke</b>';
    const as = alone ? ` The <b>${list(bits(alone, 4), 1, true)}</b> ${pc(alone) > 1 ? 'are' : 'is'} sung between strums.` : (e.vb && e.gb ? ' Every ta lands on a strum.' : '');
    e.say = `${vs}, ${gs}.${as}`;
  });

  /* ---------- FIXED STRUM exercises ---------- */
  const STRUMS = [
    { id: 'of', name: 'D DU UD U · 8ths', res: 2, pat: 'D-DU-UDU' },
    { id: 'of7', name: 'D DU UD · 8ths, no last up', res: 2, pat: 'D-DU-UD-' },
    { id: '332', name: '3+3+2 all downs · 8th voice', res: 2, pat: 'D--D--D-', motion: 'DDDDDDDD' },
    { id: '332s', name: '3+3+2 all downs · 16th voice', res: 1, pat: 'D-----D-----D---', maxGaps: 2, noFill: true },
    { id: 'ww', name: 'Wonderwall · 16ths', res: 1, pat: 'D-D-D-DU-UD-D-DU' },
  ];
  function combos(arr, k) {                         // all k-subsets, in order
    const out = [];
    const rec = (i, pick) => {
      if (pick.length === k) { out.push(pick.slice()); return; }
      for (let j = i; j <= arr.length - (k - pick.length); j++) { pick.push(arr[j]); rec(j + 1, pick); pick.pop(); }
    };
    rec(0, []);
    return out;
  }
  function strumList(st) {
    const P = st.pat.length, res = st.res;
    const g = [...st.pat].map(ch => ch === '-' ? '' : ch);
    const m = st.motion ? [...st.motion] : g.map((_, c) => c % 2 ? 'U' : 'D');
    const hits = g.map((x, c) => x ? c : -1).filter(c => c >= 0);
    const gaps = g.map((x, c) => x ? -1 : c).filter(c => c >= 0);
    const out = [];
    const add = (type, vs, sec, lvl, title, extra) => out.push({
      key: `s:${st.id}:${type}:${vs.join('.')}`, P, res, g, m, accEvery: 16 / res,
      v: g.map((_, c) => vs.includes(c)), sec, lvl, title,
      say: `${extra} Strum stays: <b>${st.pat.replace(/-/g, '·')}</b>.`,
    });
    for (let c = 0; c < P; c++) {
      const onStrum = !!g[c];
      add('1', [c], 'Single notes', onStrum ? 0 : 1, `One ta on ${slotName(c, res)}`,
        `Sing one <b>ta</b> on <b>${slotName(c, res)}</b>, ${onStrum ? 'with a strum' : 'in a gap between strums'}.`);
    }
    const maxG = Math.min(gaps.length, st.maxGaps || gaps.length);
    for (let k = 2; k <= maxG; k++) combos(gaps, k).forEach(set =>
      add('g', set, `${k} gaps`, Math.min(4, k), `Gaps ${list(set, res)}`,
        `Sing <b>ta</b> only in the gaps: <b>${list(set, res)}</b>. Nothing on the strums.`));
    if (!st.noFill) for (let k = 0; k <= gaps.length; k++) combos(gaps, k).forEach(set =>
      add('f', hits.concat(set).sort((a, b) => a - b), k ? `Every strum + ${k} gap${k > 1 ? 's' : ''}` : 'Every strum',
        Math.min(4, k), k ? `Every strum + ${list(set, res)}` : 'Sing on every strum',
        k ? `Sing <b>ta</b> on every strum and in the gap${k > 1 ? 's' : ''} <b>${list(set, res)}</b>.` : 'Sing <b>ta</b> on every strum.'));
    return out;
  }
  const LISTS = { beat: BEAT };
  STRUMS.forEach(st => LISTS[st.id] = strumList(st));
  Object.values(LISTS).forEach(L => L.forEach((e, i) => e.no = i + 1));
  const byKey = {}; Object.values(LISTS).forEach(L => L.forEach(e => byKey[e.key] = e));

  /* ---------- saved state ---------- */
  const KEY = 'rhythmTrainer.v1';
  let S = { kind: 'beat', strum: 'of', mode: 'tutor', done: [], cur: {}, bpm: 70, count: true, gtr: true, ghost: true, voice: true };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  S.done = (S.done || []).map(d => typeof d === 'number' ? 'b' + d : d);           // b39–b40 saved plain numbers
  if (typeof S.cur !== 'object' || !S.cur) S.cur = typeof S.cur === 'number' ? { beat: 'b' + S.cur } : {};
  if (!STRUMS.some(s => s.id === S.strum)) S.strum = 'of';
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  let done = new Set(S.done);
  const listId = () => S.kind === 'beat' ? 'beat' : S.strum;
  const L = () => LISTS[listId()];
  const firstOpen = () => L().find(e => !done.has(e.key));
  const isOpen = e => S.mode === 'free' || done.has(e.key) || e === firstOpen();
  function fixCur() {
    const e = byKey[S.cur[listId()]];
    if (!e || !L().includes(e) || !isOpen(e)) S.cur[listId()] = (firstOpen() || L()[0]).key;
  }
  fixCur();
  const $ = id => document.getElementById(id);
  const cur = () => byKey[S.cur[listId()]];

  /* ---------- list ---------- */
  const mini = (arr, cls) => `<span class="mr ${cls}" style="grid-template-columns:repeat(${arr.length},1fr)">${arr.map(x => `<i class="${x ? 'on' : ''}"></i>`).join('')}</span>`;
  function renderList() {
    const secs = [];
    L().forEach(e => { let s = secs[secs.length - 1]; if (!s || s.name !== e.sec) secs.push(s = { name: e.sec, items: [] }); s.items.push(e); });
    $('list').innerHTML = secs.map(s => {
      const nd = s.items.filter(e => done.has(e.key)).length;
      return `<div class="area"><div class="ahd"><span class="sw" style="background:${LVL_COL[s.items[0].lvl]}"></span>${s.name}<small>${nd} / ${s.items.length}</small></div>
        <div class="items" data-p="${s.items[0].P}">${s.items.map(e => `<button class="it${done.has(e.key) ? ' done' : ''}${e === cur() ? ' cur' : ''}" data-k="${e.key}" ${isOpen(e) ? '' : 'disabled'} title="No. ${e.no}: ${e.title}"><span class="no">${e.no}</span>${mini(e.v, 'v')}${mini(e.g, 'g')}</button>`).join('')}</div></div>`;
    }).join('');
    const n = L().filter(e => done.has(e.key)).length, all = L().length;
    $('nDone').textContent = n; $('nAll').textContent = all;
    $('pct').textContent = Math.round(n / all * 100) + '%';
    $('barFill').style.width = (n / all * 100) + '%';
    $('mTutor').classList.toggle('on', S.mode === 'tutor');
    $('mFree').classList.toggle('on', S.mode === 'free');
    $('kBeat').classList.toggle('on', S.kind === 'beat');
    $('kStrum').classList.toggle('on', S.kind === 'strum');
    $('strumSel').hidden = S.kind !== 'strum';
  }

  /* ---------- the rolling window ---------- */
  let W = 70, PH = 0, A = 0, cols = [], colCount = 0, labelPass = null, lit = -1;
  function layout() { renderStrip(); }
  function renderStrip() {
    const e = cur(), ww = $('win').clientWidth || 600, P = e.P;
    W = Math.max(40, Math.min(96, Math.floor(ww / (e.res === 2 ? 10 : 12))));
    PH = Math.round(Math.max(110, ww * 0.32));
    A = Math.ceil((PH / W + 2) / P) * P;            // columns kept left of the playhead, whole loops
    colCount = A + Math.ceil(Math.max(0, ww - PH) / W / P) * P + 2 * P;
    $('ph').style.left = PH + 'px';
    const strip = $('strip');
    strip.style.gridTemplateColumns = `repeat(${colCount}, ${W}px)`;
    strip.style.width = colCount * W + 'px';
    let ct = '', vo = '', gt = '';
    for (let j = 0; j < colCount; j++) {
      const c = mod(j - A, P), inb = mod((j - A) * e.res, 4), bt = inb === 0 ? ' bt' : '';
      ct += `<div class="ct${inb === 0 ? ' b1' : ''}${bt}">${inb ? SL[inb] : ''}</div>`;
      vo += `<div class="vo${e.v[c] ? ' on' : ''}${bt}"><span>${e.v[c] ? 'ta' : ''}</span></div>`;
      gt += `<div class="gt${e.g[c] ? ' on' : ''}${bt}"><span>${(e.g[c] || e.m[c]) === 'U' ? '↑' : '↓'}</span></div>`;
    }
    strip.innerHTML = ct + vo + gt;
    const kids = strip.children;
    cols = [];
    for (let j = 0; j < colCount; j++) cols.push([kids[j], kids[colCount + j], kids[2 * colCount + j]]);
    labelPass = null; lit = -1;
    draw(curPos());
  }
  function draw(pos) {
    const e = cur(), P = e.P, pass = Math.floor(pos / P), within = mod(pos, P);
    $('strip').style.transform = `translateX(${PH - (within + A) * W - W / 2}px)`;
    if (labelPass !== pass) {                       // beat numbers 1-4 on the beat columns
      labelPass = pass;
      for (let j = 0; j < colCount; j++) {
        const s16 = (pass * P + j - A) * e.res;
        if (mod(s16, 4) === 0) cols[j][0].textContent = String(mod(Math.floor(s16 / 4), 4) + 1);
      }
    }
    const col = playing && pos >= 0 ? Math.floor(within) + A : -1;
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
  let playing = false, timer = null, raf = null, nextCol = 0, nextT = 0, queue = [], t0 = 0;
  const s16 = () => 60 / S.bpm / 4;                 // seconds per 16th
  const spc = () => s16() * cur().res;              // seconds per column
  function curPos() {
    if (!playing) return 0;
    const tNow = now();
    if (tNow < t0) return -(t0 - tNow) / spc();     // count-in rolls the window in
    while (queue.length > 1 && queue[1].t <= tNow) queue.shift();
    const q = queue[0];
    return q ? q.n + Math.min(1, (tNow - q.t) / spc()) : 0;
  }
  function schedule() {
    const tNow = now();
    while (nextT < tNow + 0.12) {
      const e = cur(), c = mod(nextCol, e.P);
      if (e.g[c]) { if (S.gtr) stroke(nextT, e.g[c] === 'U', mod(nextCol, e.accEvery) === 0); }
      else if (S.ghost) ghost(nextT);
      if (S.voice && e.v[c]) ta(nextT);
      queue.push({ n: nextCol, t: nextT });
      nextCol++; nextT += spc();
    }
  }
  function frame() { draw(curPos()); updCount(); raf = requestAnimationFrame(frame); }
  function updCount() {
    const tNow = now();
    $('countin').textContent = playing && tNow < t0 ? 'Count-in ' + (4 - Math.floor((t0 - tNow) / (s16() * 4))) : '';
  }
  function start() {
    audio();
    playing = true; queue = []; nextCol = 0;
    const st = now() + 0.08;
    if (S.count) {
      for (let b = 0; b < 4; b++) countClick(st + b * 4 * s16(), b === 0);
      t0 = st + 16 * s16();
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
  // a new exercise restarts the loop from its first column, so a bar pattern never starts mid-bar
  const restart = () => { if (playing) { stop(); start(); } };

  /* ---------- picking an exercise ---------- */
  function show() {
    const e = cur();
    const where = S.kind === 'beat' ? e.sec : `${STRUMS.find(s => s.id === S.strum).name} · ${e.sec}`;
    $('meta').textContent = `No. ${e.no} of ${L().length} · ${where}`;
    $('title').textContent = e.title;
    $('say').innerHTML = e.say;
    const d = done.has(e.key);
    $('gotit').textContent = d ? '✓ Got it' : 'Got it';
    $('gotit').classList.toggle('done', d);
    $('gotHint').textContent = d ? 'Done. Tap again to un-mark it.'
      : S.mode === 'tutor' ? 'Tap when you can sing and play it clean for a few loops. The next one opens.'
      : 'Tap when you can sing and play it clean for a few loops.';
    renderStrip(); renderList();
    document.querySelector('.it.cur')?.scrollIntoView({ block: 'nearest' });
  }
  function pick(key) { const e = byKey[key]; if (!e || !isOpen(e)) return; S.cur[listId()] = key; save(); restart(); show(); }
  function step(d) {
    const l = L(); let i = l.indexOf(cur()) + d;
    while (l[i] && !isOpen(l[i])) i += d;
    if (l[i]) pick(l[i].key);
  }
  function gotIt() {
    const e = cur(), l = L();
    if (done.has(e.key)) { done.delete(e.key); S.done = [...done]; save(); show(); return; }
    done.add(e.key); S.done = [...done];
    const next = S.mode === 'tutor' ? firstOpen() : l.slice(l.indexOf(e) + 1).find(x => !done.has(x.key));
    if (next) S.cur[listId()] = next.key;
    save(); restart(); show();
  }
  function switchList() { fixCur(); save(); restart(); show(); }

  /* ---------- controls ---------- */
  const bind = (id, key) => { $(id).checked = S[key]; $(id).onchange = () => { S[key] = $(id).checked; save(); }; };
  bind('oCount', 'count'); bind('oGtr', 'gtr'); bind('oGhost', 'ghost'); bind('oVoice', 'voice');
  $('bpm').value = S.bpm; $('bpmV').textContent = S.bpm;
  $('bpm').oninput = () => { S.bpm = +$('bpm').value; $('bpmV').textContent = S.bpm; save(); };
  $('strumSel').innerHTML = STRUMS.map(s => `<option value="${s.id}">${s.name} (${LISTS[s.id].length})</option>`).join('');
  $('strumSel').value = S.strum;
  $('strumSel').onchange = () => { S.strum = $('strumSel').value; switchList(); };
  $('kBeat').onclick = () => { S.kind = 'beat'; switchList(); };
  $('kStrum').onclick = () => { S.kind = 'strum'; switchList(); };
  $('play').onclick = () => playing ? stop() : start();
  $('gotit').onclick = gotIt;
  $('prev').onclick = () => step(-1);
  $('next').onclick = () => step(1);
  $('list').onclick = ev => { const b = ev.target.closest('.it'); if (b && !b.disabled) pick(b.dataset.k); };
  $('mTutor').onclick = () => { S.mode = 'tutor'; switchList(); };
  $('mFree').onclick = () => { S.mode = 'free'; save(); show(); };
  let sureTimer;
  $('reset').onclick = () => {
    const b = $('reset'), what = S.kind === 'beat' ? 'One beat' : 'this strum';
    if (!b.classList.contains('sure')) {
      b.classList.add('sure'); b.textContent = `Sure? Tap again to erase ${what} progress`;
      clearTimeout(sureTimer); sureTimer = setTimeout(() => { b.classList.remove('sure'); b.textContent = 'Reset progress'; }, 4000);
      return;
    }
    b.classList.remove('sure'); b.textContent = 'Reset progress';
    L().forEach(e => done.delete(e.key)); S.done = [...done]; S.cur[listId()] = L()[0].key; save(); show();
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
