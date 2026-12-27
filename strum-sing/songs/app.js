/* Strum & Sing — build a strum + lyrics paper without sheet music.
   Song is kept in this browser (localStorage) — lyrics never leave the computer unless you Export. */
(() => {
  const $ = id => document.getElementById(id);
  const KEY = 'strumSing.v1', UIKEY = 'strumSing.ui';
  const uid = () => Math.random().toString(36).slice(2, 9);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // chord symbol as a lead sheet writes it: F♯m, B♭, Em<sup>7</sup>, C<sup>maj7</sup>, G<sup>7</sup>/B
  const chordHtml = c => {
    const m = String(c).match(/^([A-G])([#b♯♭]?)((?:m(?!aj))?)([^/]*)(\/.*)?$/);
    if (!m) return esc(c);
    const acc = { '#': '♯', b: '♭' }[m[2]] || m[2], bass = m[5] ? esc(m[5].replace(/^\/([A-G])#/, '/$1♯').replace(/^\/([A-G])b/, '/$1♭')) : '';
    return m[1] + acc + m[3] + (m[4] ? `<sup>${esc(m[4])}</sup>` : '') + bass;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const PRESETS = {
    4: [
      { n: 'Folk: ↓ ↓↑ ↑↓↑', p: ['D---D-U---U-D-U-'] },
      { n: 'All downs (quarters)', p: ['D---D---D---D---'] },
      { n: 'Downs in eighths', p: ['D-D-D-D-D-D-D-D-'] },
      { n: 'Down-up eighths', p: ['D-U-D-U-D-U-D-U-'] },
      { n: '↓ ↓↑ ↓↑ ↓↑', p: ['D---D-U-D-U-D-U-'] },
      { n: 'Bass + strum', p: ['B---D---B---D---'] },
      { n: 'Bass + strum ↓↑', p: ['B---D-U-B---D-U-'] },
      { n: 'Backbeat chuck', p: ['D---X---D---X---'] },
      { n: 'Pop chuck (16ths)', p: ['D-DUX-DUD-DUX-DU'] },
      { n: '16th groove', p: ['D-DUD-DUD-DUD-DU'] },
      { n: 'Wonderwall rhythm', p: ['D-D-D-DU-UD-D-DU'] },
      { n: 'Ballad 16ths (bass)', p: ['B---D--U-UB-DUDU'] },
      { n: 'Half-time ballad', p: ['D-------D---D-U-'] },
      { n: 'Offbeat ups (reggae)', p: ['--U---U---U---U-'] },
      { n: '16ths: ↓ ↓ ↓ ↓↑ (Heart of Gold)', p: ['D-D-D-DUD-D-D-DU'] },
      { n: '16ths: ↓ ↓··↑ ↓↑↓ ↓ ↓↑', p: ['D---D--UDUD-D-DU'] },
      { n: 'Folk, 2 bars', p: ['D---D-U---U-D-U-', 'D---D-U-D-U-D-U-'] },
    ],
    3: [
      { n: 'Waltz: bass ↓ ↓', p: ['B---D---D---'] },
      { n: 'Waltz: ↓ ↓↑ ↓↑', p: ['D---D-U-D-U-'] },
      { n: 'All downs', p: ['D---D---D---'] },
      { n: 'Down-up eighths', p: ['D-U-D-U-D-U-'] },
      { n: 'Waltz: bass ↓↑ ↓↑', p: ['B---D-U-D-U-'] },
    ],
  };
  const CYCLE = ['-', 'D', 'U', 'B', 'X'];
  const GLYPH = { D: '↓', U: '↑', B: 'B', X: '×', '-': '' };

  /* ---------- state ---------- */
  const store = JSON.parse(localStorage.getItem(KEY) || 'null') || { songs: {}, order: [], cur: null };
  const ui = Object.assign({ met: true, countIn: true, sound: true, loop: false, hold: true, autoSplit: true, vStrum: 100, vMel: 100, vRev: 35, view: 'sheet', zoom: 28, melody: true, track: true, vTrack: 100, vVocal: 100, vline: true, speed: 1 },
    JSON.parse(localStorage.getItem(UIKEY) || '{}'));
  if ('voice' in ui) {                       // settings saved before the "ta" voice went: its switch and volume were the melody's too
    if (!ui.voice) ui.melody = false;
    if (ui.vVoice != null) ui.vMel = ui.vVoice;
    delete ui.voice; delete ui.vVoice;
  }
  ui.sel = null; ui.from = 'all'; ui.mark = null;
  // the left panel (song editor) can be folded away to give the song the whole window
  function setSide(open) {
    document.body.classList.toggle('sideClosed', !open);
    $('sideTog').textContent = open ? '◀' : '▶ Edit';
    $('sideTog').title = open ? 'Hide the song editor' : 'Show the song editor';
    ui.sideClosed = !open; saveUi();
    window.dispatchEvent(new Event('resize'));
  }
  $('sideTog').addEventListener('click', e => { e.currentTarget.blur(); setSide(!!ui.sideClosed); });
  setSide(!ui.sideClosed);
  let song;

  function newSection(name, n) { return { id: uid(), name, nbars: n, chords: '', bars: [], lyrics: '', place: [] }; }
  function newSong() {
    return { id: uid(), title: 'New song', artist: '', tempo: 80, beats: 4, tune: 0, capo: 0,
      pattern: PRESETS[4][0].p.slice(), sections: [newSection('Verse', 8), newSection('Chorus', 8)] };
  }
  function addSong(s) { store.songs[s.id] = s; store.order.push(s.id); store.cur = s.id; song = s; }
  if (!store.cur || !store.songs[store.cur]) {
    if (store.order.length) store.cur = store.order[0]; else addSong(newSong());
  }
  song = store.songs[store.cur];

  let saveT = 0;
  function save() { clearTimeout(saveT); saveT = setTimeout(() => localStorage.setItem(KEY, JSON.stringify(store)), 250); }
  function saveUi() { const { sel, from, ...keep } = ui; localStorage.setItem(UIKEY, JSON.stringify(keep)); }

  /* ---------- undo ---------- */
  const undoS = [], redoS = [];
  let lastKey = '', lastT = 0;
  function snap(key) {
    const now = Date.now();
    if (key && key === lastKey && now - lastT < 1500) { lastT = now; return; }
    undoS.push(JSON.stringify(song)); if (undoS.length > 200) undoS.shift();
    redoS.length = 0; lastKey = key || ''; lastT = now;
  }
  function restore(json) {
    const s = JSON.parse(json);
    store.songs[s.id] = s; song = s; ui.sel = null; save(); renderAll();
  }
  function undo() { if (!undoS.length) return; redoS.push(JSON.stringify(song)); restore(undoS.pop()); lastKey = ''; }
  function redo() { if (!redoS.length) return; undoS.push(JSON.stringify(song)); restore(redoS.pop()); lastKey = ''; }

  /* ---------- song helpers ---------- */
  const SPB = () => song.beats * 4;
  function counts() { const c = []; for (let b = 1; b <= song.beats; b++) c.push(String(b), 'e', '&', 'a'); return c; }
  /* 8th-note grid: the e and a columns are drawn only when the song uses them (or "16ths" is ticked).
     Slots stay 16ths in the data; GR = slots per drawn column (2 = 8ths, 1 = 16ths), set by renderPaper. */
  let GR = 1;
  const odd16 = bar => [...bar].some((c, x) => x % 2 && c !== '-');
  function needs16() {
    return song.sections.some(sec => sec.bars.some(odd16) || chordBars(sec).some(o => Object.keys(o).some(x => x % 2)) || dotsOf(sec, sec.nbars * SPB()).some(d => d % 2) ||
      placeSec(sec).byLine.some(ln => !ln.auto && ln.pos.some(p => p % 2)));      // grey guesses don't count
  }
  function patternBar(i) { return song.pattern[i % song.pattern.length]; }
  const patAccBar = i => (song.patAcc && song.patAcc[i % song.pattern.length]) | 0;   // pattern accents: one bitmask per pattern bar
  const patStcBar = i => (song.patStc && song.patStc[i % song.pattern.length]) | 0;   // pattern staccatos: the same, one bitmask per bar
  function ensureBars(sec) {
    const spb = SPB();
    sec.nbars = clamp(sec.nbars | 0 || 1, 1, 96);
    for (let i = 0; i < sec.nbars; i++) if (!sec.bars[i] || sec.bars[i].length !== spb) {
      sec.bars[i] = patternBar(i);                      // a bar filled from the pattern takes the pattern's accents too
      sec.acc = sec.acc || []; sec.acc[i] = patAccBar(i);
      sec.stc = sec.stc || []; sec.stc[i] = patStcBar(i);
    }
    sec.bars.length = sec.nbars;
  }
  function chordCells(sec) {
    let t = sec.chords.trim().replace(/^\|/, '').replace(/\|\s*$/, '');
    return t === '' ? [] : t.split(/\||\n/);
  }
  /* A short bar inside the song: start its chord cell with the time, e.g. "2/4 A7" or just "2/4" (same chord goes on).
     Its data keeps the song's full bar length; the beats after the short bar's end are "dead": not played, not drawn. */
  const METER = /^([1-9])\/4$/;
  function cellToks(sec, b) { return (chordCells(sec)[b] || '').trim().split(/\s+/).filter(Boolean); }
  function barBeats(sec, b) {
    const m = (cellToks(sec, b)[0] || '').match(METER);
    return m ? Math.min(+m[1], song.beats) : song.beats;
  }
  function chordBars(sec) {
    const cells = chordCells(sec), out = [];
    for (let b = 0; b < sec.nbars; b++) {
      const o = {}, all = (cells[b] || '').trim().split(/\s+/).filter(Boolean);
      const nb = METER.test(all[0] || '') ? Math.min(+all[0][0], song.beats) : song.beats;
      const tok = METER.test(all[0] || '') ? all.slice(1) : all, n = tok.length;
      if (n === 1) { if (tok[0] !== '%' && tok[0] !== '.') o[0] = tok[0]; }
      else if (n === 2) { if (tok[0] !== '.') o[0] = tok[0]; if (tok[1] !== '.') o[Math.floor(nb / 2) * 4] = tok[1]; }
      else {                                   // one token per beat; 2 per beat = eighths ("D . . Em . . . ." = Em on the & of 2); 4 per beat = 16ths
        const per = n === nb * 4 ? 1 : n === nb * 2 ? 2 : 4;
        tok.forEach((c, k) => { if (k * per < nb * 4 && c !== '.' && c !== '%') o[k * per] = c; });
      }
      out.push(o);
    }
    return out;
  }
  function timeline() {
    const spb = SPB(), off = [], chordAt = [], strumAt = [], accAt = [], stcAt = [], dead = [], live = [], li = [];
    let tot = 0, cur = null;
    song.sections.forEach(sec => {
      ensureBars(sec); off.push(tot);
      const ch = chordBars(sec);
      for (let b = 0; b < sec.nbars; b++) {
        const end = barBeats(sec, b) * 4;
        for (let x = 0; x < spb; x++) {
          if (ch[b][x]) cur = ch[b][x];
          chordAt.push(cur); strumAt.push(sec.bars[b][x] || '-'); accAt.push(isAcc(sec, b, x)); stcAt.push(isStc(sec, b, x));
          const g = dead.length; li.push(live.length);       // li[g] = place of slot g among the played slots
          dead.push(x >= end); if (x < end) live.push(g);
        }
      }
      tot += sec.nbars;
    });
    li.push(live.length);
    const melAt = {};                                     // g → the melody note(s) sung there: { m: midi, off, dur } in played 16ths
    song.sections.forEach((sec, si) => {
      if (!sec.dotPitch) return;
      const base = off[si] * spb, ds = dotsOf(sec, sec.nbars * spb), dl = sec.dotLen || {};
      ds.forEach((p, k) => {
        const segs = parseNotes(sec.dotPitch[p]), g = base + p;
        if (!segs || dead[g]) return;
        const gap = k < ds.length - 1 ? li[base + ds[k + 1]] - li[g] : 8;
        const L = Math.max(1, dl[p] != null ? dl[p] : Math.min(8, gap));
        let o = 0;
        melAt[g] = segs.map((n, j) => {
          const dur = j === segs.length - 1 ? Math.max(1, L - o) : n.n || 1, r = { m: n.m + (+song.melShift || 0), off: o, dur };
          o += dur; return r;
        });
      });
    });
    return { off, total: tot, chordAt, strumAt, accAt, stcAt, dead, live, li, melAt };
  }
  const shift = () => (+song.tune || 0) + (+song.capo || 0);
  const isAcc = (sec, b, x) => !!(sec.acc && (sec.acc[b] >> x & 1));      // accents: one bitmask per bar
  const isStc = (sec, b, x) => !!(sec.stc && (sec.stc[b] >> x & 1));      // staccato: short, choked strum; same kind of bitmask
  function strumHtml(c, ac, sc) {
    const g = c === 'B' ? '↓<i>b</i>' : (GLYPH[c] || '');
    return g ? `<span class="g${ac ? ' a' : ''}">${g}</span>${sc && c !== 'X' ? '<span class="sd">•</span>' : ''}` : '';
  }

  /* ---------- lyrics → syllables → places ---------- */
  function rawLineIdx(sec) { const idx = []; sec.lyrics.split('\n').forEach((l, k) => { if (l.trim()) idx.push(k); }); return idx; }
  const splitLines = t => t.split('\n').map(l => l.trim().replace(/\s+/g, ' ')).filter(Boolean);
  const linesOf = sec => splitLines(sec.lyrics);
  function sylsOf(text) {          // [{t, off}] — off = position in the line with hyphens removed
    const out = []; let plain = '';
    text.split(' ').filter(Boolean).forEach((w, wi) => {
      if (wi) plain += ' ';
      const parts = w.split('-').filter(p => p !== '');
      parts.forEach((p, k) => { out.push({ t: p + (k < parts.length - 1 ? '-' : ''), off: plain.length }); plain += p; });
    });
    return out;
  }
  const plainOf = t => t.replace(/-/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  function autoPos(i, L, S, n) {
    const start = Math.floor(i * S / L / 4) * 4;
    const end = i === L - 1 ? S : Math.floor((i + 1) * S / L / 4) * 4;
    const span = Math.max(4, end - start), room = span >= 16 ? span - 4 : span;
    const step = [4, 2, 1].find(s => n * s <= room) || 1;
    return Array.from({ length: n }, (_, k) => Math.min(S - 1, start + k * step));
  }
  /* Melody: sec.dotPitch = { slot: "A4" } as written on the sheet; "C5:1 Bb4:1 A4" = one syllable over several notes
     (16ths each, the last takes the rest of the note). song.melShift = half steps from the sheet's key to the chords' key. */
  const NOTE = /^([A-Ga-g])([#b]?)(-?\d)(?::(\d+))?$/, PCL = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function parseNotes(str) {
    const out = [];
    for (const w of String(str || '').trim().split(/\s+/)) {
      const m = w.match(NOTE); if (!m) return null;
      out.push({ m: 12 * (+m[3] + 1) + PCL[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), n: m[4] != null ? +m[4] : null });
    }
    return out.length ? out : null;
  }
  const hasMel = () => song.sections.some(s => s.dotPitch && Object.keys(s.dotPitch).length);
  const dotsOf = (sec, S) => (sec.dots || []).filter(d => d >= 0 && d < S).sort((a, b) => a - b);
  function placeSec(sec) {
    const S = sec.nbars * SPB(), lines = linesOf(sec), L = lines.length, byLine = [], syl = [];
    const dots = dotsOf(sec, S); let dk = 0;      // dots = sung notes from the sheet music; syllables fill them in order
    lines.forEach((text, i) => {
      const sy = sylsOf(text), e = sec.place[i];
      if (e && e.text === text && e.pos.length === sy.length) byLine.push({ text, sy, pos: e.pos, len: e.len, auto: false });
      else if (dk < dots.length) {
        const pos = [];
        sy.forEach((_, q) => pos.push(dk + q < dots.length ? dots[dk + q] : Math.min(S - 1, pos[q - 1] + 1)));
        byLine.push({ text, sy, pos, len: pos.map(() => null), auto: dk + sy.length > dots.length });
      }
      else { const pos = autoPos(i, L, S, sy.length); byLine.push({ text, sy, pos, len: pos.map(() => null), auto: true }); }
      dk += sy.length;
    });
    const dl = sec.dotLen || {};                  // note length per dot (16ths), read off the sheet music
    byLine.forEach((ln, i) => {
      const nl = byLine.slice(i + 1).find(x => x.pos.length), n = ln.pos.length;
      ln.sy.forEach((s, j) => {
        const p = ln.pos[j];
        const cap = j < n - 1 ? ln.pos[j + 1] : Math.min(nl && nl.pos[0] > p ? nl.pos[0] : S, S);
        const own = ln.len[j] != null ? ln.len[j] : dl[p];      // a length set by hand wins over the dot's
        const eff = own != null ? Math.min(p + own, cap) - p : (j < n - 1 ? cap : Math.min(cap, p + 8)) - p;
        syl.push({ i, j, t: s.t, pos: p, eff: Math.max(1, eff), auto: ln.auto });
      });
    });
    return { byLine, syl };
  }
  function materialize(sec, i) {           // turn a guessed line into a stored, hand-placed one
    const ln = placeSec(sec).byLine[i];
    const e = { text: ln.text, pos: ln.pos.slice(), len: ln.len.slice() };
    while (sec.place.length <= i) sec.place.push(null);
    sec.place[i] = e;
    return e;
  }
  const wordsOf = t => t.split(' ').filter(Boolean).map(w => w.split('-').filter(p => p !== '').length);
  function reconcile(e, text, st) {        // keep word places when hyphens or a typo change
    if (e.text === text) return e;
    const pos = [], len = [];
    const done = () => { for (let j = 1; j < pos.length; j++) if (pos[j] <= pos[j - 1]) pos[j] = pos[j - 1] + st; return { text, pos, len }; };
    const ow = wordsOf(e.text), nw = wordsOf(text);
    if (ow.length === nw.length) {         // same words: only the changed word moves its extra syllables
      let a = 0;
      ow.forEach((oc, w) => {
        const m = nw[w];
        for (let q = 0; q < m; q++) {
          if (q < oc) { pos.push(e.pos[a + q]); len.push(m === oc ? e.len[a + q] : null); }
          else { pos.push((pos.length ? pos[pos.length - 1] : 0) + st); len.push(null); }
        }
        a += oc;
      });
      return done();
    }
    const oS = sylsOf(e.text), nS = sylsOf(text);
    const sq = t => t.replace(/[-\s]/g, '').toLowerCase();
    if (sq(e.text) === sq(text)) {         // words joined or split: follow the letters
      const offs = S => { let o = 0; return S.map(s => { const r = o; o += s.t.replace(/-$/, '').length; return r; }); };
      const oo = offs(oS), no = offs(nS); let prevK = -1;
      no.forEach((off, j) => {
        let k = 0; while (k + 1 < oo.length && oo[k + 1] <= off) k++;
        if (k !== prevK) { pos.push(e.pos[k]); len.push(null); } else { pos.push(pos[j - 1] + st); len.push(null); }
        prevK = k;
      });
      return done();
    }
    if (oS.length === nS.length) return { text, pos: e.pos.slice(), len: e.len.slice() };
    return null;
  }
  function normalizePlace(sec, oldText) {
    const oldLines = splitLines(oldText), newLines = linesOf(sec), old = sec.place || [], used = new Set(), out = [];
    newLines.forEach((text, i) => {
      let k = oldLines[i] === text ? i : oldLines.findIndex((t, x) => !used.has(x) && plainOf(t) === plainOf(text));
      if (k < 0 && oldLines.length === newLines.length && !used.has(i)) k = i;
      if (k < 0 || used.has(k)) { out.push(null); return; }
      used.add(k);
      const e = old[k];
      let r = e && e.text === oldLines[k] ? reconcile(e, text, GR) : null;
      if (r && GR > 1 && r.pos.some(p => p >= sec.nbars * SPB())) r = reconcile(e, text, 1);   // no room: squeeze in as 16ths
      out.push(r);
    });
    sec.place = out;
  }


  /* ---------- lyrics for the whole song ----------
     song.lyr = { text, at, len } is the truth: the whole song's lyrics (hyphenated, as typed in the Lyrics box),
     at[k] = slot of syllable k counted from the song's start, len[k] = 16ths it is held when set by hand (else null).
     Each section's lyrics / place are worked out from it (deriveLyrics), so the sheet, roll, voice and Tap words work as before. */
  function lyrParse(text) {                // raw lines kept (blank lines, [Verse] headings); flat = every syllable in order
    const raw = String(text || '').split('\n'), lines = [], flat = [];
    raw.forEach((l, L) => {
      const t = l.trim().replace(/\s+/g, ' ');
      const ws = !t || HEAD.test(t) ? [] : t.split(' ').map(w => w.split('-').filter(q => q !== '')).filter(w => w.length);
      lines.push(ws);
      ws.forEach((parts, w) => parts.forEach((q, i) => flat.push({ L, w, i, t: q + (i < parts.length - 1 ? '-' : '') })));
    });
    return { raw, lines, flat };
  }
  function lyrPlaces(T) {                  // where syllables go: the dots (sung notes); a song without dots uses its strums
    const spb = SPB(), out = [];
    song.sections.forEach((sec, s) => dotsOf(sec, sec.nbars * spb).forEach(d => { const g = T.off[s] * spb + d; if (!T.dead[g]) out.push(g); }));
    if (out.length) return out;
    for (let g = 0; g < T.strumAt.length; g++) if (T.strumAt[g] && T.strumAt[g] !== '-' && !T.dead[g]) out.push(g);
    return out;
  }
  const placeAfter = (P, g) => { for (const p of P) if (p > g) return p; return null; };
  const placeBefore = (P, g) => { let r = null; for (const p of P) { if (p >= g) break; r = p; } return r; };
  const nextOr = (P, g) => { const p = placeAfter(P, g); return p != null ? p : g + 2; };
  function lyrFromSections() {             // older songs (lyrics per section), Paste whole lyrics, or after sections moved
    const T = timeline(), spb = SPB(), raw = [], at = [], len = [];
    song.sections.forEach((sec, s) => placeSec(sec).byLine.forEach((ln, i) => {
      if (!i) raw.push(...(raw.length ? [''] : []), `[${sec.name.replace(/[\[\]]/g, '')}]`);   // a heading per section, for reading only
      raw.push(ln.text);
      ln.pos.forEach((p, j) => { at.push(T.off[s] * spb + p); len.push(ln.len[j] != null ? ln.len[j] : null); });
    }));
    at.forEach((g, k) => { if (len[k] != null && k + 1 < at.length && g + len[k] === at[k + 1]) len[k] = null; });   // a hold up to the next word comes back by itself
    return { text: raw.join('\n'), at, len };
  }
  let lyrSig = null, lyrK = [], lyrRel = [], lyrOver = 0, lyrSpb = 0;   // lyrK[k] = {s, i, j}: where syllable k shows
  const lyrSigNow = () => song.beats + ':' + song.sections.map(x => x.id + '/' + x.nbars).join(',');
  function deriveLyrics() {
    if (!song.lyr) song.lyr = lyrFromSections();
    const T = timeline(), spb = SPB(), L = song.lyr, sig = lyrSigNow();
    if (lyrSig !== null && lyrSig !== sig) {   // sections added, moved, resized or deleted: words stay with their section
      const at = lyrRel.map(r => { const s = r && song.sections.findIndex(x => x.id === r.id); return r && s >= 0 && spb === lyrSpb ? T.off[s] * spb + r.p : null; });
      if (at.length === L.at.length && at.every((g, k) => g != null && (!k || g > at[k - 1]))) L.at = at;
      else song.lyr = lyrFromSections();
    }
    lyrSig = sig; lyrSpb = spb;
    const Lr = song.lyr, F = lyrParse(Lr.text).flat, P = lyrPlaces(T), total = T.total * spb;
    Lr.len = Lr.len || [];
    for (let k = 0; k < F.length; k++) {      // one place per syllable, always later than the one before
      if (Lr.at[k] == null || (k && Lr.at[k] <= Lr.at[k - 1])) Lr.at[k] = nextOr(P, k ? Lr.at[k - 1] : -1);
      if (Lr.len[k] === undefined) Lr.len[k] = null;
    }
    Lr.at.length = F.length; Lr.len.length = F.length;
    const groups = song.sections.map(() => []);
    lyrOver = 0; lyrK = []; lyrRel = [];
    let s = 0;
    F.forEach((x, k) => {
      const g = Lr.at[k]; if (g >= total) { lyrOver++; return; }
      while (s + 1 < T.off.length && T.off[s + 1] * spb <= g) s++;
      const G = groups[s], last = G[G.length - 1];
      if (last && last.L === x.L && last.ks[last.ks.length - 1] === k - 1) last.ks.push(k); else G.push({ L: x.L, ks: [k] });
    });
    song.sections.forEach((sec, si) => {
      const base = T.off[si] * spb;
      const lines = groups[si].map(gr => gr.ks.map((k, n) => {
        const x = F[k], nx = F[gr.ks[n + 1]];
        return x.t.replace(/-$/, '') + (!nx ? '' : nx.L === x.L && nx.w === x.w ? '-' : ' ');
      }).join(''));
      sec.lyrics = lines.join('\n');
      sec.place = groups[si].map((gr, i) => ({ text: lines[i], pos: gr.ks.map(k => Lr.at[k] - base), len: gr.ks.map(k => {
        if (Lr.len[k] != null) return Lr.len[k];
        const nk = Lr.at[k + 1], np = placeAfter(P, Lr.at[k]);
        return nk != null && np != null && np < nk ? nk - Lr.at[k] : null;   // a dot pushed over is held by the syllable before it
      }) }));
      groups[si].forEach((gr, i) => gr.ks.forEach((k, j) => { lyrK[k] = { s: si, i, j }; lyrRel[k] = { id: sec.id, p: Lr.at[k] - base }; }));
    });
  }
  function lyrSetText(text) {              // new lyrics text: unchanged syllables keep their places, new ones take the next dots
    const L = song.lyr, o = lyrParse(L.text).flat.map(x => x.t), n = lyrParse(text).flat.map(x => x.t);
    let p = 0; while (p < o.length && p < n.length && o[p] === n[p]) p++;
    let q = 0; while (q < o.length - p && q < n.length - p && o[o.length - 1 - q] === n[n.length - 1 - q]) q++;
    const P = lyrPlaces(timeline()), at = L.at.slice(0, p), len = (L.len || []).slice(0, p), om = o.length - p - q;
    let last = p ? at[p - 1] : -1;
    for (let k = p; k < n.length - q; k++) {
      const m = k - p, v = m < om && L.at[p + m] > last ? L.at[p + m] : nextOr(P, last);
      at.push(v); len.push(m < om ? L.len[p + m] : null); last = v;
    }
    for (let k = n.length - q; k < n.length; k++) {
      const ok = o.length - (n.length - k); let v = L.at[ok];
      if (v == null || v <= last) v = nextOr(P, last);
      at.push(v); len.push(L.len[ok] != null ? L.len[ok] : null); last = v;
    }
    L.text = text; L.at = at; L.len = len;
  }
  const selK = () => ui.sel ? lyrK.findIndex(m => m && m.s === ui.sel.s && m.i === ui.sel.i && m.j === ui.sel.j) : -1;
  function lyrDone(k) {                    // after a change: save, re-place, keep syllable k selected
    save(); deriveLyrics();
    ui.sel = k >= 0 && lyrK[k] ? { ...lyrK[k] } : null;
    renderLyrBox(); renderPaper(); song.sections.forEach((_, i) => refreshInfo(i));
    const el = $('paper').querySelector('.sy.sel'); if (el) el.scrollIntoView({ block: 'nearest' });
  }
  function lyrPush(k) {                    // this syllable and everything after it: one dot later
    const L = song.lyr, P = lyrPlaces(timeline());
    snap('push'); for (let j = k; j < L.at.length; j++) L.at[j] = nextOr(P, L.at[j]);
    lyrDone(k);
  }
  function lyrPull(k) {                    // this syllable and everything after it: one dot earlier, into the gap
    const L = song.lyr, P = lyrPlaces(timeline()), v = placeBefore(P, L.at[k]);
    if (v == null || (k && v <= L.at[k - 1])) { lyrNote('No free dot before it'); return; }
    snap('pull');
    for (let j = k; j < L.at.length; j++) { const b = placeBefore(P, L.at[j]); if (b != null && (j === k || b > L.at[j - 1])) L.at[j] = b; }
    lyrDone(k);
  }
  function lyrOne(k, d) {                  // ⌥← → : only this syllable, one step
    const L = song.lyr, lo = k ? L.at[k - 1] + 1 : 0, hi = k + 1 < L.at.length ? L.at[k + 1] - 1 : timeline().total * SPB() - 1;
    snap('one'); L.at[k] = clamp(L.at[k] + d * GR, lo, hi); lyrDone(k);
  }
  function lyrHold(k, d) {                 // ⇧← → : held shorter / longer
    const m = lyrK[k], it = m && placeSec(song.sections[m.s]).syl.find(x => x.i === m.i && x.j === m.j); if (!it) return;
    snap('hold'); song.lyr.len[k] = Math.max(GR, it.eff + d * GR); lyrDone(k);
  }
  function lyrMoveTo(k, g) {               // click an empty slot: the syllable goes there; later ones make room
    const L = song.lyr, P = lyrPlaces(timeline());
    if (k && g <= L.at[k - 1]) return;
    snap(); L.at[k] = g;
    for (let j = k + 1; j < L.at.length; j++) if (L.at[j] <= L.at[j - 1]) L.at[j] = nextOr(P, L.at[j - 1]);
    lyrDone(k);
  }
  function lyrEdit(k, val) {               // type over a syllable: a hyphen or space makes more syllables, empty removes it
    const z = lyrParse(song.lyr.text), x = z.flat[k]; if (!x) return;
    z.lines[x.L][x.w][x.i] = val.trim();
    z.raw[x.L] = z.lines[x.L].map(w => w.filter(q => q !== '').join('-')).filter(Boolean).join(' ');
    snap(); lyrSetText(z.raw.join('\n')); lyrDone(Math.min(k, lyrParse(song.lyr.text).flat.length - 1));
  }
  let lyrNoteT = 0;
  function lyrNote(msg) { const el = $('lyrInfo'); el.textContent = msg; el.classList.add('warn'); clearTimeout(lyrNoteT); lyrNoteT = setTimeout(renderLyrBox, 1600); }
  function renderLyrBox() {
    const ta = $('lyrText'); if (document.activeElement !== ta && ta.value !== song.lyr.text) ta.value = song.lyr.text;
    const n = lyrParse(song.lyr.text).flat.length, P = lyrPlaces(timeline()), hasDots = song.sections.some(x => (x.dots || []).length);
    const el = $('lyrInfo'); el.classList.toggle('warn', lyrOver > 0);
    el.textContent = !n ? '' : `${n} syllables · ${P.length} ${hasDots ? 'dots' : 'strums (no dots yet)'}` +
      (lyrOver ? ` · ${lyrOver} past the end: pull them back (←) or add dots` : '');
  }

  /* ---------- render: left side ---------- */
  function renderSongList() {
    $('songSel').innerHTML = store.order.filter(id => store.songs[id])
      .map(id => `<option value="${id}"${id === song.id ? ' selected' : ''}>${esc(store.songs[id].title || 'Untitled')}</option>`).join('');
  }
  function renderFields() {
    $('fTitle').value = song.title; $('fArtist').value = song.artist || '';
    $('fBeats').value = song.beats; $('fTempo').value = song.tempo; $('fTune').value = song.tune; $('fCapo').value = song.capo;
    $('bpm').value = song.tempo; $('bpmV').textContent = song.tempo;
  }
  function renderPattern() {
    const spb = SPB(), list = PRESETS[song.beats];
    const cur = JSON.stringify(song.pattern), hit = list.findIndex(p => JSON.stringify(p.p) === cur);
    $('preset').innerHTML = (hit < 0 ? '<option value="-1">Custom</option>' : '') +
      list.map((p, i) => `<option value="${i}"${i === hit ? ' selected' : ''}>${esc(p.n)}</option>`).join('');
    $('twoBar').checked = song.pattern.length === 2;
    const CT = counts(), st = song.six || song.pattern.some(odd16) ? 1 : 2;
    // like the Sheet: every beat / bar line has a 16th of space before and after it (the gap column draws the line)
    const gap = (x, row) => x % 4 ? '' : `<div class="gp ${x === 0 ? 'bar' : 'beat'}${row}"></div>`;
    let h = '';
    song.pattern.forEach((bar, bi) => {   // each bar on its own row (2 bars side by side would be too narrow)
      for (let x = 0; x < spb; x += st) h += gap(x, '') + `<div class="${x % 4 === 0 ? 'ag b' : ''}">${CT[x]}</div>`;
      h += '<div class="gp bar"></div>';
      for (let x = 0; x < spb; x += st)
        h += gap(x, ' gc') + `<div class="c${x % 4 === 0 ? ' ag' : ''}" data-b="${bi}" data-x="${x}">${strumHtml(bar[x], bar[x] !== '-' && patAccBar(bi) >> x & 1, patStcBar(bi) >> x & 1)}</div>`;
      h += '<div class="gp bar gc"></div>';
    });
    const g = $('patGrid'), gw = st === 1 ? 2 : 1;
    g.className = 'pg';
    g.style.gridTemplateColumns = `repeat(${spb / 4}, minmax(0,${gw}fr)${' minmax(0,1fr)'.repeat(4 / st)}) minmax(0,${gw}fr)`;
    g.innerHTML = h;
  }
  function secInfo(sec) {
    const L = linesOf(sec), n = L.reduce((a, l) => a + sylsOf(l).length, 0);
    const cells = chordCells(sec).length, d = dotsOf(sec, sec.nbars * SPB()).length;
    return `${sec.nbars} bars · ${L.length} lines · ${n} syllables` + (d ? ` / ${d} dots` : '') + (cells && cells < sec.nbars ? ` · chords for ${cells} bars` : '');
  }
  function renderSections() {
    $('secList').innerHTML = song.sections.map((sec, i) => `
      <div class="sc" data-i="${i}">
        <div class="top">
          <input class="s-name" value="${esc(sec.name)}" title="Section name">
          <label class="fld" style="flex-direction:row;align-items:center;gap:4px;margin:0">Bars <input type="number" class="s-bars" min="1" max="96" value="${sec.nbars}"></label>
          <button class="ic" data-a="up" title="Move up">▲</button><button class="ic" data-a="down" title="Move down">▼</button>
          <button class="ic" data-a="dup" title="Duplicate">⧉</button><button class="ic" data-a="del" title="Delete">✕</button>
        </div>
        <div class="fld" title="Bars split by | . One chord = whole bar · one per beat (D Em . .) · 8 in a bar = eighths: D . . Em . . . . puts Em on the &amp; of 2 · . = same chord goes on">Chords<input class="s-chords" value="${esc(sec.chords)}" placeholder="G | C | G D | C" spellcheck="false"></div>
        <div class="row" style="justify-content:space-between">
          <span class="s-info">${secInfo(sec)}</span>
        </div>
        <div class="acts">
          <button data-a="pattern" title="Put the strumming pattern on every bar of this part">Apply pattern here</button>
          ${(sec.dots || []).length ? `<button data-a="dots" title="Remove all dots (sung notes) from this part">Clear dots</button>` : ''}
        </div>
      </div>`).join('');
  }
  function renderFrom() {
    $('from').innerHTML = `<option value="all">Whole song</option>` +
      song.sections.map((s, i) => `<option value="${i}">${i + 1}. ${esc(s.name)}</option>`).join('');
    if (ui.from !== 'all' && +ui.from >= song.sections.length) ui.from = 'all';
    $('from').value = ui.from;
    renderPickTo();
  }

  /* ---------- render: the paper ---------- */
  let nowMap = {}, nowEls = [];
  function metaText() {
    const bits = [song.artist, '♩ = ' + song.tempo, song.beats + '/4'];
    if (+song.tune === -1) bits.push('tune down ½ step'); if (+song.tune === -2) bits.push('tune down 1 step');
    if (+song.capo) bits.push('capo ' + song.capo);
    return bits.filter(Boolean).map(esc).join(' · ');
  }
  let printing = false;                     // set around window.print(): print uses wider lines
  function renderPaper() {
    deriveLyrics();
    const spb = SPB(), CT = counts(), T = timeline(), need = needs16(), st = GR = need || song.six ? 1 : 2;
    const per = printing && st === 2 ? 4 : 2;  // bars per line: 4 on paper (8th grid fits), 2 on screen
    $('oSix').checked = st === 1; $('oSix').disabled = need;
    $('melBox').hidden = !hasMel();             // the Melody switch shows only for songs with notes
    const legend = `<div class="legend">↓ down · ↑ up · long arrow = accent (play it louder) · arrow with a dot • = staccato (strum, then stop it short) · small ↓b = bass note / low strings · × chuck (muted) · shading = syllable held · ● = a sung note still waiting for its syllable</div>`;
    let h = `<h1>${esc(song.title || 'Untitled')}</h1><div class="meta">${metaText()}</div>`;
    if (printing) h += legend;                  // on paper the key goes under the title, not alone on a last page
    if (!song.sections.length) h += `<div class="empty">Add a section on the left.</div>`;
    song.sections.forEach((sec, si) => {
      h += '<div class="secw">';               // one box per section, so printing keeps it on one page
      const ch = chordBars(sec), P = placeSec(sec), S = sec.nbars * spb, base = T.off[si] * spb;
      const sylAt = {}, hold = new Uint8Array(S), dotSet = new Set(dotsOf(sec, S));
      P.syl.forEach((s, q) => {
        if (s.pos >= S) return;
        const nx = P.syl[q + 1], gap = nx && nx.i === s.i ? nx.pos - s.pos : 9;
        s.tight = (gap <= 1 && s.t.length > 3) || (gap <= 2 && s.t.length > (per === 4 ? 4 : 6));   // paper lines are narrower
        (sylAt[s.pos] = sylAt[s.pos] || []).push(s);
        for (let x = s.pos; x < Math.min(S, s.pos + s.eff); x++) hold[x] = 1;
      });
      for (let b0 = 0; b0 < sec.nbars; b0 += per) {
        const bars = Array.from({ length: Math.min(per, sec.nbars - b0) }, (_, k) => b0 + k);
        const pad = '<div class="pad"></div>'.repeat((per - bars.length) * (spb / st + song.beats)), endGap = '<div class="gp bar"></div>';
        const ends = bars.map(b => barBeats(sec, b) * 4);      // a short bar (2/4 …) ends early: the rest of its cells are greyed out
        // like the paper sheets: every beat / bar line has a 16th of space before it and after it (the gap column draws the line in its middle)
        const cls = (k, x) => (x % 4 === 0 ? 'ag' : '') + (x >= ends[k] ? ' dead' : '');
        const gp = (k, x, more = '') => x % 4 ? '' :
          `<div class="gp ${x === 0 ? 'bar' : 'beat'}${x >= ends[k] ? ' dead' + (x === ends[k] ? ' dfirst' : '') : ''}${more}"></div>`;
        let r = b0 === 0 ? `<div class="sec">${esc(sec.name)}</div>` : '';
        r += `<div class="lab lab-ch">Chord</div>`;
        bars.forEach((b, k) => {
          let last = -9, lastUp = false;
          for (let x = 0; x < spb; x += st) {
            let inner = '';
            const c = ch[b][x];
            if (c) {
              const up = x - last <= 3 && !lastUp, sel = !printing && ui.chSel && ui.chSel.g === base + b * spb + x;
              inner = `<span class="${up ? 'up' : ''}${sel ? ' csel' : ''}">${chordHtml(c)}</span>`; last = x; lastUp = up;
            }
            if (x === 0 && ends[k] < spb) inner = `<b class="ts">${ends[k] / 4}/4</b>` + inner;
            r += gp(k, x, ' gch') + `<div class="${cls(k, x)} r-ch" data-cg="${base + b * spb + x}">${inner}</div>`;   // gch: no beat line in the Chord row
          }
        }); r += endGap + pad;
        r += `<div class="lab">Count</div>`;
        bars.forEach((b, k) => { for (let x = 0; x < spb; x += st) r += gp(k, x) + `<div class="${cls(k, x)} r-ct${x % 4 ? '' : ' b1'}" data-g="${base + b * spb + x}">${CT[x]}</div>`; }); r += endGap + pad;
        r += `<div class="lab">Strum</div>`;
        bars.forEach((b, k) => {
          for (let x = 0; x < spb; x += st) {
            const c = sec.bars[b][x], ac = c !== '-' && isAcc(sec, b, x), sc = c !== '-' && isStc(sec, b, x);
            r += gp(k, x) + `<div class="${cls(k, x)} r-st${c === 'B' ? ' bs' : ''}${ac ? ' acc' : ''}" data-s="${si}" data-b="${b}" data-x="${x}" data-g="${base + b * spb + x}">${strumHtml(c, ac, sc)}</div>`;
          }
        }); r += endGap + pad;
        r += `<div class="lab">Words</div>`;
        bars.forEach((b, k) => {
          for (let x = 0; x < spb; x += st) {
            const p = b * spb + x, list = st === 2 && sylAt[p + 1] ? (sylAt[p] || []).concat(sylAt[p + 1]) : sylAt[p];
            const inner = list ? list.map(s => {
              const sel = ui.sel && ui.sel.s === si && ui.sel.i === s.i && ui.sel.j === s.j;
              const nx = tap && tap.list[tap.k] && tap.list[tap.k].s === si && tap.list[tap.k].i === s.i && tap.list[tap.k].j === s.j;
              return `<span class="sy${s.auto ? ' auto' : ''}${s.tight ? ' tight' : ''}${sel ? ' sel' : ''}${nx ? ' next' : ''}" data-i="${s.i}" data-j="${s.j}"${s.pos > p ? ' style="left:calc(50% + 3px)"' : ''}>${esc(s.t)}</span>`;
            }).join(' ') : dotSet.has(p) ? '<span class="dot"></span>' : '';
            let g0 = gp(k, x, p && hold[p - 1] && hold[p] ? ' hold' : '');
            if (x === 0) g0 = g0.replace('></div>', `><i class="bno">${T.off[si] + b + 1}</i></div>`);   // bar number, counted through the whole song
            r += g0 + `<div class="${cls(k, x)} r-w${hold[p] ? ' hold' : ''}" data-s="${si}" data-p="${p}" data-g="${base + p}">${inner}</div>`;
          }
        }); r += endGap + pad;
        h += `<div class="line" style="grid-template-columns:44px repeat(${per * song.beats},minmax(0,${st === 1 ? 2 : 1}fr)${' minmax(0,1fr)'.repeat(4 / st)}) minmax(0,${st === 1 ? 2 : 1}fr)">${r}</div>`;
      }
      h += '</div>';
    });
    if (!printing) h += legend;
    $('paper').innerHTML = h;
    nowMap = {}; nowEls = [];
    $('paper').querySelectorAll('[data-g]').forEach(e => (nowMap[e.dataset.g] = nowMap[e.dataset.g] || []).push(e));
    document.querySelectorAll('.sc').forEach(c => c.classList.toggle('on', !!ui.sel && +c.dataset.i === ui.sel.s));
    markPaint(); offPaint();
    renderRoll();
  }
  let rq = 0;
  function paperSoon() { cancelAnimationFrame(rq); rq = requestAnimationFrame(renderPaper); }

  /* ---------- render: the roll (one long strip that slides past a fixed line, like the Ear trainer and Reading) ----------
     Same song as the paper: section names, chords, counts, strums, words with a bar for how long each is held.
     x = slot × PX (PX = pixels per 16th, the Zoom slider). The strip moves; the red line stays put. */
  let rollPos = 0, rollMap = {}, rollNow = [], rollLastG = -1, rollT = null;
  const rollPX = () => +ui.zoom || 28;
  const rollMarkX = () => Math.round(($('rollView').clientWidth || 800) * 0.28);
  // the roll lays out only the slots that sound, so a short bar (2/4) is short here too: x = T.li[g] × PX
  function renderRoll() {
    deriveLyrics();
    if (ui.view !== 'roll') return;
    const spb = SPB(), PX = rollPX(), T = rollT = timeline(), CT = counts(), X = g => T.li[g] * PX;
    const at = (x, y, cls, html, extra = '') => `<div class="${cls}" style="left:${x}px;top:${y}px${extra}">${html}</div>`;
    let h = '', mel = null;
    const ms = Object.values(T.melAt).flat().map(n => n.m);
    if (ms.length) {                                      // room for the melody under the words
      mel = { lo: Math.min(...ms), hi: Math.max(...ms), row: 6, top: 186 };
      mel.h = (mel.hi - mel.lo + 1) * mel.row;
    }
    $('rollView').style.height = mel ? mel.top + mel.h + 18 + 'px' : '';
    song.sections.forEach((sec, si) => {
      const base = T.off[si] * spb, ch = chordBars(sec), P = placeSec(sec), S = sec.nbars * spb;
      h += at(X(base), 4, 'rl-sec', esc(sec.name));
      for (let b = 0; b < sec.nbars; b++) {
        const g0 = base + b * spb, keys = Object.keys(ch[b]).map(Number), end = barBeats(sec, b) * 4;
        h += at(X(g0), 0, 'rl-bar', '');
        for (let x = 4; x < end; x += 4) h += at(X(g0 + x), 56, 'rl-beat', '');   // beat lines start under the chords
        if (end < spb) h += at(X(g0) + 6, 44, 'rl-ts', `${end / 4}/4`);
        if (!keys.includes(0) && T.chordAt[g0]) h += at(X(g0), 26, 'rl-ch rep', chordHtml(T.chordAt[g0]));   // same chord goes on: shown grey
        keys.forEach(x => h += at(X(g0 + x), 26, 'rl-ch', chordHtml(ch[b][x])));
        for (let x = 0; x < end; x += GR) {
          const g = g0 + x, c = sec.bars[b][x];
          const dw = `;width:${Math.max(5, Math.min(GR * PX - 8, 14))}px`;   // short dash under the arrow
          h += at(X(g) + 4, 62, 'rl-ct' + (x % 4 ? '' : ' b1'), CT[x], dw);   // count centred over its dash
          h += at(X(g) + 4, 114, 'rl-dash', '', dw);   // a dash under every slot, like the paper sheets
          if (c !== '-') h += `<div class="rl-st${c === 'B' ? ' bs' : ''}" data-l="${T.li[g]}" style="left:${X(g)}px;top:80px">${strumHtml(c, isAcc(sec, b, x), isStc(sec, b, x))}</div>`;
        }
      }
      const lastEnd = [-1e9, -1e9], taken = new Set();
      if (mel) for (let p = 0; p < S; p++) {            // melody lane: each note a bar, higher = higher note
        const g = base + p, ns = T.melAt[g]; if (!ns) continue;
        ns.forEach((n, j) => {
          const x = (T.li[g] + n.off) * PX, w = Math.max(4, n.dur * PX - 2), y = mel.top + (mel.hi - n.m) * mel.row;
          if (j) {                                        // same syllable, next note: a slide line from the last one, no new word
            const p0 = ns[j - 1], x0 = (T.li[g] + p0.off + p0.dur) * PX - 6, y0 = mel.top + (mel.hi - p0.m) * mel.row + 4;
            const dx = x + 4 - x0, dy = y + 4 - y0, len = Math.hypot(dx, dy);
            h += `<div class="rl-slide" style="left:${x0}px;top:${y0 - 1}px;width:${len}px;transform:rotate(${Math.atan2(dy, dx)}rad)"></div>`;
          }
          h += `<div class="rl-note"${j ? '' : ` data-l="${T.li[g]}"`} style="left:${x}px;top:${y}px;width:${w}px"></div>`;
        });
      }
      P.syl.forEach(s => {
        if (s.pos >= S) return;
        const g = base + s.pos, x = X(g), w = s.t.length * 9 + 8;
        const row = x >= lastEnd[0] ? 0 : x >= lastEnd[1] ? 1 : 0;      // too close to the last word: drop to the second row
        lastEnd[row] = x + w; taken.add(s.pos);
        h += `<div class="rl-w${s.auto ? ' auto' : ''}${row ? ' r2' : ''}" data-l="${T.li[g]}" style="left:${x}px">${esc(s.t)}</div>`;
        if (!(mel && T.melAt[g])) h += at(x, 172, 'rl-hold', '', `;width:${Math.max(4, X(Math.min(g + s.eff, base + S)) - x - 3)}px`);
      });
      dotsOf(sec, S).forEach(p => { if (!taken.has(p)) h += at(X(base + p), 132, 'rl-dot', ''); });
    });
    h += at(T.live.length * PX, 0, 'rl-bar', '');
    // practice track: the singer's real pitch, drawn through the melody lane (same height scale as the written notes)
    const vpts = trkSync && trkFor === (song.track && song.track.key) && trkSync.voice && trkSync.voice.pts;
    $('vlineBox').hidden = !(mel && vpts);
    if (mel && vpts && ui.vline) {
      let d = '', pen = false;
      for (const p of vpts) {
        if (!p || p[1] < mel.lo - 3 || p[1] > mel.hi + 3) { pen = false; continue; }
        d += (pen ? 'L' : 'M') + (p[0] * PX).toFixed(1) + ' ' + ((mel.hi - p[1]) * mel.row + 4).toFixed(1);
        pen = true;
      }
      h += `<svg class="rl-voice" style="top:${mel.top}px" width="${T.live.length * PX}" height="${mel.h}"><path d="${d}"/></svg>`;
    }
    $('rollStrip').innerHTML = h;
    $('rollStrip').style.width = T.live.length * PX + 'px';
    $('rollTitle').textContent = song.title || 'Untitled';
    $('rollMeta').innerHTML = metaText();
    rollMap = {}; rollNow = []; rollLastG = -1;
    $('rollStrip').querySelectorAll('[data-l]').forEach(e => (rollMap[e.dataset.l] = rollMap[e.dataset.l] || []).push(e));
    if (rollPos > T.live.length) rollPos = 0;
    rollAt(rollPos);
  }
  function rollAt(pos) {                     // pos = place among the played 16ths; fractional (smooth) or negative (count-in)
    rollPos = pos;
    const mx = rollMarkX();
    $('rollMark').style.left = mx + 'px';
    $('rollStrip').style.transform = `translate3d(${mx - pos * rollPX()}px,0,0)`;
    const l = Math.floor(pos);
    if (l === rollLastG) return;
    rollLastG = l;
    rollNow.forEach(e => e.classList.remove('now'));
    rollNow = playing ? (rollMap[l] || []) : [];
    rollNow.forEach(e => e.classList.add('now'));
  }
  function setView(v) {
    ui.view = v; saveUi();
    document.body.classList.toggle('roll', v === 'roll');
    $('vSheet').classList.toggle('on', v === 'sheet'); $('vRoll').classList.toggle('on', v === 'roll');
    $('rZoom').value = rollPX();
    if (v === 'roll') renderRoll();
  }
  $('vSheet').addEventListener('click', e => { e.currentTarget.blur(); setView('sheet'); });
  $('vRoll').addEventListener('click', e => { e.currentTarget.blur(); setView('roll'); });
  $('rZoom').addEventListener('input', e => { ui.zoom = +e.target.value; saveUi(); renderRoll(); });
  $('rZoom').addEventListener('change', e => e.target.blur());
  window.addEventListener('resize', () => { if (ui.view === 'roll') rollAt(rollPos); });
  (() => {                                   // drag or scroll the roll by hand; a click plays from that beat
    const vw = $('rollView'); let drag = null;
    const slotAt = cx => (cx - vw.getBoundingClientRect().left - rollMarkX()) / rollPX() + rollPos;
    vw.addEventListener('pointerdown', e => { drag = { x: e.clientX, pos: rollPos, moved: false }; vw.setPointerCapture(e.pointerId); });
    vw.addEventListener('pointermove', e => {
      if (!drag) return;
      if (Math.abs(e.clientX - drag.x) > 4) drag.moved = true;
      if (drag.moved && !playing) rollAt(Math.max(0, drag.pos - (e.clientX - drag.x) / rollPX()));
    });
    vw.addEventListener('pointerup', e => {
      const d = drag; drag = null; if (!d || d.moved) return;
      const T = timeline(), total = T.total * SPB(), l = Math.max(0, Math.min(T.live.length - 1, Math.floor(slotAt(e.clientX))));
      const g = T.live[l], a = g - g % 4;                 // from the start of that beat
      ui.mark = null; markPaint(); playSlots(a, total - a, ui.loop);
    });
    vw.addEventListener('wheel', e => {
      if (playing) return;
      e.preventDefault();
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      rollAt(Math.max(0, Math.min((rollT || timeline()).live.length, rollPos + d / rollPX())));
    }, { passive: false });
  })();
  function renderAll() {
    song.sections.forEach(ensureBars);
    lyrSig = null; deriveLyrics(); renderLyrBox();
    renderSongList(); renderFields(); renderPattern(); renderPick(); renderSections(); renderFrom(); renderPaper();
    { const n = timeline().total, f = $('apFrom'), t = $('apTo');      // the bar boxes stay inside this song
      f.max = t.max = n; if (!t.dataset.set || +t.value > n) { t.value = n; t.dataset.set = 1; } if (+f.value > n) f.value = 1; }
    if (trkFor !== (song.track ? song.track.key : null)) loadTrack(); else renderTrack();
    document.body.classList.toggle('nohold', !ui.hold);
  }
  function refreshInfo(i) {
    const c = document.querySelector(`.sc[data-i="${i}"] .s-info`); if (c) c.textContent = secInfo(song.sections[i]);
  }

  /* ---------- left side events ---------- */
  function switchSong(id) { stop(); rsFile = null; $('rsBox').hidden = true; song = store.songs[id]; store.cur = id; undoS.length = redoS.length = 0; ui.sel = null; ui.from = 'all'; ui.mark = null; ui.accFrom = null; accPaint(); save(); renderAll(); }
  $('songSel').addEventListener('change', e => switchSong(e.target.value));
  $('bNew').addEventListener('click', () => { addSong(newSong()); switchSong(song.id); $('fTitle').select(); });
  $('bDup').addEventListener('click', () => { const s = JSON.parse(JSON.stringify(song)); s.id = uid(); s.title += ' (copy)'; addSong(s); switchSong(s.id); });
  $('bDel').addEventListener('click', () => {
    if (!confirm(`Delete "${song.title}"? This can't be undone (Export first if you want a backup).`)) return;
    const tk = song.track && song.track.key;
    delete store.songs[song.id]; store.order = store.order.filter(id => id !== song.id);
    if (tk && !Object.values(store.songs).some(x => x.track && x.track.key === tk)) IDB.del(tk).catch(() => {});
    if (!store.order.length) addSong(newSong());
    switchSong(store.order[0]);
  });
  $('bExport').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(song, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = (song.title || 'song').replace(/[^\w\- ]+/g, '') + '.strumsing.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  $('bImport').addEventListener('click', () => $('fImport').click());
  $('fImport').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const s = JSON.parse(await f.text());
      if (!s || !Array.isArray(s.sections) || !Array.isArray(s.pattern)) throw new Error('not a Strum & Sing song');
      if (store.songs[s.id]) s.id = uid();
      if (!s.official && s.sections.some(x => (x.bars || []).length)) s.official = strumsOf(s);   // a new song starts with the file's strums as the official ones
      addSong(s); switchSong(s.id);
    } catch (err) { alert('Could not import: ' + err.message); }
  });

  $('fTitle').addEventListener('input', e => { snap('title'); song.title = e.target.value; save(); renderSongList(); paperSoon(); });
  $('fArtist').addEventListener('input', e => { snap('artist'); song.artist = e.target.value; save(); paperSoon(); });
  $('fTempo').addEventListener('change', e => setTempo(+e.target.value));
  $('fTune').addEventListener('change', e => { snap(); song.tune = +e.target.value; save(); paperSoon(); });
  $('fCapo').innerHTML = Array.from({ length: 10 }, (_, i) => `<option value="${i}">${i ? i : 'none'}</option>`).join('');
  $('fCapo').addEventListener('change', e => { snap(); song.capo = +e.target.value; save(); paperSoon(); });
  $('fBeats').addEventListener('change', e => {
    snap(); song.beats = +e.target.value; song.pattern = PRESETS[song.beats][0].p.slice();
    song.sections.forEach(s => { s.bars = []; s.acc = []; ensureBars(s); });
    ui.mark = null; save(); renderPattern(); renderPick(); renderPaper();
  });
  function setTempo(v) {
    v = clamp(v | 0 || 80, 40, 220); snap('tempo'); song.tempo = v; save();
    $('fTempo').value = v; $('bpm').value = v; $('bpmV').textContent = v; paperSoon();
  }

  // pattern
  $('preset').addEventListener('change', e => {
    const i = +e.target.value; if (i < 0) return;
    snap(); song.pattern = PRESETS[song.beats][i].p.slice(); song.patAcc = []; song.patStc = []; save(); renderPattern();
  });
  $('twoBar').addEventListener('change', e => {
    const a = patAccBar(0), z = patStcBar(0);
    snap(); song.pattern = e.target.checked ? [song.pattern[0], song.pattern[0]] : [song.pattern[0]];
    song.patAcc = e.target.checked ? [a, a] : [a]; song.patStc = e.target.checked ? [z, z] : [z]; save(); renderPattern();
  });
  // pattern slots cycle through accented ↓ / ↑ too (long arrow = play it louder); ⇧-click toggles the accent alone,
  // ⌥-click the staccato (dot = short, choked strum)
  const PCYCLE = [['-', 0], ['D', 0], ['D', 1], ['U', 0], ['U', 1], ['B', 0], ['X', 0]];
  $('patGrid').addEventListener('click', e => {
    const c = e.target.closest('.c'); if (!c) return;
    const b = +c.dataset.b, x = +c.dataset.x, bar = song.pattern[b], bit = 1 << x;
    let nx = bar[x], ac = patAccBar(b) & bit ? 1 : 0, sc = patStcBar(b) & bit ? 1 : 0;
    if (e.altKey) { if (nx === '-' || nx === 'X') return; sc ^= 1; }
    else if (e.shiftKey) { if (nx === '-') return; ac ^= 1; }
    else {
      const k = PCYCLE.findIndex(([s, a]) => s === nx && a === (nx === 'D' || nx === 'U' ? ac : 0));
      [nx, ac] = PCYCLE[(k + 1) % PCYCLE.length];
    }
    snap();
    song.pattern[b] = bar.slice(0, x) + nx + bar.slice(x + 1);
    song.patAcc = song.pattern.map((_, i) => patAccBar(i));
    song.patAcc[b] = ac ? song.patAcc[b] | bit : song.patAcc[b] & ~bit;
    song.patStc = song.pattern.map((_, i) => patStcBar(i));
    song.patStc[b] = sc ? song.patStc[b] | bit : song.patStc[b] & ~bit;
    save(); renderPattern();
    if (ui.sound && nx !== '-') Guitar.strum(Guitar.audio().currentTime + 0.02, firstChord(), nx, shift(), ac ? 1.7 : undefined, sc ? 15 / song.tempo : 0);
  });
  function firstChord() { const T = timeline(); return T.chordAt.find(Boolean) || 'G'; }
  $('applyBars').addEventListener('click', e => {
    e.currentTarget.blur();
    const T = timeline(), n = T.total;
    let a = clamp($('apFrom').value | 0 || 1, 1, n), z = clamp($('apTo').value | 0 || a, 1, n);
    if (z < a) [a, z] = [z, a];
    $('apFrom').value = a; $('apTo').value = z;
    snap();
    for (let g = a - 1; g < z; g++) {                    // the pattern's bar 1 lands on the first bar chosen
      let si = 0; while (si + 1 < T.off.length && T.off[si + 1] <= g) si++;
      const sec = song.sections[si], b = g - T.off[si], k = g - (a - 1);
      sec.bars[b] = patternBar(k); sec.acc = sec.acc || []; sec.acc[b] = patAccBar(k); sec.stc = sec.stc || []; sec.stc[b] = patStcBar(k);
    }
    save(); renderPaper();
  });
  function apFill() {                                    // a stretch marked on the Count row fills in its bars
    const m = ui.mark; if (!m || m.b == null) return;
    const bpb = song.beats; $('apFrom').value = Math.floor(m.a / bpb) + 1; $('apTo').value = Math.floor(m.b / bpb) + 1;
  }
  $('applyAll').addEventListener('click', () => {
    snap(); song.sections.forEach(s => { s.bars = []; ensureBars(s); }); save(); renderPaper();
  });
  $('hear').addEventListener('click', () => {
    const A = Guitar.audio(), spb = SPB(), sx = 60 / song.tempo / 4, ch = firstChord();
    let t = A.currentTime + 0.1;
    for (let rep = 0; rep < (song.pattern.length === 1 ? 2 : 1); rep++) song.pattern.forEach((bar, bi) => {
      for (let x = 0; x < spb; x++) {
        if (ui.met && x % 4 === 0) Guitar.click(t, x === 0);
        if (bar[x] !== '-') Guitar.strum(t, ch, bar[x], shift(), patAccBar(bi) >> x & 1 ? 1.7 : x === 0, patStcBar(bi) >> x & 1 ? sx : 0);
        t += sx;
      }
    });
    setTimeout(() => Guitar.damp(Guitar.now()), (t - A.currentTime) * 1000 + 300);
  });

  /* ---------- accents / staccatos by place: tick places in the bar (1 e & a …), and every strum on those places gets the mark.
     The strums themselves don't change, so a song read off a chart keeps its strums. ---------- */
  const pc = v => { let n = 0; for (v >>>= 0; v; v >>>= 1) n += v & 1; return n; };
  ui.pick = Object.assign({ acc: 0, stc: 0 }, ui.pick); if (ui.pickKind !== 'stc') ui.pickKind = 'acc';
  function renderPick() {
    const spb = SPB(), CT = counts(), k = ui.pickKind, m = ui.pick[k] | 0, mark = k === 'acc' ? '&gt;' : '•';
    const gap = (x, row) => x % 4 ? '' : `<div class="gp ${x === 0 ? 'bar' : 'beat'}${row}"></div>`;
    let h = '';
    for (let x = 0; x < spb; x++) h += gap(x, '') + `<div class="${x % 4 === 0 ? 'ag b' : ''}">${CT[x]}</div>`;
    h += '<div class="gp bar"></div>';
    for (let x = 0; x < spb; x++) h += gap(x, ' gc') + `<div class="c${x % 4 === 0 ? ' ag' : ''}${m >> x & 1 ? ' on' : ''}" data-x="${x}" title="${CT[x]}">${m >> x & 1 ? mark : '·'}</div>`;
    h += '<div class="gp bar gc"></div>';
    const g = $('pkGrid'); g.className = 'pg';
    g.style.gridTemplateColumns = `repeat(${spb / 4}, minmax(0,2fr)${' minmax(0,1fr)'.repeat(4)}) minmax(0,2fr)`;
    g.innerHTML = h;
    $('pkAcc').classList.toggle('on', k === 'acc'); $('pkStc').classList.toggle('on', k === 'stc');
    pickNote();
  }
  function renderPickTo() {
    const v = $('pkTo').value;
    $('pkTo').innerHTML = `<option value="all">Whole song</option>` + song.sections.map((s, i) => `<option value="${s.id}">${i + 1}. ${esc(s.name)}</option>`).join('');
    $('pkTo').value = [...$('pkTo').options].some(o => o.value === v) ? v : 'all';
  }
  function pickNote(msg) {
    const el = $('pkInfo'), k = ui.pickKind, names = [...Array(SPB()).keys()].filter(x => ui.pick[k] >> x & 1).map(x => (x >> 2) + 1 + (x % 4 ? counts()[x] : ''));   // 1, 1e, 1&, 1a, 2 …
    el.classList.toggle('warn', !!msg && /^Tick/.test(msg));
    el.innerHTML = msg ? esc(msg) : (names.length
      ? `Ticked: <b>${esc(names.join(' '))}</b> · <b>Add</b> puts ${k === 'acc' ? 'an accent' : 'a staccato'} on every strum there. Your strums stay as they are.`
      : `Click the places in the bar (1 e &amp; a …) that get ${k === 'acc' ? 'an accent' : 'a staccato'}, then <b>Add</b>. Your strums stay as they are.`);
  }
  $('pkAcc').addEventListener('click', e => { e.currentTarget.blur(); ui.pickKind = 'acc'; saveUi(); renderPick(); });
  $('pkStc').addEventListener('click', e => { e.currentTarget.blur(); ui.pickKind = 'stc'; saveUi(); renderPick(); });
  $('pkGrid').addEventListener('click', e => {
    const c = e.target.closest('.c'); if (!c) return;
    ui.pick[ui.pickKind] ^= 1 << +c.dataset.x; saveUi(); renderPick();
  });
  function pickApply(op) {
    const k = ui.pickKind, spb = SPB(), m = ui.pick[k] & ((1 << spb) - 1), to = $('pkTo').value;
    if (op !== 'clear' && !m) { pickNote('Tick a place first (click 1, &, 2 …).'); return; }
    const secs = to === 'all' ? song.sections : song.sections.filter(s => s.id === to);
    snap(); let n = 0;
    secs.forEach(sec => {
      ensureBars(sec); sec[k] = sec[k] || [];
      for (let b = 0; b < sec.nbars; b++) {
        let can = 0; const bar = sec.bars[b], end = barBeats(sec, b) * 4;      // only places that have a strum (a chuck can't be staccato)
        for (let x = 0; x < end; x++) if (bar[x] !== '-' && !(k === 'stc' && bar[x] === 'X')) can |= 1 << x;
        const old = sec[k][b] | 0, nw = op === 'add' ? old | (m & can) : op === 'remove' ? old & ~m : 0;
        n += pc((nw ^ old) & can) + (op === 'add' ? 0 : pc((nw ^ old) & ~can)); sec[k][b] = nw;
      }
    });
    save(); renderPaper();
    const what = k === 'acc' ? 'accent' : 'staccato', where = to === 'all' ? 'the whole song' : secs[0] ? secs[0].name : '';
    pickNote(n ? `${op === 'add' ? 'Added' : 'Took off'} ${n} ${what}${n > 1 ? 's' : ''} in ${where}. ⌘Z undoes.` : `Nothing changed in ${where}${op === 'add' ? ': no strums on those places, or they are marked already' : ''}.`);
  }
  $('pkAdd').addEventListener('click', e => { e.currentTarget.blur(); pickApply('add'); });
  $('pkDel').addEventListener('click', e => { e.currentTarget.blur(); pickApply('remove'); });
  $('pkClr').addEventListener('click', e => {
    e.currentTarget.blur();
    const to = $('pkTo').value, where = to === 'all' ? 'the whole song' : (song.sections.find(s => s.id === to) || {}).name;
    if (!confirm(`Take every ${ui.pickKind === 'acc' ? 'accent' : 'staccato'} off ${where}? (⌘Z undoes)`)) return;
    pickApply('clear');
  });

  /* Restore strums from a song file (the one read off the sheet music): only sec.bars change.
     Sections match by id, else by name, else by place; words, chords, lyrics and dots stay. */
  let rsFile = null, rsT = 0, rsOff = false;                  // rsOff = restoring the official strums, not a file's
  /* Official strums: this song's own saved version (song.official). "Save as official" records the strums, accents and
     staccatos as they are now; Restore strums… puts them back. Exported with the song. */
  function strumsOf(s) {
    return { beats: s.beats || 4, sections: s.sections.map(x => {
      const n = x.nbars | 0, fill = a => Array.from({ length: n }, (_, b) => (a || [])[b] | 0);
      return { id: x.id, name: x.name, nbars: n, bars: (x.bars || []).slice(0, n), acc: fill(x.acc), stc: fill(x.stc) };
    }) };
  }
  const strumSig = o => o ? JSON.stringify([o.beats, o.sections.map(x => [x.id, x.bars, x.acc, x.stc])]) : '';
  function offPaint() {
    const same = !!song.official && strumSig(song.official) === strumSig(strumsOf(song)), b = $('bOfficial');
    b.disabled = same; b.classList.toggle('main', !same);
    b.textContent = same ? '✓ These are the official strums' : 'Save strums as official';
    b.title = same ? '' : 'Record the strums, accents and staccatos as they are now as this song\'s official version. Restore strums… brings them back.';
  }
  $('bOfficial').addEventListener('click', () => {
    snap(); song.official = strumsOf(song); save(); offPaint();
    $('rsInfo').textContent = 'Saved as the official strums of this song. ⌘Z undoes.';
    $('rsBtns').hidden = true; $('rsBox').hidden = false; clearTimeout(rsT); rsT = setTimeout(() => { $('rsBox').hidden = true; }, 6000);
  });
  $('rsFile').addEventListener('click', () => $('fRestore').click());
  $('bRestore').addEventListener('click', e => {
    e.currentTarget.blur();
    if (!song.official || (song.official.beats || 4) !== song.beats || !rsMatch(song.official).length) { $('fRestore').click(); return; }
    rsFile = song.official; rsOff = true;
    $('rsInfo').innerHTML = 'Put back this song\'s <b>official strums</b>? Words, chords and lyrics stay.';
    clearTimeout(rsT); $('rsFile').hidden = false; $('rsBtns').hidden = false; $('rsBox').hidden = false;
  });
  function rsMatch(f) {
    const used = new Set(), out = [];
    song.sections.forEach((sec, i) => {
      let j = f.sections.findIndex((x, k) => !used.has(k) && x.id === sec.id);
      if (j < 0) j = f.sections.findIndex((x, k) => !used.has(k) && (x.name || '').trim().toLowerCase() === (sec.name || '').trim().toLowerCase());
      if (j < 0 && f.sections.length === song.sections.length && !used.has(i)) j = i;
      if (j >= 0) { used.add(j); out.push([sec, f.sections[j]]); }
    });
    return out;
  }
  $('fRestore').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const s = JSON.parse(await f.text());
      if (!s || !Array.isArray(s.sections)) throw new Error('not a Strum & Sing song');
      if ((s.beats || 4) !== song.beats) throw new Error(`the file is in ${s.beats || 4}/4 and this song is in ${song.beats}/4`);
      const pairs = rsMatch(s);
      if (!pairs.length) throw new Error('none of its sections match this song');
      rsFile = s; rsOff = false; $('rsFile').hidden = true;
      const miss = song.sections.length - pairs.length, odd = pairs.filter(([a, b]) => (b.bars || []).length !== a.nbars).map(([a]) => a.name);
      const fm = s.sections.some(x => (x.acc || []).some(v => v) || (x.stc || []).some(v => v));
      $('rsInfo').innerHTML = `From <b>${esc(s.title || f.name)}</b>: ${pairs.length} of ${song.sections.length} sections match.` +
        (miss ? ` ${miss} stay as they are.` : '') + (odd.length ? ` Different bar count in ${esc(odd.join(', '))}: only the bars both have are restored.` : '') +
        ` Words, chords and lyrics stay.${fm ? '' : ' The file has no accents or staccatos.'}`;
      clearTimeout(rsT); $('rsBtns').hidden = false; $('rsBox').hidden = false;
    } catch (err) { alert('Could not restore: ' + err.message); }
  });
  function rsApply(keep) {
    const s = rsFile; rsFile = null; $('rsBox').hidden = true; if (!s) return;
    const spb = SPB(); snap(); let nb = 0;
    rsMatch(s).forEach(([sec, src]) => {
      ensureBars(sec); sec.acc = sec.acc || []; sec.stc = sec.stc || [];
      for (let b = 0; b < sec.nbars; b++) {
        const bar = (src.bars || [])[b]; if (typeof bar !== 'string' || bar.length !== spb) continue;
        const was = sec.bars[b] + (sec.acc[b] | 0) + '/' + (sec.stc[b] | 0);
        sec.bars[b] = bar;
        let hit = 0, nx = 0;                                  // marks only where a strum is (no staccato on a chuck)
        for (let x = 0; x < spb; x++) if (bar[x] !== '-') { hit |= 1 << x; if (bar[x] !== 'X') nx |= 1 << x; }
        const a = keep ? sec.acc[b] | 0 : (src.acc || [])[b] | 0, z = keep ? sec.stc[b] | 0 : (src.stc || [])[b] | 0;
        sec.acc[b] = a & hit; sec.stc[b] = z & nx;
        if (was !== bar + sec.acc[b] + '/' + sec.stc[b]) nb++;
      }
    });
    save(); renderPaper();
    $('rsInfo').textContent = nb ? `Restored ${nb} bar${nb > 1 ? 's' : ''} from ${rsOff ? 'the official strums' : 'the file'}${keep ? ', kept your accents & staccatos' : ''}. ⌘Z undoes.` : 'Nothing to change: this song already matches ' + (rsOff ? 'the official strums.' : 'the file.');
    $('rsBtns').hidden = true; $('rsBox').hidden = false;
    clearTimeout(rsT); rsT = setTimeout(() => { $('rsBox').hidden = true; }, 8000);
  }
  $('rsKeep').addEventListener('click', () => rsApply(true));
  $('rsAll').addEventListener('click', () => rsApply(false));
  $('rsNo').addEventListener('click', () => { rsFile = null; $('rsBox').hidden = true; });

  // sections
  $('lyrText').addEventListener('input', e => {
    snap('lyrText'); lyrSetText(e.target.value); save(); deriveLyrics(); renderLyrBox();
    song.sections.forEach((_, i) => refreshInfo(i)); paperSoon();
  });
  $('lyrText').addEventListener('paste', e => {
    if (!ui.autoSplit) return;
    e.preventDefault();
    const t = e.target, txt = Syl.hyphenate(e.clipboardData.getData('text/plain').replace(/\r/g, ''));
    t.setRangeText(txt, t.selectionStart, t.selectionEnd, 'end');
    t.dispatchEvent(new Event('input', { bubbles: true }));
  });
  $('lyrSplit').addEventListener('click', e => {
    e.currentTarget.blur(); const t = Syl.hyphenate(song.lyr.text); if (t === song.lyr.text) return;
    snap(); lyrSetText(t); ui.sel = null; lyrDone(-1);
  });
  $('lyrPlace').addEventListener('click', e => {
    e.currentTarget.blur();
    if (!confirm('Put every syllable back on the dots in order? Your pushes and moves are forgotten (⌘Z undoes).')) return;
    snap(); song.lyr.at = []; song.lyr.len = []; ui.sel = null; lyrDone(-1);
  });
  $('autoSplit').checked = ui.autoSplit;
  $('autoSplit').addEventListener('change', e => { ui.autoSplit = e.target.checked; saveUi(); });
  $('addSec').addEventListener('click', () => { snap(); song.sections.push(newSection('Section ' + (song.sections.length + 1), 8)); afterStructure(); });
  function afterStructure() { song.sections.forEach(ensureBars); save(); ui.sel = null; ui.mark = null; renderSections(); renderFrom(); renderPaper(); }
  const secOf = el => { const c = el.closest('.sc'); return c ? +c.dataset.i : -1; };
  $('secList').addEventListener('input', e => {
    const i = secOf(e.target); if (i < 0) return;
    const sec = song.sections[i], t = e.target;
    if (t.classList.contains('s-name')) { snap('name' + i); sec.name = t.value; renderFrom(); }
    else if (t.classList.contains('s-chords')) {
      snap('ch' + i); sec.chords = t.value;
      const n = chordCells(sec).length;
      if (n > sec.nbars) { sec.nbars = n; t.closest('.sc').querySelector('.s-bars').value = n; }
    }
    else if (t.classList.contains('s-lyr')) { snap('lyr' + i); const old = sec.lyrics; sec.lyrics = t.value; normalizePlace(sec, old); }
    else return;
    ensureBars(sec); save(); refreshInfo(i); paperSoon();
  });
  $('secList').addEventListener('change', e => {
    const i = secOf(e.target); if (i < 0 || !e.target.classList.contains('s-bars')) return;
    snap(); const sec = song.sections[i]; sec.nbars = clamp(+e.target.value | 0, 1, 96); e.target.value = sec.nbars;
    ensureBars(sec); save(); refreshInfo(i); renderPaper();
  });
  $('secList').addEventListener('paste', e => {
    const t = e.target; if (!t.classList.contains('s-lyr') || !ui.autoSplit) return;
    e.preventDefault();
    const txt = Syl.hyphenate(e.clipboardData.getData('text/plain').replace(/\r/g, ''));
    t.setRangeText(txt, t.selectionStart, t.selectionEnd, 'end');
    t.dispatchEvent(new Event('input', { bubbles: true }));
  });
  $('secList').addEventListener('click', e => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const i = secOf(b), a = b.dataset.a, S = song.sections;
    snap();
    if (a === 'up' && i > 0) [S[i - 1], S[i]] = [S[i], S[i - 1]];
    else if (a === 'down' && i < S.length - 1) [S[i + 1], S[i]] = [S[i], S[i + 1]];
    else if (a === 'dup') { const c = JSON.parse(JSON.stringify(S[i])); c.id = uid(); S.splice(i + 1, 0, c); }
    else if (a === 'del') { if (!confirm(`Delete section "${S[i].name}"? (⌘Z undoes)`)) { undoS.pop(); return; } S.splice(i, 1); }
    else if (a === 'split') {
      const sec = S[i], old = sec.lyrics; sec.lyrics = Syl.hyphenate(sec.lyrics); normalizePlace(sec, old);
      b.closest('.sc').querySelector('.s-lyr').value = sec.lyrics; save(); refreshInfo(i); renderPaper(); return;
    }
    else if (a === 'place') { S[i].place = []; save(); renderPaper(); return; }
    else if (a === 'dots') { S[i].dots = []; delete S[i].dotLen; delete S[i].dotPitch; save(); renderSections(); renderPaper(); return; }
    else if (a === 'pattern') { S[i].bars = []; ensureBars(S[i]); save(); renderPaper(); return; }
    afterStructure();
  });

  // paste whole lyrics → sections
  $('pasteAll').addEventListener('click', () => { $('pasteText').value = ''; $('dlgPaste').showModal(); $('pasteText').focus(); });
  $('pasteCancel').addEventListener('click', () => $('dlgPaste').close());
  $('pasteReplace').addEventListener('click', () => makeSections(true));
  $('pasteAdd').addEventListener('click', () => makeSections(false));
  const HEAD = /^\s*(?:\[([^\]]+)\]|((?:pre-?\s?chorus|chorus|verse|bridge|intro|outro|refrain|hook|tag|interlude|ending)\b[^:]*):?)\s*$/i;
  function makeSections(replace) {
    const txt = $('pasteText').value.replace(/\r/g, '');
    const out = [], seen = {};
    let cur = null, pendingName = null, n = 0;
    const flush = () => { if (cur && cur.lines.length) out.push(cur); cur = null; };
    const repeat = () => {          // a heading with no lines under it = repeat that part
      const key = pendingName && pendingName.toLowerCase().replace(/\s*x\s*\d+$/, '');
      if (key && seen[key]) out.push({ copyOf: seen[key] });
    };
    txt.split('\n').forEach(line => {
      const m = line.match(HEAD);
      if (m) { flush(); repeat(); pendingName = (m[1] || m[2]).trim(); return; }
      if (!line.trim()) { flush(); return; }
      if (!cur) {
        cur = { name: pendingName || 'Section ' + (++n + (replace ? 0 : song.sections.length)), lines: [] };
        seen[cur.name.toLowerCase()] = cur; pendingName = null;
      }
      cur.lines.push(line.trim());
    });
    flush(); repeat();
    if (!out.length) { alert('No lyrics found.'); return; }
    snap();
    const made = [];
    out.forEach(o => {
      if (o.copyOf) { const c = JSON.parse(JSON.stringify(o.copyOf.made)); c.id = uid(); made.push(c); return; }
      const sec = newSection(o.name, Math.max(2, o.lines.length * 2));
      sec.lyrics = ui.autoSplit ? Syl.hyphenate(o.lines.join('\n')) : o.lines.join('\n');
      o.made = sec; made.push(sec);
    });
    song.sections = replace ? made : song.sections.concat(made);
    song.lyr = lyrFromSections(); lyrSig = lyrSigNow(); lyrSpb = SPB();
    $('dlgPaste').close(); afterStructure(); renderLyrBox();
  }


  /* ---------- chords on the sheet: click one, ← → moves it by 16ths, type to rename, Delete removes ----------
     The Chords line stays the truth: a changed bar is written back in its shortest form (whole bar / halves / beats / eighths / 16ths). */
  function barText(o, nb, meter) {
    const ks = Object.keys(o).map(Number).filter(x => x < nb * 4).sort((a, b) => a - b);
    let t;
    if (!ks.length) t = meter ? '' : '%';
    else if (ks.length === 1 && ks[0] === 0) t = o[0];
    else if (nb > 2 && nb % 2 === 0 && ks.every(x => x === 0 || x === nb / 2 * 4)) t = (o[0] || '.') + ' ' + o[nb / 2 * 4];
    else {
      const per = [4, 2, 1].find(p => { const n = nb * 4 / p; return ks.every(x => x % p === 0) && (n >= 3 || (n === 2 && nb === 2 && p === 4)); });
      t = Array.from({ length: nb * 4 / per }, (_, k) => o[k * per] || '.').join(' ');
    }
    return meter ? (meter + (t ? ' ' + t : '')) : t;
  }
  function setBarChords(s, b, o) {         // write one bar's chords back into the section's Chords line
    const sec = song.sections[s];
    const parts = sec.chords.trim().replace(/^\|/, '').replace(/\|\s*$/, '').split(/(\||\n)/);
    if (parts.length === 1 && !parts[0].trim()) parts.length = 0;
    while (parts.length < 2 * b + 1) { if (parts.length) parts.push('|'); parts.push(' % '); }
    const toks = (parts[2 * b] || '').trim().split(/\s+/).filter(Boolean), meter = METER.test(toks[0] || '') ? toks[0] : '';
    const nb = meter ? Math.min(+meter[0], song.beats) : song.beats;
    parts[2 * b] = (b ? ' ' : '') + barText(o, nb, meter) + ' ';
    sec.chords = parts.join('').trim();
    const inp = document.querySelector(`.sc[data-i="${s}"] .s-chords`); if (inp) inp.value = sec.chords;
  }
  function chordList() {
    const T = timeline(), spb = SPB(), out = [];
    song.sections.forEach((sec, s) => chordBars(sec).forEach((o, b) => Object.keys(o).forEach(x =>
      out.push({ s, b, x: +x, c: o[x], g: (T.off[s] + b) * spb + +x }))));
    return out.sort((a, b) => a.g - b.g);
  }
  function slotOf(g) {                     // song slot → section, bar, 16th
    const T = timeline(), spb = SPB();
    let s = T.off.findIndex((o, i) => g >= o * spb && g < (o + song.sections[i].nbars) * spb); if (s < 0) return null;
    const r = g - T.off[s] * spb; return { s, b: Math.floor(r / spb), x: r % spb };
  }
  function chordsDone(g) { ui.chSel = g == null ? null : { g }; save(); song.sections.forEach((_, i) => refreshInfo(i)); renderPaper(); }
  function chordPut(g, c) {                // c = name, or null to remove the chord at g
    const p = slotOf(g); if (!p) return;
    const o = chordBars(song.sections[p.s])[p.b];
    if (c) o[p.x] = c; else delete o[p.x];
    setBarChords(p.s, p.b, o);
  }
  function chordMove(d) {
    const L = chordList(), k = L.findIndex(e => e.g === (ui.chSel && ui.chSel.g)); if (k < 0) return;
    const T = timeline(), e = L[k], lo = k ? L[k - 1].g : -1, hi = k + 1 < L.length ? L[k + 1].g : T.dead.length;
    let g = e.g + d; while (g > lo && g < hi && T.dead[g]) g += d;   // a short bar's missing beats are skipped
    if (g <= lo || g >= hi) return;
    snap('chord'); chordPut(e.g, null); chordPut(g, e.c); chordsDone(g);
  }
  function chordEdit(cell, g, first) {     // type a chord name; Enter puts it in, empty removes it, Esc leaves it
    const was = (chordList().find(e => e.g === g) || {}).c || '';
    const inp = document.createElement('input');
    inp.value = first != null ? first : was; inp.spellcheck = false;
    inp.title = 'Chord name · Enter puts it in · empty = remove · Esc = leave it';
    cell.appendChild(inp); inp.focus(); if (first == null) inp.select();
    let done = false;
    const finish = ok => {
      if (done) return; done = true;
      const v = inp.value.trim().replace(/\s+/g, '');
      if (!ok || v === was || v === '.' || v === '%' || METER.test(v)) { inp.remove(); renderPaper(); return; }
      snap(); chordPut(g, v || null); chordsDone(v ? g : null);
    };
    inp.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') finish(true); if (ev.key === 'Escape') finish(false); });
    inp.addEventListener('blur', () => finish(true));
  }

  /* ---------- paper events: strums + words ---------- */
  $('paper').addEventListener('click', e => {
    const st = e.target.closest('.r-st');
    if (st && e.altKey) {                      // ⌥-click a strum = staccato on / off (dot: short, choked)
      const b = +st.dataset.b, x = +st.dataset.x, sec = song.sections[+st.dataset.s], c = sec.bars[b][x];
      if (c === '-' || c === 'X') return;
      snap(); sec.stc = sec.stc || []; sec.stc[b] = (sec.stc[b] | 0) ^ (1 << x); save(); renderPaper();
      if (ui.sound && !playing) Guitar.strum(Guitar.audio().currentTime + 0.02, timeline().chordAt[+st.dataset.g], c, shift(), isAcc(sec, b, x) ? 1.7 : undefined, isStc(sec, b, x) ? 15 / song.tempo : 0);
      return;
    }
    if (st && e.shiftKey) {                    // ⇧-click a strum = accent on / off
      const si = +st.dataset.s, b = +st.dataset.b, x = +st.dataset.x, sec = song.sections[si];
      if (sec.bars[b][x] === '-') return;
      snap(); sec.acc = sec.acc || []; sec.acc[b] = (sec.acc[b] | 0) ^ (1 << x);
      ui.accFrom = { s: si, b }; save(); renderPaper(); accPaint(); return;
    }
    if (st) {
      const sec = song.sections[+st.dataset.s], b = +st.dataset.b, x = +st.dataset.x, bar = sec.bars[b];
      const nx = CYCLE[(CYCLE.indexOf(bar[x]) + 1) % CYCLE.length];
      snap(); sec.bars[b] = bar.slice(0, x) + nx + bar.slice(x + 1); save(); renderPaper();
      if (ui.sound && nx !== '-' && !playing) Guitar.strum(Guitar.audio().currentTime + 0.02, timeline().chordAt[+st.dataset.g], nx, shift());
      return;
    }
    const chc = e.target.closest('.r-ch');
    if (chc && !chc.classList.contains('dead')) {   // chord row: click a chord = select it; click an empty spot = type a new chord there
      const g = +chc.dataset.cg; ui.sel = null;
      if (chc.querySelector('span')) { ui.chSel = { g }; renderPaper(); }
      else { ui.chSel = null; renderPaper(); const c2 = $('paper').querySelector(`.r-ch[data-cg="${g}"]`); if (c2) chordEdit(c2, g, null); }
      return;
    }
    if (ui.chSel) { ui.chSel = null; renderPaper(); }
    const sy = e.target.closest('.sy'), cell = e.target.closest('.r-w');
    if (cell && e.altKey) {                    // ⌥-click = add / remove a dot (sung note)
      const si = +cell.dataset.s, p = +cell.dataset.p, sec = song.sections[si], d = sec.dots || [];
      snap(); sec.dots = d.includes(p) ? d.filter(x => x !== p) : d.concat(p).sort((a, b) => a - b);
      if (sec.dotLen) delete sec.dotLen[p];       // a removed or new dot has no length from the sheet
      if (sec.dotPitch) delete sec.dotPitch[p];
      save(); refreshInfo(si); renderPaper(); return;
    }
    if (sy && cell) { ui.sel = { s: +cell.dataset.s, i: +sy.dataset.i, j: +sy.dataset.j }; renderPaper(); return; }
    if (cell && ui.sel) { const k = selK(); if (k >= 0) lyrMoveTo(k, timeline().off[+cell.dataset.s] * SPB() + +cell.dataset.p); return; }
    if (ui.sel) { ui.sel = null; renderPaper(); }
  });
  function openSylEdit(sy, cell, first) {   // type over a syllable; Enter puts it in, Esc leaves it
    const k = selK() >= 0 && sy.classList.contains('sel') ? selK() : lyrK.findIndex(m => m && m.s === +cell.dataset.s && m.i === +sy.dataset.i && m.j === +sy.dataset.j);
    if (k < 0) return;
    const inp = document.createElement('input'), was = sy.textContent.replace(/-$/, '');
    inp.value = first != null ? first : was;
    inp.title = 'Enter puts it in · a hyphen makes two syllables · empty = remove it · Esc = leave it';
    cell.appendChild(inp); inp.focus(); if (first == null) inp.select();
    let done = false;
    const finish = ok => { if (done) return; done = true; if (ok && inp.value.trim() !== was) lyrEdit(k, inp.value); else { inp.remove(); renderPaper(); } };
    inp.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') finish(true); if (ev.key === 'Escape') finish(false); });
    inp.addEventListener('blur', () => finish(true));
  }
  $('paper').addEventListener('dblclick', e => {
    const chc = e.target.closest('.r-ch');
    if (chc && chc.querySelector('span')) { chordEdit(chc, +chc.dataset.cg, null); return; }
    const sy = e.target.closest('.sy'), cell = e.target.closest('.r-w'); if (!sy || !cell) return;
    openSylEdit(sy, cell, null);
  });
  function editSyl(si, i, j, val) {
    const sec = song.sections[si], raw = sec.lyrics.split('\n'), idx = rawLineIdx(sec);
    const words = raw[idx[i]].trim().split(/\s+/);
    let c = 0;
    for (let w = 0; w < words.length; w++) {
      const parts = words[w].split('-').filter(p => p !== '');
      if (c + parts.length > j) { parts[j - c] = val; words[w] = parts.filter(p => p !== '').join('-'); break; }
      c += parts.length;
    }
    snap();
    const old = sec.lyrics;
    raw[idx[i]] = words.filter(Boolean).join(' ');
    sec.lyrics = raw.join('\n'); normalizePlace(sec, old);
    const ta = document.querySelector(`.sc[data-i="${si}"] .s-lyr`); if (ta) ta.value = sec.lyrics;
    save(); refreshInfo(si); renderPaper();
  }
  function selLine() {
    if (!ui.sel) return null;
    const sec = song.sections[ui.sel.s]; if (!sec) return null;
    const P = placeSec(sec), ln = P.byLine[ui.sel.i];
    if (!ln || ui.sel.j >= ln.pos.length) { ui.sel = null; return null; }
    return { sec, P, ln, S: sec.nbars * SPB() };
  }
  function push(e, j, p, S) {              // put syllable j at p; neighbours in the line get pushed along
    const n = e.pos.length, st = n * GR <= S ? GR : 1;
    e.pos[j] = clamp(p, j * st, S - (n - j) * st);
    for (let k = j + 1; k < n; k++) if (e.pos[k] <= e.pos[k - 1]) e.pos[k] = e.pos[k - 1] + st;
    for (let k = j - 1; k >= 0; k--) if (e.pos[k] >= e.pos[k + 1]) e.pos[k] = e.pos[k + 1] - st;
  }
  function moveTo(p) {
    const L = selLine(); if (!L) return;
    snap(); push(materialize(L.sec, ui.sel.i), ui.sel.j, p, L.S);
    save(); renderPaper();
  }
  function nudge(d, mode) {
    const L = selLine(); if (!L) return;
    snap('nudge'); const e = materialize(L.sec, ui.sel.i), j = ui.sel.j, n = e.pos.length;
    if (mode === 'len') {
      const eff = placeSec(L.sec).syl.find(s => s.i === ui.sel.i && s.j === j).eff;
      e.len[j] = Math.max(GR, eff + d * GR);
    } else if (mode === 'ripple') {
      const lo = (j > 0 ? e.pos[j - 1] + GR : 0) - e.pos[j], hi = L.S - GR - e.pos[n - 1];
      const dd = clamp(d * GR, lo, hi); for (let k = j; k < n; k++) e.pos[k] += dd;
    } else push(e, j, e.pos[j] + d * GR, L.S);
    save(); renderPaper();
  }
  function selStep(d) {
    const all = [];
    song.sections.forEach((sec, s) => placeSec(sec).syl.forEach(x => all.push({ s, i: x.i, j: x.j })));
    if (!all.length) return;
    let k = ui.sel ? all.findIndex(x => x.s === ui.sel.s && x.i === ui.sel.i && x.j === ui.sel.j) : -1;
    k = clamp(k + d, 0, all.length - 1); ui.sel = all[k]; renderPaper();
    const el = $('paper').querySelector('.sy.sel'); if (el) el.scrollIntoView({ block: 'nearest' });
  }


  /* ---------- backing track ----------
     The MP3 is kept in this browser (IndexedDB), never uploaded. The song keeps only its settings:
     song.track = { key, name, start (seconds where bar 1 beat 1 is), bpm (the track's tempo) }.
     A practice track from strum-prep (scripts/strum-prep) is three files: the band, the vocal, and a sync
     file with the recording's time of every played beat. Then song.track also has synced: true and
     vocal: true, and IndexedDB keeps the vocal at key + ':vocal' and the sync file at key + ':sync'.
     Play then follows the band's own beat, which drifts, instead of one fixed tempo. */
  const IDB = (() => {
    let dbp;
    const db = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open('strumSingTracks', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('tracks');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
    const run = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => {
      const t = d.transaction('tracks', mode), q = fn(t.objectStore('tracks'));
      t.oncomplete = () => res(q.result); t.onerror = () => rej(t.error);
    }); };
    return { get: k => run('readonly', st => st.get(k)), put: (k, v) => run('readwrite', st => st.put(v, k)), del: k => run('readwrite', st => st.delete(k)) };
  })();
  // the track is decoded and scheduled on the same audio clock as the strums and the metronome (sample-exact in every browser)
  let trkBuf = null, trkFor = null, trkGain = null, trkSrc = null, slowCache = {};   // trkFor = key of the decoded track
  let vocBuf = null, vocGain = null, vocSrc = null, trkSync = null;                   // the singer alone + the beat map (practice tracks)
  function trackReady() {                    // the backing track, when Play should follow it
    if (!ui.track || !song.track || trkFor !== song.track.key || !trkBuf) return null;
    const A = Guitar.audio();
    if (!trkGain) { trkGain = A.createGain(); trkGain.gain.value = ui.vTrack / 100; trkGain.connect(A.destination); }
    // practice track: the slider by Track is the band's volume, Vocal is the singer's: each on its own,
    // so band down + vocal up = the singer alone (the Track tick still turns the whole recording on/off)
    if (!vocGain) { vocGain = A.createGain(); vocGain.gain.value = ui.vVocal / 100; vocGain.connect(A.destination); }
    return { meta: song.track, sync: trkSync };
  }
  async function loadTrack() {
    const m = song.track; trkFor = null; trkBuf = null; vocBuf = null; trkSync = null; slowCache = {};
    if (m) {
      try {
        const r = await IDB.get(m.key);
        if (r && song.track === m) {
          renderTrack('Opening the track…');
          const A = Guitar.audio(), buf = await A.decodeAudioData(await r.blob.arrayBuffer());
          let vb = null, sy = null;
          if (m.synced) {
            sy = await IDB.get(m.key + ':sync');
            const rv = m.vocal ? await IDB.get(m.key + ':vocal') : null;
            if (rv) vb = await A.decodeAudioData(await rv.blob.arrayBuffer());
          }
          if (song.track === m) {
            trkBuf = buf; vocBuf = vb; trkSync = sy && sy.beats && sy.beats.length > 1 ? sy : null; trkFor = m.key;
            if (ui.speed !== 1) setTimeout(() => prepSlow(ui.speed), 50);
          }
        }
      } catch (e) { /* no IndexedDB (private window) or an unreadable file: the song plays without its track */ }
    }
    renderTrack();
    $('vocCtl').hidden = !vocBuf;
    // with a separate vocal, the Track slider only moves the band: say so
    const tl = $('oTrack').parentNode; tl.lastChild.textContent = vocBuf ? ' Band' : ' Track';
    $('vTrack').title = vocBuf ? 'Band volume (all the way left = the singer alone)' : 'Track volume (middle = normal)';
    if (ui.view === 'roll') renderRoll();
  }
  function prepSlow(sp) { slowBuf(sp); if (vocBuf) slowBuf(sp, 'vocal'); }
  const slowReady = sp => sp === 1 || ['band', vocBuf && 'vocal'].filter(Boolean).every(w => slowCache[w] && slowCache[w].sp === sp && slowCache[w].key === trkFor);
  // slower without dropping the pitch: overlap-add of short windows, each nudged to where it fits the last one best (WSOLA)
  function slowBuf(sp, which = 'band') {
    const src = which === 'vocal' ? vocBuf : trkBuf;
    if (sp === 1 || !src) return src;
    const c = slowCache[which];
    if (c && c.sp === sp && c.key === trkFor) return c.buf;
    const N = 2048, Hs = 1024, Ha = Hs * sp, D = 512, ch = src.numberOfChannels, L = src.length;
    const ins = []; for (let c = 0; c < ch; c++) ins.push(src.getChannelData(c));
    const mono = ch > 1 ? ins[0].map((v, i) => (v + ins[1][i]) / 2) : ins[0];
    const outLen = Math.ceil(L / sp) + N, out = []; for (let c = 0; c < ch; c++) out.push(new Float32Array(outLen));
    const win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
    const fit = (tg, p, step) => { let q = 0; for (let i = 0; i < Hs; i += step) q += mono[tg + i] * mono[p + i]; return q; };
    let prev = 0;
    for (let k = 0; ; k++) {
      const o = k * Hs, nom = Math.round(k * Ha);
      if (nom + N + D >= L) break;
      let pos = nom;
      if (k) {
        const tg = prev + Hs; let best = -Infinity;
        for (let p = Math.max(0, nom - D); p <= nom + D; p += 8) { const q = fit(tg, p, 4); if (q > best) { best = q; pos = p; } }
        const c0 = pos; for (let p = Math.max(0, c0 - 7); p <= c0 + 7; p++) { const q = fit(tg, p, 2); if (q > best) { best = q; pos = p; } }
      }
      for (let c = 0; c < ch; c++) { const a = ins[c], b = out[c]; for (let i = 0; i < N; i++) b[o + i] += a[pos + i] * win[i]; }
      prev = pos;
    }
    const res = Guitar.audio().createBuffer(ch, outLen, src.sampleRate);
    out.forEach((b, c) => res.copyToChannel(b, c));
    slowCache[which] = { sp, key: trkFor, buf: res };
    return res;
  }
  // practice track: the recording's time of a place among the played 16ths (fractional), following the band's beat
  function recAt(q) {
    const B = trkSync.beats, n = B.length, b = q / 4;
    if (b <= 0) return B[0] + b * (B[1] - B[0]);
    if (b >= n - 1) return B[n - 1] + (b - n + 1) * (B[n - 1] - B[n - 2]);
    const i = Math.floor(b); return B[i] + (b - i) * (B[i + 1] - B[i]);
  }
  function placeAt(s) {                      // and back: recording seconds → place among the played 16ths
    const B = trkSync.beats, n = B.length;
    if (s <= B[0]) return 4 * (s - B[0]) / (B[1] - B[0]);
    if (s >= B[n - 1]) return 4 * (n - 1 + (s - B[n - 1]) / (B[n - 1] - B[n - 2]));
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (B[mid] <= s) lo = mid; else hi = mid; }
    return 4 * (lo + (s - B[lo]) / (B[lo + 1] - B[lo]));
  }
  const mmss = t => isFinite(t) ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}` : '';
  function renderTrack(msg) {
    const m = song.track, have = !!(m && trkFor === m.key);
    $('trkCtl').hidden = !have;
    $('trkBody').innerHTML = msg ? `<div class="hint">${msg}</div>`
      : !m ? `<div class="hint">Load an MP3 to play along with. It stays in this browser on this computer; it is not uploaded.</div>`
      : !have ? `<div class="hint"><b>${esc(m.name)}</b> isn't in this browser. Load the file${m.synced ? 's' : ''} again — ${m.synced ? 'band, vocal and sync together' : 'its settings are kept'}.</div>`
      : trkSync ? syncedInfo(m)
      : `<div class="row"><b class="trk-n">${esc(m.name)}</b><span class="hint">${mmss(trkBuf.duration)}</span></div>
        <div class="row"><label class="fld">Bar 1 starts at (sec)<input type="number" id="trkStart" step="0.01" min="0" value="${m.start.toFixed(2)}"></label>
          <button data-t="early" title="Bar 1 one beat earlier">◀ beat</button><button data-t="late" title="Bar 1 one beat later">beat ▶</button></div>
        <div class="row"><label class="fld">Track tempo<input type="number" id="trkBpm" step="0.01" min="30" max="250" value="${m.bpm.toFixed(2)}"></label>
          <button data-t="find" title="Listen to the track again and find its tempo and where bar 1 starts">Find beat</button><button data-t="del">Remove</button></div>
        <div class="hint">Play follows the track (♩ = ${m.bpm.toFixed(2)}). Started mid-song, the track begins one bar early. Loop starts it again each time.</div>`;
  }
  function syncedInfo(m) {
    const B = trkSync.beats, bpm = [];
    for (let i = 4; i < B.length; i++) bpm.push(240 / (B[i] - B[i - 4]));   // over a bar of 4 beats, so one late hit doesn't count
    const lo = Math.round(Math.min(...bpm)), hi = Math.round(Math.max(...bpm)), at = s => `${mmss(s)}.${Math.floor(s * 10 % 10)}`;
    return `<div class="row"><b class="trk-n">${esc(trkSync.recording || m.name)}</b><span class="hint">${mmss(trkBuf.duration)}</span></div>
      <div class="hint">Practice track: band${vocBuf ? ' + vocal' : ''}, synced to the recording's own beat — bar 1 ${B[0] < 0 ? Math.abs(B[0]).toFixed(1) + ' s before the recording starts' : 'at ' + at(B[0])}, the band plays ${lo === hi ? '♩ = ' + lo : lo + '–' + hi + ' BPM'}.
        Play, the metronome, strums and the roll follow it. ${vocBuf ? 'On the play bar, <b>Band</b> and <b>Vocal</b> each have their own volume: Vocal down = sing it yourself, Band down = the singer alone.' : ''}</div>
      <div class="row"><button data-t="del">Remove</button></div>`;
  }
  // listen to the track: the steadiest beat grid near the song's tempo, then the first beat where the music is really playing
  function findBeat(ab, guess) {
    const d = ab.getChannelData(0), sr = ab.sampleRate, hop = 128, fr = sr / hop, n = Math.floor(d.length / hop);
    const env = new Float32Array(n);
    for (let i = 0; i < n; i++) { let q = 0; for (let j = 0; j < hop; j++) { const v = d[i * hop + j]; q += v * v; } env[i] = Math.log(1e-6 + Math.sqrt(q / hop)); }
    const on = new Float32Array(n); for (let i = 2; i < n; i++) on[i] = Math.max(0, env[i] - env[i - 2]);
    const sm = new Float32Array(n); for (let i = 2; i < n - 2; i++) sm[i] = (on[i - 2] + 2 * on[i - 1] + 3 * on[i] + 2 * on[i + 1] + on[i + 2]) / 9;
    const score = (bpm, ph) => { const P = fr * 60 / bpm; let q = 0, c = 0; for (let t = ph; t < n; t += P) { q += sm[Math.round(t)]; c++; } return q / c; };
    const search = (lo, hi, step, best) => {
      for (let bpm = lo; bpm <= hi; bpm += step) { const P = fr * 60 / bpm; for (let ph = 0; ph < P; ph++) { const q = score(bpm, ph); if (q > best[0]) best = [q, bpm, ph]; } }
      return best;
    };
    let best = search(Math.max(30, guess - 8), guess + 8, 0.1, [-1, guess, 0]);
    best = search(best[1] - 0.15, best[1] + 0.15, 0.01, best);
    const bpm = best[1], B = 60 / bpm, t0 = best[2] / fr;
    const db = [];                                         // loudness of each beat of the grid
    for (let t = t0; t + B < d.length / sr; t += B) {
      let q = 0, c = 0; for (let i = Math.floor(t * sr); i < (t + B) * sr; i += 4) { q += d[i] * d[i]; c++; }
      db.push(10 * Math.log10(1e-12 + q / c));
    }
    const med = [...db].sort((a, b) => a - b)[db.length >> 1];
    const k = Math.max(0, db.findIndex(v => v > med - 8));   // count-in clicks are much quieter than the band
    return { bpm: Math.round(bpm * 100) / 100, start: Math.round((t0 + k * B) * 100) / 100 };
  }
  $('trkLoad').addEventListener('click', e => { e.currentTarget.blur(); $('trkFile').click(); });
  $('trkFile').addEventListener('change', async e => {
    const files = [...e.target.files]; e.target.value = ''; if (!files.length) return;
    if (files.length > 1 || /\.json$/i.test(files[0].name)) { loadPractice(files); return; }
    const f = files[0];
    stop();
    const same = song.track && song.track.name === f.name;       // the same file again (another computer): keep its settings
    const key = same ? song.track.key : uid();
    try {
      renderTrack('Saving the track in this browser…');
      await IDB.put(key, { blob: f, name: f.name });
      let meta = same ? { ...song.track } : null;
      if (!meta) {
        renderTrack('Listening for the beat… (a few seconds)');
        const ab = await Guitar.audio().decodeAudioData(await f.arrayBuffer());
        meta = { key, name: f.name, ...findBeat(ab, song.tempo) };
      }
      snap(); song.track = meta; save(); await loadTrack();
    } catch (err) { renderTrack(); alert("Couldn't use that file: " + (err && err.message || err)); }
  });
  // strum-prep's three files: "<Song> - band.m4a", "<Song> - vocal.m4a", "<Song>.sync.json"
  async function loadPractice(files) {
    const js = files.find(f => /\.json$/i.test(f.name));
    if (!js) { alert('Pick the sync file too (".sync.json"), together with the band and vocal files.'); return; }
    let sy;
    try { sy = JSON.parse(await js.text()); } catch (err) { alert("Couldn't read " + js.name); return; }
    if (!sy || sy.format !== 'strumsing-sync' || !Array.isArray(sy.beats)) { alert(js.name + " isn't a sync file from strum-prep."); return; }
    const audio = files.filter(f => f !== js);
    const pick = (want, word) => audio.find(f => f.name === want) || audio.find(f => new RegExp(word, 'i').test(f.name));
    const band = pick(sy.band, 'band'), vocal = pick(sy.vocal, 'vocal');
    if (!band) { alert(`Pick the band file too ("${sy.band || '… - band.m4a'}"), together with the sync file.`); return; }
    if (sy.song && sy.song.title && song.title && sy.song.title.trim().toLowerCase() !== song.title.trim().toLowerCase()
        && !confirm(`These files were made for "${sy.song.title}", but this song is "${song.title}". Use them anyway?`)) return;
    stop();
    const key = song.track && song.track.name === band.name ? song.track.key : uid();
    try {
      renderTrack('Saving the practice track in this browser…');
      await IDB.put(key, { blob: band, name: band.name });
      if (vocal) await IDB.put(key + ':vocal', { blob: vocal, name: vocal.name }); else IDB.del(key + ':vocal').catch(() => {});
      await IDB.put(key + ':sync', sy);
      const B = sy.beats, bpm = 60 * (B.length - 1) / (B[B.length - 1] - B[0]);
      snap();
      song.track = { key, name: band.name, start: Math.round(B[0] * 100) / 100, bpm: Math.round(bpm * 100) / 100, synced: true, vocal: !!vocal };
      save(); await loadTrack();
    } catch (err) { renderTrack(); alert("Couldn't use those files: " + (err && err.message || err)); }
  }
  $('trkBody').addEventListener('change', e => {
    const m = song.track; if (!m) return;
    const v = parseFloat(e.target.value); if (!isFinite(v)) { renderTrack(); return; }
    snap();
    if (e.target.id === 'trkStart') m.start = Math.max(0, Math.round(v * 100) / 100);
    if (e.target.id === 'trkBpm') m.bpm = clamp(Math.round(v * 100) / 100, 30, 250);
    save(); renderTrack(); if (playing) { stop(); togglePlay(); }
  });
  $('trkBody').addEventListener('click', async e => {
    const b = e.target.closest('button[data-t]'), m = song.track; if (!b || !m) return;
    b.blur();
    const t = b.dataset.t;
    if (t === 'early' || t === 'late') { snap(); m.start = Math.max(0, Math.round((m.start + (t === 'late' ? 1 : -1) * 60 / m.bpm) * 100) / 100); save(); renderTrack(); return; }
    if (t === 'find') {
      stop(); renderTrack('Listening for the beat… (a few seconds)');
      await new Promise(r => setTimeout(r, 30));          // let the message show first
      try { const res = findBeat(trkBuf, m.bpm); snap(); Object.assign(m, res); save(); }
      catch (err) { alert("Couldn't read the track: " + (err && err.message || err)); }
      renderTrack(); return;
    }
    if (t === 'del') {
      if (!confirm(`Remove the backing track "${m.name}" from this song?`)) return;
      stop(); snap(); delete song.track; save();
      if (!Object.values(store.songs).some(x => x.track && x.track.key === m.key))
        [m.key, m.key + ':vocal', m.key + ':sync'].forEach(k => IDB.del(k).catch(() => {}));
      loadTrack();
    }
  });

  /* ---------- playing ---------- */
  let playing = false, timer = 0, raf = 0, tap = null, P0 = null, playId = 0;
  function playRange() {
    const T = timeline();
    if (ui.from === 'all') return [0, T.total];
    const i = +ui.from; return [T.off[i], T.off[i] + song.sections[i].nbars];
  }
  function setNow(g) {
    nowEls.forEach(e => e.classList.remove('now'));
    nowEls = nowMap[g - g % GR] || [];
    nowEls.forEach(e => e.classList.add('now'));
    const el = nowEls[0];
    if (el && ui.view !== 'roll') {
      const r = el.getBoundingClientRect(), m = document.querySelector('main').getBoundingClientRect();
      const top = m.top + $('transport').offsetHeight;
      if (r.top < top + 20 || r.bottom > m.bottom - 40) {
        const line = el.closest('.line');
        document.querySelector('main').scrollBy({ top: line.getBoundingClientRect().top - top - 60, behavior: 'smooth' });
      }
    }
  }
  function stop() {
    clearInterval(timer); cancelAnimationFrame(raf);
    const wasTap = !!tap;
    playing = false; tap = null; playId++;
    if (trkSrc) { try { trkSrc.stop(); } catch (e) {} trkSrc = null; }
    if (vocSrc) { try { vocSrc.stop(); } catch (e) {} vocSrc = null; }
    Guitar.damp(Guitar.now());
    $('play').textContent = '▶ Play'; $('play').classList.remove('on'); $('tap').classList.remove('on'); $('tapInfo').textContent = '';
    nowEls.forEach(e => e.classList.remove('now')); nowEls = [];
    rollNow.forEach(e => e.classList.remove('now')); rollNow = []; rollLastG = -1;
    if (wasTap) renderPaper();
  }
  function play(startBar, endBar, loop) { playSlots(startBar * SPB(), (endBar - startBar) * SPB(), loop); }
  function playSlots(from, len, loop) {
    stop();
    const from0 = from, len0 = len;
    const A = Guitar.audio(), T = timeline(), spb = SPB();
    const seq = [];                                        // the slots that sound, in order (a short bar's dead beats are skipped)
    for (let g = from; g < from + len; g++) if (!T.dead[g]) seq.push(g);
    len = seq.length;
    if (len <= 0) return;
    const trk = trackReady();                              // with a backing track, Play follows the track's tempo and position
    const sx = trk ? 60 / (trk.meta.bpm * ui.speed) / 4 : 60 / song.tempo / 4;
    const again = trk && loop;                             // a track can't loop seamlessly: it starts again (one bar early) each time
    if (trk) loop = false;
    // tk(k) = when the k-th slot sounds; elOf(t) = how many slots in we are at time t. A steady tempo by default;
    // a practice track passes the band's own beat instead
    function run(t0, tk = k => t0 + k * sx, elOf = t => (t - t0) / sx) {
      let k = 0;
      P0 = { t0, sx, from, len, seq, el: elOf };
      function sched() {
        while (tk(k) < A.currentTime + 0.12) {
          if (!loop && k >= len) {
            clearInterval(timer);
            const my = playId;
            setTimeout(() => { if (playing && my === playId) { if (again) playSlots(from0, len0, true); else stop(); } },
              Math.max(0, (tk(k) - A.currentTime) * 1000) + (again ? 0 : 500));
            return;
          }
          const g = seq[k % len], t = tk(k), x = g % spb, c = T.strumAt[g], s16 = tk(k + 1) - t;   // this 16th's length, right here
          if (ui.met && x % 4 === 0) Guitar.click(t, x === 0);
          if (ui.sound && c !== '-') Guitar.strum(t, T.chordAt[g], c, shift(), T.accAt[g] ? 1.7 : x === 0, T.stcAt[g] ? s16 : 0);
          if (ui.melody && T.melAt[g]) Guitar.sing(t, T.melAt[g].map(n => ({ at: n.off * s16, m: n.m + shift(), d: n.dur * s16 })));
          k++;
        }
      }
      timer = setInterval(sched, 25); sched();
      let lastG = -1;
      (function frame() {
        if (!playing) return;
        let el = elOf(A.currentTime);
        if (el >= 0) {
          if (loop) el %= len;
          const g = seq[Math.min(Math.floor(el), len - 1)];
          if (g !== lastG) { lastG = g; setNow(g); }
        }
        if (ui.view === 'roll') rollAt(T.li[from] + Math.min(el, len));   // smooth, and slides in during the count-in
        raf = requestAnimationFrame(frame);
      })();
    }
    playing = true;
    $('play').textContent = '■ Stop'; $('play').classList.add('on');
    if (!trk) {
      const t0 = A.currentTime + 0.2 + (ui.countIn ? spb * sx : 0);
      if (ui.countIn) for (let k = 0; k < song.beats; k++) Guitar.click(t0 - spb * sx + k * 4 * sx, k === 0);
      run(t0); return;
    }
    // the track starts one bar before the first slot (at bar 1 that is its own count-in), on the same clock as the strums
    const li0 = T.li[seq[0]], syn = trk.sync, fsx = 60 / trk.meta.bpm / 4;
    const m0 = syn ? recAt(li0) : trk.meta.start + li0 * fsx;                 // recording seconds of the first slot
    const mStart = Math.max(0, syn ? recAt(li0 - spb) : m0 - spb * fsx), my = playId, sp = ui.speed;
    const go = () => {
      if (!playing || my !== playId) return;
      const at = A.currentTime + 0.12;
      const startPart = (buf, gain) => { const s = A.createBufferSource(); s.buffer = buf; s.connect(gain); s.start(at, mStart / sp); return s; };
      trkSrc = startPart(slowBuf(sp), trkGain);
      if (vocBuf) vocSrc = startPart(slowBuf(sp, 'vocal'), vocGain);
      $('play').textContent = '■ Stop';
      if (!syn) { run(at + (m0 - mStart) / sp); return; }
      // the band's own beat: each slot at its moment in the recording (slowed by sp), and back again for the roll
      run(at + (m0 - mStart) / sp, k => at + (recAt(li0 + k) - mStart) / sp, t => placeAt(mStart + (t - at) * sp) - li0);
    };
    if (!slowReady(sp)) { $('play').textContent = '… slowing the track'; setTimeout(go, 30); }
    else go();
  }
  function togglePlay() {
    if (playing) { stop(); return; }
    if (ui.mark) {                                     // a beat clicked on the Count row
      const a = ui.mark.a * 4;
      if (ui.mark.b != null) playSlots(a, (ui.mark.b - ui.mark.a + 1) * 4, true);   // ⇧-click stretch: always loops
      else playSlots(a, timeline().total * SPB() - a, ui.loop);                     // play from here to the end
      return;
    }
    const [a, b] = playRange(); play(a, b, ui.loop);
  }

  /* ---------- start point / loop stretch (Count row) ---------- */
  function beatName(gb) {                              // global beat → "Verse 2 · bar 3 beat 2"
    const T = timeline(), spb = SPB(), slot = gb * 4;
    let s = T.off.findIndex((o, i) => slot >= o * spb && slot < (o + song.sections[i].nbars) * spb); if (s < 0) s = 0;
    const inSec = slot - T.off[s] * spb;
    return `${song.sections[s].name} · bar ${Math.floor(inSec / spb) + 1} beat ${Math.floor((inSec % spb) / 4) + 1}`;
  }
  function markPaint() {
    $('paper').querySelectorAll('.lsel, .lstart').forEach(e => e.classList.remove('lsel', 'lstart'));
    const m = ui.mark, info = $('markInfo');
    if (!m) { info.innerHTML = ''; return; }
    const end = m.b != null ? m.b : m.a;
    if (m.b != null) for (let g = m.a * 4; g < end * 4 + 4; g++) (nowMap[g] || []).forEach(e => e.classList.add('lsel'));
    (nowMap[m.a * 4] || []).forEach(e => e.classList.add('lstart'));
    const n = m.b != null ? m.b - m.a + 1 : 0;
    apFill();
    let cp = '';                                       // copy / paste strums: the marked stretch is copied; a start beat or a stretch is where it goes
    if (n) cp += ` <button data-cp="copy" title="Copy the strums of these ${n} beats, with their accents and staccatos (⌘C)">Copy strums</button>`;
    if (clip) {
      const reps = n ? n / clip.beats : 1, x = reps === 1 ? '' : ` ${Math.round(reps * 10) / 10}×`;
      const to = n ? `into these ${n} beats` : `from here (${clip.beats} beats)`;
      cp += ` <span class="hint">copied ${clip.beats} beat${clip.beats > 1 ? 's' : ''}:</span>` +
        ` <button data-cp="paste" title="Paste the copied strums ${to}, with their accents and staccatos (⌘V)">Paste${x}</button>` +
        ` <button data-cp="marks" title="Keep the strums that are here; paste only the copied accents and staccatos ${to}">Paste accents &amp; staccatos only${x}</button>`;
    }
    info.innerHTML = (m.b != null
      ? `Loop <b>${n} beat${n > 1 ? 's' : ''}</b>: ${esc(beatName(m.a))} → ${esc(beatName(m.b).replace(/^.* · bar/, 'bar'))}`
      : `Start: <b>${esc(beatName(m.a))}</b>`) + cp + ` <button id="markX" title="Clear (Esc)">✕</button>`;
  }
  /* ---------- copy / paste strums (strums only: never chords, words or dots) ---------- */
  let clip = null;                                     // { beats, st: [{ c, a, s }] } = the copied played slots, in order
  function secAt(T, g) {                               // song slot → section, bar, 16th (with this timeline)
    const spb = SPB(); let s = 0;
    while (s + 1 < T.off.length && T.off[s + 1] * spb <= g) s++;
    const r = g - T.off[s] * spb; return { s, b: Math.floor(r / spb), x: r % spb };
  }
  function copyStrums() {
    const m = ui.mark; if (!m || m.b == null) return;
    const T = timeline(), st = [];
    for (let g = m.a * 4; g < (m.b + 1) * 4 && g < T.dead.length; g++) if (!T.dead[g]) st.push({ c: T.strumAt[g], a: T.accAt[g], s: T.stcAt[g] });
    if (!st.length) return;
    clip = { beats: m.b - m.a + 1, st };
    markPaint();
  }
  function pasteStrums(onlyMarks) {
    const m = ui.mark; if (!clip || !m) return;
    const T = timeline(), a = m.a * 4, end = m.b != null ? (m.b + 1) * 4 : T.dead.length, gs = [];
    for (let g = a; g < end && g < T.dead.length; g++) {
      if (T.dead[g]) continue;
      if (m.b == null && gs.length >= clip.st.length) break;   // a start beat: paste it once
      gs.push(g);
    }
    if (!gs.length) return;
    snap();
    gs.forEach((g, i) => {
      const src = clip.st[i % clip.st.length], p = secAt(T, g), sec = song.sections[p.s], bit = 1 << p.x;
      sec.acc = sec.acc || []; sec.stc = sec.stc || [];
      let c = sec.bars[p.b][p.x];
      if (!onlyMarks) { c = src.c; sec.bars[p.b] = sec.bars[p.b].slice(0, p.x) + c + sec.bars[p.b].slice(p.x + 1); }
      const ac = src.a && c !== '-', sc = src.s && c !== '-' && c !== 'X';
      sec.acc[p.b] = ac ? (sec.acc[p.b] | 0) | bit : (sec.acc[p.b] | 0) & ~bit;
      sec.stc[p.b] = sc ? (sec.stc[p.b] | 0) | bit : (sec.stc[p.b] | 0) & ~bit;
    });
    save(); renderPaper();
  }
  /* ---------- accents: copy one bar's accents through ---------- */
  function accPaint() {
    const f = ui.accFrom, info = $('accInfo');
    if (!f || !song.sections[f.s]) { info.innerHTML = ''; return; }
    const sec = song.sections[f.s], n = [...Array(SPB()).keys()].filter(x => isAcc(sec, f.b, x)).length;
    info.innerHTML = `Accents of <b>${esc(sec.name)} bar ${f.b + 1}</b> (${n}): copy to ` +
      `<button data-acc="sec">all of ${esc(sec.name)}</button> <button data-acc="song">whole song</button> <button data-acc="x" title="Close">✕</button>`;
  }
  $('accInfo').addEventListener('click', e => {
    const a = e.target.dataset && e.target.dataset.acc; if (!a) return;
    const f = ui.accFrom;
    if (a !== 'x' && f) {
      const src = song.sections[f.s], mask = (src.acc && src.acc[f.b]) | 0;
      snap();
      (a === 'sec' ? [src] : song.sections).forEach(sec => { sec.acc = Array.from({ length: sec.nbars }, () => mask); });
      save(); renderPaper();
    }
    ui.accFrom = null; accPaint();
  });
  function setMark(m) { ui.mark = m; markPaint(); if (playing && !tap) { stop(); togglePlay(); } }
  // Count row: click = play from here · press and drag (or ⇧-click) = loop that stretch
  let ctDrag = null;
  const ctBeat = el => Math.floor(+el.dataset.g / 4);
  $('paper').addEventListener('mousedown', e => {
    const ct = e.target.closest('.r-ct'); if (!ct || e.button !== 0) return;
    e.preventDefault();                                 // no browser text selection while marking
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();   // so Space plays, not types
    const beat = ctBeat(ct);
    if (e.shiftKey && ui.mark) { setMark({ a: Math.min(ui.mark.anchor, beat), b: Math.max(ui.mark.anchor, beat), anchor: ui.mark.anchor }); return; }
    ctDrag = { anchor: beat, moved: false };
    setMark({ a: beat, b: null, anchor: beat });
  });
  document.addEventListener('mousemove', e => {
    if (!ctDrag) return;
    const el = document.elementFromPoint(e.clientX, e.clientY), ct = el && el.closest('.r-ct'); if (!ct) return;
    const beat = ctBeat(ct), A = ctDrag.anchor;
    if (beat === A && !ctDrag.moved) return;
    ctDrag.moved = true;
    const a = Math.min(A, beat), b = Math.max(A, beat);
    if (!ui.mark || ui.mark.a !== a || ui.mark.b !== b) { ui.mark = { a, b, anchor: A }; markPaint(); }
  });
  document.addEventListener('mouseup', () => {
    if (!ctDrag) return;
    const moved = ctDrag.moved; ctDrag = null;
    if (moved) setMark(ui.mark);                        // restarts playback on the new loop if it was playing
  });
  $('markInfo').addEventListener('click', e => {
    if (e.target.id === 'markX') { setMark(null); return; }
    const a = e.target.dataset && e.target.dataset.cp; if (!a) return;
    e.target.blur();
    if (a === 'copy') copyStrums(); else pasteStrums(a === 'marks');
  });

  $('play').addEventListener('click', e => { e.currentTarget.blur(); togglePlay(); });
  $('from').addEventListener('change', e => { ui.from = e.target.value; ui.mark = null; markPaint(); e.target.blur(); if (playing) togglePlay(); });
  $('bpm').addEventListener('input', e => { $('bpmV').textContent = e.target.value; });
  $('bpm').addEventListener('change', e => { setTempo(+e.target.value); e.target.blur(); if (playing && !tap) { stop(); togglePlay(); } });
  [['oLoop', 'loop'], ['oMet', 'met'], ['oCount', 'countIn'], ['oSound', 'sound'], ['oMel', 'melody'], ['oHold', 'hold']].forEach(([id, k]) => {
    $(id).checked = ui[k];
    $(id).addEventListener('change', e => { ui[k] = e.target.checked; saveUi(); e.target.blur(); if (k === 'hold') document.body.classList.toggle('nohold', !ui.hold); });
  });

  // volume sliders: 100 = normal. Stopped → letting go plays one sample
  // backing track: on/off, volume, speed
  $('oTrack').checked = ui.track;
  $('oTrack').addEventListener('change', e => { ui.track = e.target.checked; saveUi(); e.target.blur(); $('vTrack').disabled = !ui.track; if (playing) { stop(); togglePlay(); } });
  $('vTrack').value = ui.vTrack; $('vTrack').disabled = !ui.track;
  $('vTrack').addEventListener('input', e => { ui.vTrack = +e.target.value; if (trkGain) trkGain.gain.setTargetAtTime(ui.vTrack / 100, Guitar.now(), 0.015); });
  $('vTrack').addEventListener('change', e => { saveUi(); e.target.blur(); });
  // practice track: the singer's own volume (0 = singer off; the band plays on)
  $('vVocal').value = ui.vVocal;
  $('vVocal').addEventListener('input', e => { ui.vVocal = +e.target.value; if (vocGain) vocGain.gain.setTargetAtTime(ui.vVocal / 100, Guitar.now(), 0.015); });
  $('vVocal').addEventListener('change', e => { saveUi(); e.target.blur(); });
  // roll: the singer's real pitch line on/off
  $('oVline').checked = ui.vline;
  $('oVline').addEventListener('change', e => { ui.vline = e.target.checked; saveUi(); e.target.blur(); renderRoll(); });
  $('speed').value = String(ui.speed);
  $('speed').addEventListener('change', e => {
    ui.speed = +e.target.value; saveUi(); e.target.blur();
    if (playing) { stop(); togglePlay(); } else if (trkBuf && ui.speed !== 1) setTimeout(() => prepSlow(ui.speed), 30);   // ready before Play
  });

  const sampleMel = t => {                   // the song's first sung syllable
    const m = Object.values(timeline().melAt)[0], s16 = 15 / song.tempo;
    if (m) Guitar.sing(t, m.map(n => ({ at: n.off * s16, m: n.m + shift(), d: n.dur * s16 })));
  };
  [['vStrum', 'strum', 'oSound'], ['vMel', 'voice', 'oMel']].forEach(([id, bus, box]) => {
    const r = $(id), lock = () => { r.disabled = !$(box).checked; };
    r.value = ui[id]; Guitar.vol(bus, ui[id] / 100); lock();
    $(box).addEventListener('change', lock);
    r.addEventListener('input', () => { ui[id] = +r.value; Guitar.vol(bus, ui[id] / 100); });
    r.addEventListener('change', () => {
      saveUi(); r.blur(); if (playing) return;
      const t = Guitar.audio().currentTime + 0.05;
      if (bus === 'strum') Guitar.strum(t, firstChord(), 'D', shift()); else sampleMel(t);
    });
  });
  // reverb on the strums and the melody: 0 = dry
  $('vRev').value = ui.vRev; Guitar.reverb(ui.vRev / 100);
  $('vRev').addEventListener('input', e => { ui.vRev = +e.target.value; Guitar.reverb(ui.vRev / 100); });
  $('vRev').addEventListener('change', e => {
    saveUi(); e.target.blur(); if (playing) return;
    const t = Guitar.audio().currentTime + 0.05;
    if (ui.sound || !ui.melody || !hasMel()) Guitar.strum(t, firstChord(), 'D', shift());
    if (ui.melody) sampleMel(t);
  });

  $('oSix').addEventListener('change', e => { snap(); song.six = e.target.checked; e.target.blur(); save(); renderPattern(); renderPaper(); });

  /* ---------- tap the words in ---------- */
  function startTap() {
    if (tap) { stop(); return; }
    const T = timeline(), spb = SPB(), [a, b] = playRange(), list = [];
    deriveLyrics();
    lyrK.forEach((m, k) => {                 // the song's syllables in this part, in order
      const sec = m && song.sections[m.s]; if (!sec || T.off[m.s] + sec.nbars <= a || T.off[m.s] >= b) return;
      list.push({ s: m.s, i: m.i, j: m.j, k, pos: song.lyr.at[k] - T.off[m.s] * spb });
    });
    if (!list.length) { alert('No lyrics in this part yet — paste them on the left first.'); return; }
    let k0 = 0, start = a;
    if (ui.sel) {
      const f = list.findIndex(x => x.s === ui.sel.s && x.i === ui.sel.i && x.j === ui.sel.j);
      if (f >= 0) { k0 = f; start = Math.max(T.off[list[f].s], T.off[list[f].s] + Math.floor(list[f].pos / spb) - 1); }
    }
    snap();
    play(start, b, false);
    tap = { list, k: k0, T, spb };
    $('tap').classList.add('on');
    renderPaper(); tapInfo();
  }
  function tapInfo() {
    const it = tap && tap.list[tap.k];
    if (!it) { $('tapInfo').textContent = tap ? 'Done ✓' : ''; return; }
    const sec = song.sections[it.s], ln = placeSec(sec).byLine[it.i];
    $('tapInfo').textContent = 'Space on: ' + ln.sy.slice(it.j, it.j + 4).map(s => s.t).join(' ').replace(/- /g, '');
  }
  function onTap() {
    const it0 = tap.list[tap.k]; if (!it0 || !P0) return;
    const el = P0.el(Guitar.now());
    if (el < -2) return;                                 // still counting in
    const g = P0.seq[Math.min(P0.len - 1, Math.max(0, Math.round(el / GR) * GR))], { T, spb } = tap;
    let s = T.off.findIndex((o, x) => g >= o * spb && g < (o + song.sections[x].nbars) * spb);
    if (s < 0) s = song.sections.length - 1;
    const k = it0.k, L = song.lyr;           // the tapped syllable goes where you tapped; later ones make room
    L.at[k] = Math.max(g, k ? L.at[k - 1] + 1 : 0); L.len[k] = null;
    for (let q = k + 1; q < L.at.length; q++) if (L.at[q] <= L.at[q - 1]) L.at[q] = L.at[q - 1] + GR;
    tap.k++;
    save(); renderPaper(); tapInfo();
    if (P0) { const cur = Math.floor(P0.el(Guitar.now())); if (cur >= 0) setNow(P0.seq[Math.min(cur, P0.len - 1)]); }
  }
  $('tap').addEventListener('click', e => { e.currentTarget.blur(); if (ui.view === 'roll') setView('sheet'); startTap(); });   // tapping places words on the sheet

  /* ---------- keys ---------- */
  document.addEventListener('keydown', e => {
    const t = e.target, typing = /INPUT|TEXTAREA|SELECT/.test(t.tagName) && t.type !== 'checkbox' && t.type !== 'range';
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    // Space plays/stops from anywhere except a box you type words in (lyrics, title, artist)
    const words = t.tagName === 'TEXTAREA' || t.isContentEditable || (t.tagName === 'INPUT' && /^(text|search|)$/.test(t.type));
    if (e.code === 'Space' && !tap && typing && !words) { e.preventDefault(); t.blur(); togglePlay(); return; }
    if (typing) return;
    if ((e.metaKey || e.ctrlKey) && ui.mark && !tap && (e.code === 'KeyC' || e.code === 'KeyV')) {   // copy / paste the marked stretch's strums (⌥⌘V = accents & staccatos only)
      e.preventDefault(); if (e.code === 'KeyC') copyStrums(); else pasteStrums(e.altKey); return;
    }
    if (tap &&(e.code === 'Space' || e.key === 'j' || e.key === 'f')) { e.preventDefault(); if (!e.repeat) onTap(); return; }
    if (e.code === 'Space') { e.preventDefault(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); togglePlay(); return; }
    if (ui.chSel && !playing) {               // a chord is selected
      const cell = $('paper').querySelector(`.r-ch[data-cg="${ui.chSel.g}"]`);
      if (!cell || !cell.querySelector('span')) ui.chSel = null;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); chordMove(e.key === 'ArrowLeft' ? -1 : 1); return; }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); snap(); chordPut(ui.chSel.g, null); chordsDone(null); return; }
      else if (e.key === 'Enter') { e.preventDefault(); chordEdit(cell, ui.chSel.g, null); return; }
      else if (e.key === 'Escape') { ui.chSel = null; renderPaper(); return; }
      else if (e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); chordEdit(cell, ui.chSel.g, e.key); return; }
    }
    if (e.key === 'Escape') { if (playing) stop(); else if (ui.sel) { ui.sel = null; renderPaper(); } else if (ui.mark) setMark(null); return; }
    if (e.key === 'Tab' && ui.sel) { e.preventDefault(); selStep(e.shiftKey ? -1 : 1); return; }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && ui.sel) {
      e.preventDefault();
      const d = e.key === 'ArrowLeft' ? -1 : 1, k = selK(); if (k < 0) return;
      if (e.shiftKey) lyrHold(k, d); else if (e.altKey) lyrOne(k, d); else if (d > 0) lyrPush(k); else lyrPull(k);
      return;
    }
    // a letter typed while a syllable is selected: type over it, Enter puts it in
    if (ui.sel && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const sy = $('paper').querySelector('.sy.sel'), cell = sy && sy.closest('.r-w');
      if (sy && cell) { e.preventDefault(); openSylEdit(sy, cell, e.key); }
    }
  });
  $('undo').addEventListener('click', undo); $('redo').addEventListener('click', redo);
  // Print with 4 bars a line; beforeprint/afterprint also catch ⌘P and the browser's own Print menu.
  let selBeforePrint = null;
  function enterPrint() { if (printing) return; printing = true; selBeforePrint = ui.sel; ui.sel = null; renderPaper(); }
  function leavePrint() { if (!printing) return; printing = false; ui.sel = selBeforePrint; renderPaper(); }
  window.addEventListener('beforeprint', enterPrint);
  window.addEventListener('afterprint', leavePrint);
  $('print').addEventListener('click', () => { stop(); enterPrint(); window.print(); leavePrint(); });

  renderAll();
  setView(ui.view === 'roll' ? 'roll' : 'sheet');
  window.StrumSing = { get song() { return song; }, placeSec, timeline, store };   // for checking in the console
})();
