/* Strum · a song's strumming pattern on 16th-note paper, with the words placed on the 16th where each syllable starts.
   Top: the rolling line (chords, ↓ ↑ strums, words slide past the marker) with metronome, count-in, loop and a
   plucked-string strum on the real chord shapes. Below: the lyrics box and the printable paper.
   Songs live in strum-songs/*.js (rhythm + chords only — no lyrics). Each student pastes the lyrics; they stay
   in their browser (localStorage) and are split into syllables here.
   Bar format: s = strum (D down · U up · B bass · ~ tied · - none), w = words (o starts · = held · . none),
   ch = {slot: chord}, sec = section label, bor = first borrowed strum slot, lead = guitar plays lead. */
(function(){
const SONGS = window.STRUM_SONGS || [];
if (!SONGS.length) return;
const $ = id => document.getElementById(id);
const W = 40;                                             // px per 16th in the rolling line
const COUNTS = ['1','e','&','a','2','e','&','a','3','e','&','a','4','e','&','a'];
const TUNE = [40,45,50,55,59,64];                         // E2 A2 D3 G3 B3 E4, low → high
const SHAPES = {
  'G':[3,2,0,0,3,3], 'Cadd9':[null,3,2,0,3,3], 'C':[null,3,2,0,1,0], 'D':[null,null,0,2,3,2],
  'Dsus4':[null,null,0,2,3,3], 'Em':[0,2,2,0,0,0], 'G/F♯':[2,null,0,0,3,3], 'D/F♯':[2,null,0,2,3,2],
  'Csus2':[null,3,0,0,3,3], 'A':[null,0,2,2,2,0], 'Am':[null,0,2,2,1,0], 'E':[0,2,2,1,0,0], 'F':[1,3,3,2,1,1],
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

let si = 0, song = SONGS[0], onsets = [], chordAt = [], shown = {}, edits = {};
const opt = { from: 0, sec: 'all', loop: false, sound: true, down: true, hold: true, auto: true };
const kLyr = () => 'strumPaper.lyrics.' + song.id, kEd = () => 'strumPaper.edits.' + song.id;

/* ---------- syllables ---------- */
const DIGRAPH = ['th','ch','sh','ph','wh','ck','ng','gh'];
const DICT = { something:'some-thing', nothing:'no-thing', anything:'an-y-thing', everything:'ev-ery-thing',
  someone:'some-one', everyone:'ev-ery-one', anyone:'an-y-one', sometimes:'some-times', somehow:'some-how',
  somewhere:'some-where', everywhere:'ev-ery-where', nowhere:'no-where', every:'ev-ery', inside:'in-side',
  outside:'out-side', cowboy:'cow-boy', tonight:'to-night', today:'to-day', tomorrow:'to-mor-row',
  myself:'my-self', yourself:'your-self', because:'be-cause', alone:'a-lone', away:'a-way', again:'a-gain',
  ever:'ev-er', never:'nev-er', forever:'for-ev-er', maybe:'may-be', baby:'ba-by', lady:'la-dy',
  loving:'lov-ing', lonely:'lone-ly', lovely:'love-ly', only:'on-ly', heaven:'heav-en', even:'e-ven',
  over:'o-ver', into:'in-to', onto:'on-to', upon:'up-on', before:'be-fore', behind:'be-hind',
  beyond:'be-yond', between:'be-tween', remember:'re-mem-ber', wonder:'won-der', whenever:'when-ev-er',
  whatever:'what-ev-er', wherever:'wher-ev-er', heartache:'heart-ache', goodbye:'good-bye', hello:'hel-lo',
  music:'mu-sic', river:'riv-er', woman:'wom-an', women:'wom-en', people:'peo-ple', little:'lit-tle',
  radio:'ra-di-o', quiet:'qui-et', different:'dif-fer-ent', favorite:'fav-orite', favourite:'fav-ourite', dj:'d-j',
  somebody:'some-bod-y', anybody:'an-y-bod-y', everybody:'ev-ery-bod-y', nobody:'no-bod-y' };
function autoSplit(word){
  const m = word.match(/^([^A-Za-z']*)([A-Za-z']+)([^A-Za-z']*)$/);
  if (!m) return [word];
  const [, pre, core, post] = m, lw = core.toLowerCase();
  if (DICT[lw]) { let at = 0; const parts = DICT[lw].split('-').map(p => { const x = core.slice(at, at + p.length); at += p.length; return x; });
    parts[0] = pre + parts[0]; parts[parts.length - 1] += post; return parts; }
  const suf = lw.match(/(ly|less|ness|ful|ment)$/);
  if (suf && lw.length - suf[1].length >= 3) { const stem = core.slice(0, core.length - suf[1].length);
    if (/[aeiouy]/i.test(stem)) return [...autoSplit(pre + stem), core.slice(stem.length) + post]; }
  const isV = i => { const c = lw[i]; if ('aeiou'.includes(c)) return !(c === 'u' && lw[i-1] === 'q');
    if (c === 'y') return i > 0 && !'aeiou'.includes(lw[i-1] || ''); return false; };
  let nuc = [];
  for (let i = 0; i < lw.length; i++) if (isV(i)) { if (nuc.length && nuc[nuc.length-1][1] === i-1) nuc[nuc.length-1][1] = i; else nuc.push([i,i]); }
  nuc = nuc.flatMap(([s,e]) => { for (let i = s; i < e; i++) if (['io','ia','eo','uo','iu'].includes(lw.slice(i,i+2))) return [[s,i],[i+1,e]]; return [[s,e]]; });
  const last = nuc[nuc.length-1];
  if (nuc.length > 1 && last[0] === last[1] && lw[last[0]] === 'e' && last[0] === lw.length-1 && !(lw[last[0]-1] === 'l' && !isV(last[0]-2))) nuc.pop();
  else if (nuc.length > 1 && last[0] === last[1] && lw[last[0]] === 'e' && last[0] === lw.length-2) {
    const end = lw[lw.length-1], before = lw[last[0]-1];
    if ((end === 'd' && !'td'.includes(before)) || (end === 's' && !'scxz'.includes(before) && !lw.endsWith('ges'))) nuc.pop(); }
  if (nuc.length < 2) return [pre + core + post];
  const cuts = [];
  for (let k = 0; k < nuc.length-1; k++) { const a = nuc[k][1]+1, b = nuc[k+1][0], cl = lw.slice(a,b);
    cuts.push(cl.length === 0 ? a : cl.length === 1 ? (cl === 'x' ? b : a) : DIGRAPH.includes(cl.slice(0,2)) ? a+2 : a+1); }
  const parts = []; let from = 0; cuts.forEach(c => { parts.push(core.slice(from, c)); from = c; }); parts.push(core.slice(from));
  parts[0] = pre + parts[0]; parts[parts.length-1] += post; return parts.filter(p => p !== '');
}
function syllables(text){
  return text.replace(/_/g,' ').split(/\s+/).filter(Boolean).flatMap(word => {
    let parts = word.split('-').filter(p => p !== '');
    if (opt.auto && parts.length === 1) parts = autoSplit(word);
    return parts.map((p,k) => k < parts.length-1 ? p + '-' : p);
  });
}

/* ---------- song setup ---------- */
function loadSong(){
  song = SONGS[si];
  onsets = []; chordAt = []; let cur = '';
  song.bars.forEach((b,bi) => { for (let s = 0; s < 16; s++) { if (b.w[s] === 'o') onsets.push(bi + ':' + s); if (b.ch[s]) cur = b.ch[s]; chordAt.push(cur); } });
  edits = JSON.parse(localStorage.getItem(kEd()) || '{}');
  $('stLyrics').value = localStorage.getItem(kLyr()) || '';
  opt.sec = 'all'; opt.from = 0;
  drawChips(); buildRoll(); render();
}
const sections = () => song.bars.map((b,i) => b.sec ? { i, name: b.sec.replace(/\s*\(.*\)$/, '') } : null).filter(Boolean);
function range(){
  if (opt.sec === 'all') return [0, song.bars.length];
  const i = +opt.sec, next = sections().find(x => x.i > i);
  return [i, next ? next.i : song.bars.length];
}
function drawChips(){
  $('stSong').innerHTML = SONGS.map((s,i) => `<button data-v="${i}" aria-pressed="${i === si}">${esc(s.title)}</button>`).join('');
  $('stSec').innerHTML = [['all','Whole song'], ...sections().map(x => [String(x.i), x.name])]
    .map(([v,l]) => `<button data-v="${v}" aria-pressed="${v === opt.sec}">${esc(l)}</button>`).join('');
  document.querySelectorAll('#strum .st-opt').forEach(box => {
    const k = box.dataset.k;
    box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.v === '1') === opt[k])));
  });
}

/* ---------- the paper ---------- */
function render(){
  const syl = syllables($('stLyrics').value), text = {};
  onsets.forEach((key,k) => { if (syl[k] != null) text[key] = syl[k]; });
  shown = { ...text, ...edits };
  const diff = syl.length - onsets.length, st = $('stCount');
  st.textContent = `${onsets.length} syllable slots · ${syl.length} pasted` +
    (syl.length === 0 ? '' : diff === 0 ? ' · match' : diff > 0 ? ` · ${diff} too many` : ` · ${-diff} short`);
  st.className = 'st-count' + (syl.length && diff !== 0 ? ' bad' : syl.length ? ' ok' : '');

  let html = `<div class="st-title">${esc(song.title)}</div><div class="muted st-meta">♩ = ${song.tempo} · ${esc(song.note || '')}</div>`;
  const lines = [];
  song.bars.forEach((b,i) => { const cur = lines[lines.length-1]; if (!cur || b.sec || cur.length === 2) lines.push([i]); else cur.push(i); });
  for (const idx of lines) {
    const pair = idx.map(i => song.bars[i]);
    const pad = pair.length === 1 ? '<div class="pad"></div>'.repeat(16) : '';
    const cls = (bi,s) => (s === 0 ? 'bar' : s % 4 === 0 ? 'beat' : '') + (s === 15 && bi === pair.length-1 ? ' end' : '');
    let h = '';
    if (pair.some(b => b.sec)) { h += '<div class="sec lab"></div>'; pair.forEach(b => { for (let s = 0; s < 16; s++) h += `<div class="sec">${s === 0 && b.sec ? esc(b.sec) : ''}</div>`; }); h += pad; }
    h += '<div class="lab lab-ch">Chord</div>';
    pair.forEach((b,bi) => { let last = -9, lastUp = false; for (let s = 0; s < 16; s++) { let inner = '';
      if (b.ch[s]) { const up = s - last <= 3 && !lastUp; inner = `<span${up ? ' class="up"' : ''}>${esc(b.ch[s])}</span>`; last = s; lastUp = up; }
      h += `<div class="${cls(bi,s)} r-ch">${inner}</div>`; } }); h += pad;
    h += '<div class="lab">Count</div>';
    pair.forEach((b,bi) => { for (let s = 0; s < 16; s++) h += `<div class="${cls(bi,s)} r-ct${s % 4 === 0 ? ' b1' : ''}">${COUNTS[s]}</div>`; }); h += pad;
    h += '<div class="lab">Strum</div>';
    pair.forEach((b,bi) => { for (let s = 0; s < 16; s++) { const c = b.s[s], bor = b.bor != null && s >= b.bor;
      const t = b.lead && s === 0 ? '<span class="leadnote">lead guitar</span>' : c === 'D' ? '<span class="arw">↓</span>' : c === 'U' ? '<span class="arw">↑</span>' : c === 'B' ? 'B' : '';
      h += `<div class="${cls(bi,s)} r-st${bor ? ' bor' : ''}">${t}</div>`; } }); h += pad;
    h += '<div class="lab">Words</div>';
    pair.forEach((b,bi) => { for (let s = 0; s < 16; s++) {
      const n = idx[bi], key = n + ':' + s, w = b.w[s];
      let inner = '';
      if (shown[key] != null || w === 'o') {
        const t = shown[key], next = b.w[s+1] || (song.bars[n+1] || { w: '' }).w[0];
        const c = 'sy' + (next === 'o' && t && t.length > 4 ? ' tight' : '') + (key in edits ? ' edited' : '') + (t == null ? ' empty' : '');
        inner = `<span class="${c}">${t == null ? '•' : esc(t)}</span>`;
      }
      h += `<div class="${cls(bi,s)} r-w${w === 'o' || w === '=' ? ' hold' : ''}${w === 'o' ? ' on' : ''}" data-k="${key}">${inner}</div>`;
    } }); h += pad;
    html += `<div class="st-line">${h}</div>`;
  }
  html += '<div class="muted st-legend">↓ down · ↑ up · B bass notes · grey = borrowed strum (the guitar plays lead there) · shading = how long the syllable is held · • = empty syllable slot</div>';
  $('stPaper').innerHTML = html;
  $('stPaper').classList.toggle('nohold', !opt.hold);
  rollWords();
}
$('stPaper') && $('stPaper').addEventListener('click', e => {
  const cell = e.target.closest('.r-w'); if (!cell || cell.querySelector('input')) return;
  const key = cell.dataset.k, cur = cell.querySelector('.sy:not(.empty)'), inp = document.createElement('input');
  inp.value = key in edits ? edits[key] : (cur ? cur.textContent : '');
  cell.appendChild(inp); inp.focus(); inp.select();
  let done = false;
  const finish = save => { if (done) return; done = true;
    if (save) { const v = inp.value.trim(); if (v === '') delete edits[key]; else edits[key] = v; localStorage.setItem(kEd(), JSON.stringify(edits)); }
    render(); };
  inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') finish(true); if (ev.key === 'Escape') finish(false); });
  inp.addEventListener('blur', () => finish(true));
});

/* ---------- the rolling line ---------- */
const roll = $('stRoll');
let track, wordsLayer;
function buildRoll(){
  roll.innerHTML = '<div class="roll-track st-track"></div><div class="roll-head"></div>';
  track = roll.firstChild;
  let h = '';
  song.bars.forEach((b,bi) => {
    const x0 = bi * 16 * W;
    if (b.sec) h += `<div class="st-sec" style="left:${x0 + 4}px">${esc(b.sec)}</div>`;
    Object.entries(b.ch).forEach(([s,c]) => h += `<div class="st-ch" style="left:${x0 + s * W + 5}px">${esc(c)}</div>`);
    for (let s = 0; s < 16; s++) {
      const x = x0 + s * W, c = b.s[s];
      h += `<div class="st-ct${s % 4 ? '' : ' b'}" style="left:${x + 5}px">${COUNTS[s]}</div>`;
      if ('DUB'.includes(c) && !b.lead) h += `<div class="st-st${b.bor != null && s >= b.bor ? ' bor' : ''}" data-n="${bi*16+s}" style="left:${x + 5}px">${c === 'D' ? '↓' : c === 'U' ? '↑' : 'B'}</div>`;
      if (b.w[s] === 'o' || (s === 0 && b.w[0] === '=')) { let e = s + 1; while (e < 16 && b.w[e] === '=') e++;
        h += `<div class="st-hold" style="left:${x}px;width:${(e - s) * W}px"></div>`; }
    }
    if (b.lead) h += `<div class="st-lead" style="left:${x0 + 5}px">lead guitar</div>`;
  });
  track.style.width = song.bars.length * 16 * W + 'px';
  track.innerHTML = h + '<div class="st-words"></div>';
  wordsLayer = track.querySelector('.st-words');
  place(opt.from * 16);
  key();
}
function rollWords(){
  if (!wordsLayer) return;
  wordsLayer.innerHTML = Object.entries(shown).map(([k,t]) => { const [bi,s] = k.split(':').map(Number);
    return `<div class="st-w" style="left:${(bi * 16 + s) * W + 5}px">${esc(t)}</div>`; }).join('');
}
function place(pos){ track.style.transform = `translateX(${roll.clientWidth * 0.3 - pos * W}px)`; }
function key(barNo){
  const [f,t] = range();
  $('stKey').innerHTML = barNo == null ? `<b>${esc(song.title)}</b> · ${t - f} bars · press <b>Start</b>`
    : `<b>${esc(song.title)}</b> · bar <b>${barNo + 1}</b>${song.bars[barNo].sec ? ' · ' + esc(song.bars[barNo].sec.replace(/\s*\(.*\)$/, '')) : ''}`;
}

/* ---------- sound ---------- */
let ctx, master, ringing = [], bufCache = {}, timer = 0, raf = 0, playing = false;
function audio(){
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor(); master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp).connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume();
}
function pluck(midi){                                      // Karplus–Strong plucked string
  if (bufCache[midi]) return bufCache[midi];
  const sr = ctx.sampleRate, f = 440 * Math.pow(2, (midi - 69) / 12), len = Math.floor(sr * 2.4), N = Math.max(2, Math.round(sr / f));
  const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  let prev = 0; for (let i = 0; i < N; i++) { const r = Math.random() * 2 - 1; d[i] = (r + prev) * 0.5; prev = r; }
  for (let i = N; i < len; i++) d[i] = 0.5 * 0.9965 * (d[i-N] + d[Math.max(0, i-N-1)]);
  const fade = Math.floor(sr * 0.15); for (let i = 0; i < fade; i++) d[len-1-i] *= i / fade;
  return (bufCache[midi] = buf);
}
function damp(t){ ringing.forEach(g => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.025); }); ringing = []; }
function strum(t, chord, kind){
  const shape = SHAPES[chord]; if (!shape) return;
  let strings = shape.map((fr,s) => fr == null ? null : { s, midi: TUNE[s] + fr - (opt.down ? 1 : 0) }).filter(Boolean);
  let gap = 0.011, vol = 0.32;
  if (kind === 'U') { strings = strings.filter(x => x.s >= 2).reverse(); vol = 0.22; gap = 0.009; }
  else if (kind === 'B') { strings = strings.slice(0, 2); vol = 0.42; gap = 0.02; }
  damp(t);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = kind === 'U' ? 4200 : 3200; lp.connect(master);
  strings.forEach((x,i) => { const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = pluck(x.midi); g.gain.value = vol; src.connect(g).connect(lp); src.start(t + i * gap); ringing.push(g); });
}
function click(t, acc){
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = acc ? 1760 : 1180; g.gain.setValueAtTime(acc ? 0.3 : 0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.06);
}

/* ---------- play / stop ---------- */
const ctl = RPMRoll.controls($('stCtl'), { bpm: song.tempo || 70, subs: false });
function stop(){
  clearInterval(timer); cancelAnimationFrame(raf); playing = false;
  if (ctx) damp(ctx.currentTime);
  $('stGo').textContent = 'Start'; $('stGo').classList.remove('stop');
  place(opt.from * 16); key();
}
function start(){
  audio();
  const [from, to] = range(); opt.from = from;
  const sx = 60 / ctl.bpm / 4, len = (to - from) * 16;
  const t0 = ctx.currentTime + 0.25 + (ctl.countIn ? 16 * sx : 0);
  if (ctl.countIn) for (let k = 0; k < 4; k++) click(t0 - 16 * sx + k * 4 * sx, k === 0);
  let k = 0, lastBar = -1; playing = true;
  $('stGo').textContent = 'Stop'; $('stGo').classList.add('stop');
  function sched(){
    while (t0 + k * sx < ctx.currentTime + 0.12) {
      if (!opt.loop && k >= len) { clearInterval(timer); setTimeout(() => { if (playing) stop(); }, Math.max(0, (t0 + k * sx - ctx.currentTime) * 1000) + 600); return; }
      const n = from * 16 + (k % len), t = t0 + k * sx, bar = song.bars[Math.floor(n / 16)], s = n % 16, c = bar.s[s];
      if (ctl.met && s % 4 === 0) click(t, s === 0);
      if ('DUB'.includes(c) && !bar.lead) {
        if (opt.sound) strum(t, chordAt[n], c);
        setTimeout(() => { const e = track.querySelector(`.st-st[data-n="${n}"]`); if (e) { e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 160); } },
          Math.max(0, (t - ctx.currentTime) * 1000));
      }
      k++;
    }
  }
  timer = setInterval(sched, 25); sched();
  (function frame(){
    if (!playing) return;
    let e = (ctx.currentTime - t0) / sx;
    if (opt.loop && e > 0) e = e % len;
    const pos = from * 16 + Math.max(0, Math.min(e, len));
    place(pos);
    const b = Math.min(song.bars.length - 1, Math.floor(pos / 16)); if (b !== lastBar) { lastBar = b; key(b); }
    raf = requestAnimationFrame(frame);
  })();
}

/* ---------- wiring ---------- */
$('stGo').addEventListener('click', () => playing ? stop() : start());
$('stSong').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (playing) stop(); si = +b.dataset.v; loadSong(); });
$('stSec').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
  const was = playing; if (playing) stop(); opt.sec = b.dataset.v; opt.from = range()[0]; drawChips(); place(opt.from * 16); key(); if (was) start(); });
document.querySelectorAll('#strum .st-opt').forEach(box => box.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const k = box.dataset.k; opt[k] = b.dataset.v === '1'; drawChips();
  if (k === 'loop' && playing) { stop(); start(); }
  if (k === 'hold' || k === 'auto') render();
}));
$('stLyrics').addEventListener('input', () => { localStorage.setItem(kLyr(), $('stLyrics').value); render(); });
$('stClear').addEventListener('click', () => { edits = {}; localStorage.removeItem(kEd()); render(); });
$('stPrint').addEventListener('click', () => { document.body.classList.add('print-strum'); window.print(); });
window.addEventListener('afterprint', () => document.body.classList.remove('print-strum'));
document.querySelector('[data-tab="strum"]').addEventListener('click', () => requestAnimationFrame(() => { if (!playing) place(opt.from * 16); }));   // sizes need it visible
document.querySelectorAll('.nav button').forEach(b => b.addEventListener('click', () => { if (b.dataset.tab !== 'strum' && playing) stop(); }));
document.addEventListener('keydown', e => {
  if (e.code !== 'Space' || $('strum').hidden || /INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement.tagName)) return;
  e.preventDefault(); playing ? stop() : start();
});
window.addEventListener('resize', () => { if (!playing) place(opt.from * 16); });
loadSong();
})();
