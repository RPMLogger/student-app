/* Strum & Sing — rough English sung-syllable splitter.
   Syl.split(word)      → ['si','lent']
   Syl.hyphenate(text)  → same text with hyphens between syllables; words that already have a hyphen are left alone. */
window.Syl = (() => {
  const DIGRAPH = ['th', 'ch', 'sh', 'ph', 'wh', 'ck', 'ng', 'gh'];
  // common words the rules get wrong (compounds, silent e inside)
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
    radio:'ra-di-o', quiet:'qui-et', different:'dif-fer-ent', favorite:'fav-orite', favourite:'fav-ourite',
    dj:'d-j', somebody:'some-bod-y', anybody:'an-y-bod-y', everybody:'ev-ery-bod-y', nobody:'no-bod-y',
    lover:'lov-er', given:'giv-en',
    living:'liv-ing', city:'cit-y', pretty:'pret-ty', sorry:'sor-ry', money:'mon-ey', honey:'hon-ey',
    morning:'morn-ing', evening:'eve-ning', yesterday:'yes-ter-day', another:'an-oth-er', together:'to-geth-er',
    whiskey:'whis-key', everyday:'ev-ery-day', someday:'some-day', heartbreak:'heart-break', sunshine:'sun-shine' };

  function split(word) {
    const m = word.match(/^([^A-Za-z']*)([A-Za-z']+)([^A-Za-z']*)$/);
    if (!m) return [word];
    const [, pre, core, post] = m;
    const lw = core.toLowerCase();
    if (DICT[lw]) {
      const lens = DICT[lw].split('-').map(p => p.length);
      let at = 0;
      const parts = lens.map(n => { const p = core.slice(at, at + n); at += n; return p; });
      parts[0] = pre + parts[0]; parts[parts.length - 1] += post;
      return parts;
    }
    // suffixes split off first: silent-ly, hope-less, kind-ness
    const suf = lw.match(/(ly|less|ness|ful|ment)$/);
    if (suf && lw.length - suf[1].length >= 3) {
      const stem = core.slice(0, core.length - suf[1].length);
      if (/[aeiouy]/i.test(stem)) return [...split(pre + stem), core.slice(stem.length) + post];
    }
    // -ing splits off: walk-ing, car-ry-ing, run-ning (double consonant goes to the second part)
    if (lw.endsWith('ing') && lw.length > 4) {
      const stem = core.slice(0, -3), ls = stem.toLowerCase();
      if (/[aeiouy]/.test(ls)) {
        const dbl = ls.length > 2 && ls[ls.length - 1] === ls[ls.length - 2] && !'aeioulsfz'.includes(ls[ls.length - 1]);
        const head = dbl ? stem.slice(0, -1) : stem, tail = (dbl ? stem.slice(-1) : '') + core.slice(-3);
        return [...split(pre + head), tail + post];
      }
    }
    const isV = i => {
      const c = lw[i];
      if ('aeiou'.includes(c)) return !(c === 'u' && lw[i - 1] === 'q');
      if (c === 'y') return i > 0 && !'aeiou'.includes(lw[i - 1] || '');
      return false;
    };
    // vowel groups = syllable nuclei
    let nuc = [];
    for (let i = 0; i < lw.length; i++) {
      if (isV(i)) { if (nuc.length && nuc[nuc.length - 1][1] === i - 1) nuc[nuc.length - 1][1] = i; else nuc.push([i, i]); }
    }
    // vowel pairs that are two syllables (ra-di-o, vi-o-lin, ge-o-graphy)
    nuc = nuc.flatMap(([s, e]) => {
      for (let i = s; i < e; i++) if (['io', 'ia', 'eo', 'uo', 'iu'].includes(lw.slice(i, i + 2))) return [[s, i], [i + 1, e]];
      return [[s, e]];
    });
    const last = nuc[nuc.length - 1];
    // silent final e (make, love) — but keep "-le" (lit-tle) and short words (the, be)
    if (nuc.length > 1 && last[0] === last[1] && lw[last[0]] === 'e' && last[0] === lw.length - 1 &&
        !(lw[last[0] - 1] === 'l' && !isV(last[0] - 2))) nuc.pop();
    // silent "-es" / "-ed" (comes, loved) unless after t/d or s/z sounds
    else if (nuc.length > 1 && last[0] === last[1] && lw[last[0]] === 'e' && last[0] === lw.length - 2) {
      const end = lw[lw.length - 1], before = lw[last[0] - 1];
      if ((end === 'd' && !'td'.includes(before)) || (end === 's' && !'scxz'.includes(before) && !lw.endsWith('ges'))) nuc.pop();
    }
    if (nuc.length < 2) return [pre + core + post];
    const cuts = [];
    for (let k = 0; k < nuc.length - 1; k++) {
      const a = nuc[k][1] + 1, b = nuc[k + 1][0];
      const cl = lw.slice(a, b);
      let cut;
      if (cl.length === 0) cut = a;
      else if (cl.length === 1) cut = cl === 'x' ? b : a;          // V-CV  (si-lent)
      else if (DIGRAPH.includes(cl.slice(0, 2))) cut = a + 2;       // geth-er, sing-ing
      else cut = a + 1;                                             // VC-CV (lit-tle)
      cuts.push(cut);
    }
    const parts = [];
    let from = 0;
    cuts.forEach(c => { parts.push(core.slice(from, c)); from = c; });
    parts.push(core.slice(from));
    parts[0] = pre + parts[0];
    parts[parts.length - 1] += post;
    return parts.filter(p => p !== '');
  }

  function hyphenate(text) {
    return text.split('\n').map(line => line.split(/(\s+)/).map(tok =>
      tok === '' || /^\s+$/.test(tok) || tok.includes('-') ? tok : split(tok).join('-')).join('')).join('\n');
  }

  return { split, hyphenate };
})();
