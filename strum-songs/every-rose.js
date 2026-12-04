// Rhythm only — no lyrics stored here. Lyrics are pasted in the page and kept in the browser.
// Each bar: 16 slots (16th notes).
//   s = strum:  D down · U up · B bass/low strings · ~ tied (not struck) · - nothing
//   w = words:  o syllable starts · = syllable still held · . no singing
//   ch = chord name at a slot · sec = section label (starts a new line)
//   bor = first slot whose strum is BORROWED (guitar plays lead there; pattern taken from the same chords elsewhere)
//   lead = guitar plays lead only, no strum shown
// Source: sheet pages 1–4 and 6–9, transcribed by eye — check. Chorus 2 from page 5.
(() => {
  const G   = 'B---D--U~UB-DUDU';   // verse/chorus G bar
  const C9  = 'B-B-D--U~UB-DU-U';   // verse/chorus Cadd9 bar
  const GC  = 'B---D-DUB-B-DU-U';   // G → Cadd9 in one bar
  const DD  = 'D---DU-U~UD-DU-U';   // D / Dsus4 bar
  const CC  = 'D-D-DU-U~U-U~U--';   // C bar (pre-chorus end)
  const SUS = 'D-----------DUDU';   // G / Csus2 ring, then 16ths
  const DCH = { 0: 'D', 4: 'Dsus4', 5: 'D', 12: 'Dsus4' };

  const chorus1 = [
    { sec: 'Chorus', ch: { 0: 'G' },     s: G,  w: 'o=====oo====oo=o' },
    { ch: { 0: 'Cadd9' },                s: C9, w: '====........oo=o' },
    { ch: { 0: 'G' },                    s: G,  w: '======oo==..oo=o' },
    { ch: { 0: 'Cadd9' },                s: C9, w: '==========..oo=o' },
    { ch: { 0: 'G', 8: 'D', 12: 'Dsus4' }, s: 'B-B-D-DUD-D-DU-U', w: '======oo=o==.ooo' },
    { ch: { 0: 'Cadd9', 8: 'G' },        s: 'D-D-DU-UB-B-DUDU', w: '==..o==o====....' },
    { ch: {},                            s: 'D-B-DU-UB-B-D-DU', w: 'o===o==o====oo=o' },
    { ch: { 0: 'Cadd9' },                s: 'D---------------', w: '========.ooo====' },
  ];
  // Chorus 2 (page 5): guitar fingerpicks 16ths → strums borrowed from chorus 1; last bar is strummed
  const chorus2 = [
    { sec: 'Chorus 2 (guitar fingerpicks — strums borrowed)', ch: { 0: 'G' }, s: G, w: 'o=====oo====oo=o', bor: 0 },
    { ch: { 0: 'Cadd9' },                s: C9, w: '==..........oo=o', bor: 0 },
    { ch: { 0: 'G' },                    s: G,  w: '======oo==..oo=o', bor: 0 },
    { ch: { 0: 'Cadd9' },                s: C9, w: '==========..oo=o', bor: 0 },
    { ch: { 0: 'G', 8: 'D', 12: 'Dsus4' }, s: 'B-B-D-DUD-D-DU-U', w: '======oo=o==.ooo', bor: 0 },
    { ch: { 0: 'Cadd9', 8: 'G' },    s: 'D-D-DU-UB-B-DUDU', w: '==..o==o==......', bor: 0 },
    { ch: { 0: 'G' },                    s: 'D-B-DU-UB-B-D-DU', w: 'o===o==o====oo=o', bor: 0 },
    { ch: { 0: 'Cadd9' },                s: 'D---D--U~UD-~U-U', w: '================' },
  ];

  (window.STRUM_SONGS = window.STRUM_SONGS || []).push({
    id: 'every-rose',
    title: 'Every Rose Has Its Thorn',
    tempo: 70,
    note: 'Tune down ½ step. Intro, interludes and solo left out. Grey strums = borrowed (guitar plays lead there).',
    bars: [
      // ── Verse 1 (page 1–2)
      { sec: 'Verse', ch: { 0: 'G' },    s: G,  w: '..o=o=o=oooo=o=o' },
      { ch: { 0: 'Cadd9' },              s: C9, w: 'oooo==.......ooo' },
      { ch: { 0: 'G' },                  s: G,  w: 'o=o=o=oo=o==.oo=' },
      { ch: { 0: 'Cadd9' },              s: C9, w: 'o=oo=oo=====.ooo' },
      { ch: { 0: 'G', 8: 'Cadd9' },      s: GC, w: '=oo=o=oo=ooo.ooo' },
      { ch: { 0: 'G', 8: 'Cadd9' },      s: GC, w: '==o=oo=o==...ooo' },
      { ch: DCH,                         s: DD, w: '====o=oo=o==.ooo' },
      { ch: { 0: 'C' },                  s: CC, w: '==...ooo=o=o=oo=' },
      ...chorus1,
      // ── Interlude: only its last bar (pickup into verse 2)
      { sec: 'Interlude (last bar)', ch: { 0: 'Cadd9' }, s: '----------------', w: '...............o', lead: true },
      // ── Verse 2 (page 4)
      { sec: 'Verse 2', ch: { 0: 'G' },  s: G,  w: 'ooooo=oo==..oooo', bor: 0 },
      { ch: { 0: 'Cadd9' },              s: C9, w: 'ooo=.........ooo' },
      { ch: { 0: 'G' },                  s: G,  w: '=o=o=ooo=oooo=o=' },
      { ch: { 0: 'Cadd9' },              s: C9, w: '....o=oo==...ooo' },
      { ch: { 0: 'G', 8: 'Cadd9' },      s: GC, w: '=o==.o=o=o==.ooo' },
      { ch: { 0: 'G', 8: 'Cadd9' },      s: GC, w: '==oo=o=o==...ooo' },
      { ch: DCH,                         s: DD, w: '==oo=o=o=o=o=oo=' },
      { ch: { 0: 'C' },                  s: CC, w: '..ooo=oo=o=o=oo=' },
      ...chorus2,
      // ── Bridge (page 6)
      { sec: 'Bridge', ch: { 0: 'Em', 8: 'D' }, s: 'D-D-DUDUD-D-DUDU', w: '..ooo=oo=o==.ooo' },
      { ch: { 0: 'Cadd9', 8: 'G', 12: 'G/F♯' }, s: 'D---DUDUD-D-DU-U', w: '=o==oo=o==......' },
      { ch: { 0: 'Em', 8: 'D' },         s: 'D-D-DUDUD-D-DUDU', w: '..ooo=oo=ooo=o==' },
      { ch: { 0: 'C' },                  s: 'D-D-DUDUD-D-DUD-', w: '..ooo===.o=o==oo' },
      // ── Verse 3 (pages 7–8), after the solo and interlude
      { sec: 'Verse 3', ch: { 0: 'G' }, s: SUS, w: '.oooooooo=oo=oo=' },
      { ch: { 0: 'Csus2' },              s: SUS, w: '..o=o=oo==......' },
      { ch: { 0: 'G' },              s: SUS, w: '..ooo=oo==...oo=' },
      { ch: { 0: 'Csus2' },              s: SUS, w: '..ooo=oo==...ooo' },
      { ch: { 0: 'G', 8: 'Cadd9' },      s: GC, w: '..ooo=o=o=oo==.o' },
      { ch: { 0: 'G', 8: 'Cadd9' },      s: GC, w: 'ooooo=o=o=oo==.o', bor: 8 },
      { ch: DCH,                         s: DD, w: 'o=o=o=oo=o=o==oo', bor: 0 },
      { ch: { 0: 'C' },                  s: CC, w: 'o=o=o=o=.ooo=oo=', bor: 0 },
      // ── Last chorus (page 9)
      { sec: 'Chorus 3', ch: { 0: 'G' }, s: G,  w: 'o=====oo====oo=o', bor: 0 },
      { ch: { 0: 'Cadd9' },              s: C9, w: '==..........oo=o', bor: 0 },
      { ch: { 0: 'G' },                  s: G,  w: '======oo==..oo=o', bor: 0 },
      { ch: { 0: 'Cadd9' },              s: C9, w: '==========..oo=o', bor: 0 },
      { ch: { 0: 'G', 8: 'D', 12: 'Dsus4' }, s: 'B-B-D-DUD-D-DU-U', w: '======oo=o==.ooo', bor: 0 },
      { ch: { 0: 'Cadd9', 8: 'G' },      s: 'D-D-DU-UB-B-DUDU', w: '==..o==o==......', bor: 0 },
      { ch: {},                          s: 'D---D---~--U~U-U', w: 'o===o==o====oo=o' },
      { ch: { 0: 'Cadd9' },              s: 'D-------------B-', w: '================' },
      { ch: { 0: 'D/F♯', 8: 'G' },   s: 'B-B-B-B-D-------', w: '................' },
    ],
  });
})();
