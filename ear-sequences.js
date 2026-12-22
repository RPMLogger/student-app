/* Singing sequences · patterns like 1231 walked up and down a scale (the rule from singing-sequences.md).
   The rule:  Up: start on low do; each group starts one step higher, until a group starts on high do.
              Turn: the top note of that last group becomes the new 1.
              Down: the same pattern counted downward from there, each group one step lower,
                    until the group's lowest note is low do.
   A pattern is its digits as steps from the group's 1 (1231 → 0 1 2 0). 32171 dips one step below its 1.
   Minor pentatonic can also go string by string (two notes per string → each group starts 2 notes higher,
   2 octaves, turn at the 6th string), from each string's 1st or 2nd note.
   Chords: the same rule on a chord's own notes, as if the chord were a 3-note scale (1 2 3 = do mi so, 4 = do' an octave up).
   7th and 6th chords = a 4-note scale (1 2 3 4 = do mi so ti, 5 = do').
   Inversions: 1 = the inversion's lowest note (1st inversion 12321 = mi so do' so mi), climbing from there to the same note an octave up.
   Sound: window.RPMPiano (ear-intervals.js). Labels: window.RPMLabels (ear-labels.js). */
(function(){
/* ---------- scales: syllables up (and down where the names change), half steps ---------- */
const SCALES={
  major:   {n:"Major",            up:"do re mi fa so la ti",    st:[0,2,4,5,7,9,11], set:"7"},
  minor:   {n:"Natural minor",    up:"do re me fa so le te",    st:[0,2,3,5,7,8,10], set:"7"},
  harmonic:{n:"Harmonic minor",   up:"do re me fa so le ti",    st:[0,2,3,5,7,8,11], set:"7"},
  melodic: {n:"Melodic minor",    up:"do re me fa so la ti",    st:[0,2,3,5,7,9,11], set:"7"},
  whole:   {n:"Whole tone",       up:"do re mi fi si te", down:"do re mi se le te", st:[0,2,4,6,8,10], set:"wt"},
  minpent: {n:"Minor pentatonic", up:"do me fa so te",          st:[0,3,5,7,10], set:"mp"},
  chrom:   {n:"Chromatic",        up:"do di re ri mi fa fi so si la li ti", down:"do ra re me mi fa se so le la te ti",
            st:[0,1,2,3,4,5,6,7,8,9,10,11], set:"ch"},
  /* chords (kind "chords"): three notes per octave */
  cMaj: {n:"Major",      full:"Major chord",      kind:"chords", up:"do mi so", st:[0,4,7], set:"tr"},
  cMin: {n:"Minor",      full:"Minor chord",      kind:"chords", up:"do me so", st:[0,3,7], set:"tr"},
  cDim: {n:"Diminished", full:"Diminished chord", kind:"chords", up:"do me se", st:[0,3,6], set:"tr"},
  cAug: {n:"Augmented",  full:"Augmented chord",  kind:"chords", up:"do mi si", st:[0,4,8], set:"tr"},
  cSus2:{n:"Sus2",       full:"Sus2 chord",       kind:"chords", up:"do re so", st:[0,2,7], set:"tr"},
  cSus4:{n:"Sus4",       full:"Sus4 chord",       kind:"chords", up:"do fa so", st:[0,5,7], set:"tr"},
  /* 7th and 6th chords: four notes per octave (names as in ear-chords.js) */
  cMaj7:{n:"Maj7", full:"Maj7 chord", kind:"chords", up:"do mi so ti", st:[0,4,7,11], set:"sv"},
  cMin7:{n:"Min7", full:"Min7 chord", kind:"chords", up:"do me so te", st:[0,3,7,10], set:"sv"},
  cDom7:{n:"7", full:"7 chord", kind:"chords", up:"do mi so te", st:[0,4,7,10], set:"sv"},
  cMinMaj7:{n:"MinMaj7", full:"MinMaj7 chord", kind:"chords", up:"do me so ti", st:[0,3,7,11], set:"sv"},
  cM7b5:{n:"Min7♭5", full:"Min7♭5 chord", kind:"chords", up:"do me se te", st:[0,3,6,10], set:"sv"},
  cMin6:{n:"Min6", full:"Min6 chord", kind:"chords", up:"do me so la", st:[0,3,7,9], set:"sv"},
  cSix:{n:"6", full:"6 chord", kind:"chords", up:"do mi so la", st:[0,4,7,9], set:"sv"}
};
for(const k in SCALES){ const s=SCALES[k]; s.up=s.up.split(" "); s.down=s.down?s.down.split(" "):s.up; s.N=s.st.length; }

/* ---------- patterns: name → steps from 1 (digits − 1 unless given) ---------- */
const P=(name,steps)=>({name,steps:steps||[...name].map(d=>+d-1)});
const SETS={
  "7":[P("1231"),P("12321"),P("1321"),P("13"),P("1234531"),P("1354321"),P("13531"),P("13576543"),P("1357531"),
       P("32123"),P("3213"),P("3123"),P("5432135"),P("5312345"),P("53135"),P("75312345"),P("7531357"),P("1358531"),
       P("123"),P("1234321"),P("123454321"),P("12345654321"),P("1234567654321"),P("123456787654321"),
       P("14"),P("15"),P("16"),P("17"),P("18"),P("14741"),P("35853"),P("15951"),P("5 8 10 8 5",[4,7,9,7,4]),
       P("12621"),P("12521"),P("4321234"),P("543212345"),P("65432123456"),P("7654321234567"),
       P("876543212345678",[7,6,5,4,3,2,1,0,1,2,3,4,5,6,7]),P("1235"),P("32171",[2,1,0,-1,0])],
  wt:[P("12321"),P("1231"),P("123"),P("1321"),P("13"),P("135"),P("14")],
  mp:[P("12321"),P("1231"),P("1321"),P("13"),P("1234531"),P("1354321"),P("135321"),P("32123"),P("3213"),P("3123"),
      P("4321234"),P("543212345"),P("5432135"),P("5312345"),P("53135"),P("14"),P("15"),P("31"),P("41"),P("51")],
  ch:[P("The scale",[0])],
  tr:[P("123"),P("1231"),P("12321"),P("1321"),P("13"),P("321"),P("3213"),P("3123"),P("32123"),
      P("1234"),P("1234321"),P("4321234")],
  sv:[P("1234"),P("4321"),P("1234321"),P("4321234"),P("123"),P("1231"),P("12321"),P("1321"),P("13"),P("14"),
      P("12345"),P("123454321")]
};

/* ---------- the rule ----------
   start a (0, or 1 = from 2nd notes), step (1, or 2 = string by string), last start = a + span (N, or 2N).
   Returns groups: [{dir:"up"|"down", notes:[scale index…]}]. */
function build(scaleKey,steps,opt){
  opt=opt||{}; const N=SCALES[scaleKey].N, step=opt.step||1, a=opt.a||0, span=step===2?2*N:N;
  const hi=Math.max(...steps), groups=[];
  for(let s=a;s<=a+span;s+=step) groups.push({dir:"up",notes:steps.map(o=>s+o)});
  const T=a+span+hi;                                            // turn: top of the last group up
  for(let s=T;s>=a+hi;s-=step) groups.push({dir:"down",notes:steps.map(o=>s-o)});
  return groups;
}
/* ---------- guitar positions (Tab view) ----------
   A position = the scale notes under the hand, lowest to highest, as scale indexes (0 = low do) with string + fret.
   The run goes by the position, not do to do: start on its lowest note, turn when a group's top note is its highest. */
const POSITIONS={
  open:{n:"Open position", scale:"major", key:0, base:36,       // C major; scale index 0 = C2, so low E (index 2) = E2
    sf:{2:[6,0],3:[6,1],4:[6,3],5:[5,0],6:[5,2],7:[5,3],8:[4,0],9:[4,2],10:[4,3],11:[3,0],12:[3,2],
        13:[2,0],14:[2,1],15:[2,3],16:[1,0],17:[1,1],18:[1,3]}}
};
for(const k in POSITIONS){ const ix=Object.keys(POSITIONS[k].sf).map(Number); POSITIONS[k].lo=Math.min(...ix); POSITIONS[k].hi=Math.max(...ix); }
/* up: each group one note higher, from the lowest note until a group's top note is the highest.
   turn: that top note becomes the new 1. down: the pattern mirrored, one note lower each time,
   until the group's lowest note is the lowest note of the position. */
function buildPos(posKey,steps){
  const P=POSITIONS[posKey], hi=Math.max(...steps), lo=Math.min(...steps), groups=[];
  let s=P.lo-lo; for(;s+hi<=P.hi;s++) groups.push({dir:"up",notes:steps.map(o=>s+o)});
  for(let t=Math.min(s-1+hi,P.hi+lo);t-hi>=P.lo;t--) groups.push({dir:"down",notes:steps.map(o=>t-o)});
  return groups;
}
/* scale index → syllable with octave marks ('), half steps above low do */
function syl(scaleKey,i,dir){ const S=SCALES[scaleKey], o=Math.floor(i/S.N), r=((i%S.N)+S.N)%S.N;
  return (dir==="down"?S.down:S.up)[r]+(o>0?"'".repeat(o):""); }
function semis(scaleKey,i){ const S=SCALES[scaleKey], o=Math.floor(i/S.N), r=((i%S.N)+S.N)%S.N; return S.st[r]+12*o; }
const text=(k,g)=>g.map(x=>x.notes.map(i=>syl(k,i,x.dir)).join(" ")).join(", ");
window.RPMSeq={SCALES,SETS,POSITIONS,build,buildPos,syl,semis,text};
if(typeof document==="undefined"||!document.getElementById("exSeq")) return;   // generator only (tests)

/* ---------- screen: pickers + the shared flowing line (ear-roll.js) ---------- */
const $=id=>document.getElementById(id), LB=window.RPMLabels;
let scale="major", pat=0, str="off", gap=0, groups=[], rt=null, root=0, fresh=false, lastRoot=-1;
let view="notes", pos="open", keepScale="major";               // Tab view: guitar tab in one position, key fixed by it
const tab=()=>view==="tab";
/* Scales | Chords: each side remembers its own scale/chord, pattern and view */
let kind="scales"; const other={scales:null, chords:{scale:"cMaj",pat:0,view:"notes"}};
const INVS=["Root position","1st inversion","2nd inversion","3rd inversion"]; let inv=0;
const kindOf=k=>SCALES[k].kind||"scales", fullName=()=>SCALES[scale].full||SCALES[scale].n;
/* backing (Major): piano chords made here, one per bar, played on every note of the chosen value (quarter / 8th /
   triplet / 16th), in the exercise's key and tempo, softer than the melody. Degrees are scale indexes (0 = I). */
const PROGS={i45:{n:"I · IV · V · I",d:[0,3,4,0]}, i645:{n:"I · vi · IV · V",d:[0,5,3,4]}};
let bk="off", bkSounds=[];
const pats=()=>SETS[SCALES[scale].set];
const roll=RPMRoll.create($("sqRoll"));
$("sqRoll").insertAdjacentHTML("afterbegin",                    // tab strings (shown only in Tab view)
  [0,1,2,3,4,5].map(k=>`<div class="roll-str" style="top:${45+k*26}px"></div>`).join("")+
  `<div class="roll-names">${["e","B","G","D","A","E"].map((n,k)=>`<span style="top:${45+k*26}px">${n}</span>`).join("")}</div>`);
const st=RPMRoll.controls($("sqCtl"),{bpm:80,onChange:k=>{ if(k==="sub"&&!roll.busy()) rest(); }});
function tabRoot(){ const P=POSITIONS[pos], S=SCALES[P.scale];
  root=P.base+12;                                               // an octave above guitar pitch: the piano samples start at A2
  rt=LB.root(P.key,[...new Set([...S.up,...S.down].map(LB.fromSyl))]); }
function newRoot(){ if(tab()) return tabRoot(); let r; do{ r=45+Math.floor(Math.random()*11); }while(r===lastRoot); lastRoot=r;
  root=kind==="chords"?r-semis(scale,inv):r;                    // chords: the lowest note sung is A2..G3 in every inversion
 
  const S=SCALES[scale], degs=[...new Set([...S.up,...S.down].map(LB.fromSyl))]; rt=LB.root(r%12,degs); fresh=true; }
const inRange=(m,lo)=>lo+(((m-lo)%12)+12)%12;                  // m moved by octaves into lo .. lo+11
function chordNotes(d){                                         // bass A2..G♯3 (the piano samples start at A2), triad A3..G♯4
  const pcs=[d,d+2,d+4].map(i=>root+semis(scale,i));
  return {bass:inRange(pcs[0],45), triad:pcs.map(m=>inRange(m,57))};
}
function comp(t,ch,first){                                      // one chord: bass on the beat, triad short and soft
  const len=Math.min(1.2,60/st.bpm/st.sub*0.9);
  if(first) RPMPiano.play(ch.bass,t,0.45,Math.max(len,60/st.bpm*0.9));
  ch.triad.forEach(m=>RPMPiano.play(m,t,first?0.3:0.2,len));
}
function chordName(d){ const s=syl(scale,d,"up"), p=LB.parts(LB.fromSyl(s),rt,s);
  const third=(semis(scale,d+2)-semis(scale,d)+12)%12, fifth=(semis(scale,d+4)-semis(scale,d)+12)%12;
  return p.let+(third===3?(fifth===6?"°":"m"):""); }
function chipsHtml(list,isOn){ return list.map(([v,l])=>`<button data-v="${v}" aria-pressed="${isOn(v)}">${l}</button>`).join(""); }
function drawPickers(){
  const ch=kind==="chords";
  $("sqKind").innerHTML=chipsHtml([["scales","Scales"],["chords","Chords"]],v=>v===kind);
  $("sqViewRow").hidden=ch; $("sqScaleLbl").textContent=ch?"Triads":"Scale"; $("sqSevRow").hidden=$("sqInvRow").hidden=!ch;
  $("sqInv").innerHTML=chipsHtml(INVS.slice(0,SCALES[scale].N).map((n,i)=>[i,n]),v=>+v===inv);
  $("sqView").innerHTML=chipsHtml([["notes","Notes"],["tab","Tab"]],v=>v===view);
  $("sqScaleRow").hidden=tab(); $("sqRoll").classList.toggle("tab",tab());
  $("sqHow").innerHTML=tab()?HOW_TAB:ch?howChords():HOW_NOTES;
  const list=f=>chipsHtml(Object.entries(SCALES).filter(([k,s])=>kindOf(k)===kind&&f(s)).map(([k,s])=>[k,s.n]),v=>v===scale);
  $("sqScale").innerHTML=list(s=>s.set!=="sv"); $("sqSev").innerHTML=list(s=>s.set==="sv");
  $("sqPat").innerHTML=chipsHtml(pats().map((p,i)=>[i,p.name]),v=>+v===pat);
  $("sqStrRow").hidden=scale!=="minpent"||tab();
  $("sqStr").innerHTML=chipsHtml([["off","Off"],["1","From each string's 1st note"],["2","From each string's 2nd note"]],v=>v===str);
  $("sqGap").innerHTML=chipsHtml([["0","None"],["1","1"],["2","2"],["3","3"],["4","4"]],v=>+v===gap);
  $("sqBkRow").hidden=scale!=="major";
  $("sqBk").innerHTML=chipsHtml([["off","Off"],...Object.entries(PROGS).map(([k,p])=>[k,p.n])],v=>v===bk);
}
const HOW_NOTES=$("sqHow").innerHTML,
  howChords=()=>`<b>How to practise:</b> sing each group with the piano. Here the pattern counts the notes of the chord: ${SCALES[scale].N===4?"<b>1 2 3 4</b>":"<b>1 2 3</b>"} is <b>${SCALES[scale].up.map((x,i)=>syl(scale,inv+i,"up")).join(" ")}</b>, and <b>${SCALES[scale].N+1}</b> is the next ${syl(scale,inv,"up")} up. Each group starts on the next chord note until one starts on high ${syl(scale,inv,"up")}, then it turns and comes back down the same way. Slow the tempo down until every group is clean, then speed up.`,
  HOW_TAB=`<b>How to practise:</b> play each group as it reaches the line. The numbers are frets, the lines are strings (high e on top). It climbs one note at a time from the lowest note of the position until a group reaches its highest note, then turns and comes back down the same way. Slow the tempo down until every group is clean, then speed up.`;
function opt(){ if(kind==="chords") return {a:inv}; return scale==="minpent"&&str!=="off"?{step:2,a:str==="2"?1:0}:{}; }
function lab(i,dir){ const s=syl(scale,i,dir); return LB.html(LB.parts(LB.fromSyl(s),rt,s)); }
const inl=(i,dir)=>{ const s=syl(scale,i,dir), p=LB.parts(LB.fromSyl(s),rt,s); return p[LB.list()[0]]; };   // overview: main label only
function drawAll(cur){                                          // the whole sequence as text, current group marked
  let turnDone=false;
  $("sqAll").innerHTML=groups.map((g,gi)=>{
    const turn=g.dir==="down"&&!turnDone?(turnDone=true,'<span class="turn">turn</span>'):"";
    return turn+`<span class="g${gi===cur?" on":""}">${g.notes.map(i=>inl(i,g.dir)).join(" ")}</span>`; }).join("");
}
/* notes in beats: "gap" notes of rest between groups (0 = straight on), at least one at the turn */
function layout(){
  groups=tab()?buildPos(pos,pats()[pat].steps):build(scale,pats()[pat].steps,opt());
  const sf=POSITIONS[pos].sf;
  const sub=st.sub, items=[], rests=[], marks=[]; let b=0;
  groups.forEach((g,gi)=>{
    if(gi>0){ const turn=groups[gi-1].dir!==g.dir, n=turn?Math.max(gap,1):gap;
      if(turn) marks.push({b:b+(n-1)/(2*sub),text:"TURN"});      // over the middle of the rest
      for(let r=0;r<n;r++){ rests.push(b); b+=1/sub; } }
    g.notes.forEach((i,ni)=>{ const t=tab()&&sf[i];
      items.push({b,m:[root+semis(scale,i)],html:t?String(t[1]):lab(i,g.dir),cls:t?"s"+t[0]:"",g:gi,gi,ni}); b+=1/sub; }); });
  bkSounds=[]; const P=scale==="major"&&PROGS[bk];
  if(P) for(let k=0;k<Math.round(b*sub);k++){ const bb=k/sub, bar=Math.floor(bb/4), d=P.d[bar%P.d.length], notes=chordNotes(d);
    if(k%(4*sub)===0) marks.push({b:bb,text:chordName(d),cls:"chord"});
    bkSounds.push({b:bb,play:t=>comp(t,notes,k%sub===0)}); }
  roll.set(items,{sub,total:b,rests,marks});
}
function rest(){
  layout(); drawAll(-1);
  const up=groups.filter(g=>g.dir==="up").length, n=` · ${up} groups up, ${groups.length-up} down`;
  $("sqKey").innerHTML=tab()?`${SCALES[scale].n} in <b>${rt.name}</b> · ${POSITIONS[pos].n.toLowerCase()} · press <b>Start</b>`+n
    :`Press <b>Start</b> to begin`+(LB.has("let")?` · key of <b>${rt.name}</b>`:"")+n;
}
function stop(){ roll.stop(); $("sqGo").textContent="Start"; $("sqGo").classList.remove("stop"); fresh=true; rest(); }
async function start(){
  const go=$("sqGo");
  if(!fresh) newRoot(); fresh=false; layout(); drawAll(-1);
  $("sqKey").innerHTML=`${fullName()} in <b>${rt.name}</b>`+(kind==="chords"?` · ${INVS[inv].toLowerCase()}`:"")+(tab()?` · ${POSITIONS[pos].n.toLowerCase()}`:"")+` · ${pats()[pat].name}`;
  go.textContent="Stop"; go.classList.add("stop");
  roll.play(st,{sounds:bkSounds, onNote:(k,x)=>{ if(x.ni===0) drawAll(x.gi); },
    onEnd:()=>{ go.textContent=tab()?"Start":"Next key"; go.classList.remove("stop"); drawAll(-1); }});
}
const pick=(el,f)=>el.addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return; f(b.dataset.v); drawPickers(); stop(); });
pick($("sqKind"),v=>{ if(v===kind) return; other[kind]={scale,pat,view}; kind=v; ({scale,pat,view}=other[v]); newRoot(); });
pick($("sqView"),v=>{ if(v===view) return; view=v;
  if(tab()){ keepScale=scale; if(scale!==POSITIONS[pos].scale){ scale=POSITIONS[pos].scale; pat=0; } tabRoot(); }
  else{ if(keepScale!==scale){ scale=keepScale; pat=0; } newRoot(); } });
const pickScale=v=>{ if(v!==scale){ scale=v; pat=0; if(inv>=SCALES[v].N) inv=0; newRoot(); } };
pick($("sqScale"),pickScale); pick($("sqSev"),pickScale);
pick($("sqInv"),v=>{ if(+v!==inv){ inv=+v; newRoot(); } });
pick($("sqPat"),v=>{ pat=+v; });
pick($("sqStr"),v=>{ str=v; });
pick($("sqGap"),v=>{ gap=+v; });
pick($("sqBk"),v=>{ bk=v; });
$("sqGo").addEventListener("click",()=>roll.busy()?stop():start());
document.querySelectorAll("[data-back]").forEach(b=>b.addEventListener("click",()=>{ if(roll.busy()) stop(); }));
document.querySelector('[data-ex="exSeq"]').addEventListener("click",()=>requestAnimationFrame(()=>{ if(!roll.busy()) rest(); }));  // sizes need it visible
LB.mount($("sqLabels")); LB.onChange(()=>{ if(!roll.busy()) rest(); });
newRoot(); drawPickers(); rest();
})();
