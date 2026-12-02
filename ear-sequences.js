/* Singing sequences · patterns like 1231 walked up and down a scale (the rule from singing-sequences.md).
   The rule:  Up: start on low do; each group starts one step higher, until a group starts on high do.
              Turn: the top note of that last group becomes the new 1.
              Down: the same pattern counted downward from there, each group one step lower,
                    until the group's lowest note is low do.
   A pattern is its digits as steps from the group's 1 (1231 → 0 1 2 0). 32171 dips one step below its 1.
   Minor pentatonic can also go string by string (two notes per string → each group starts 2 notes higher,
   2 octaves, turn at the 6th string), from each string's 1st or 2nd note.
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
            st:[0,1,2,3,4,5,6,7,8,9,10,11], set:"ch"}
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
  ch:[P("The scale",[0])]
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
/* scale index → syllable with octave marks ('), half steps above low do */
function syl(scaleKey,i,dir){ const S=SCALES[scaleKey], o=Math.floor(i/S.N), r=((i%S.N)+S.N)%S.N;
  return (dir==="down"?S.down:S.up)[r]+(o>0?"'".repeat(o):""); }
function semis(scaleKey,i){ const S=SCALES[scaleKey], o=Math.floor(i/S.N), r=((i%S.N)+S.N)%S.N; return S.st[r]+12*o; }
const text=(k,g)=>g.map(x=>x.notes.map(i=>syl(k,i,x.dir)).join(" ")).join(", ");
window.RPMSeq={SCALES,SETS,build,syl,semis,text};
if(typeof document==="undefined"||!document.getElementById("exSeq")) return;   // generator only (tests)

/* ---------- screen ---------- */
const $=id=>document.getElementById(id), LB=window.RPMLabels, Pn=()=>window.RPMPiano;
let scale="major", pat=0, str="off", groups=[], rt=null, root=0, fresh=false, lastRoot=-1;
let timer=0, raf=0, events=[], busy=false;
const pats=()=>SETS[SCALES[scale].set];
function newRoot(){ let r; do{ r=45+Math.floor(Math.random()*11); }while(r===lastRoot); lastRoot=r; root=r;
  const S=SCALES[scale], degs=[...new Set([...S.up,...S.down].map(LB.fromSyl))]; rt=LB.root(r%12,degs); fresh=true; }
function chipsHtml(items,isOn){ return items.map(([v,l])=>`<button data-v="${v}" aria-pressed="${isOn(v)}">${l}</button>`).join(""); }
function drawPickers(){
  $("sqScale").innerHTML=chipsHtml(Object.entries(SCALES).map(([k,s])=>[k,s.n]),v=>v===scale);
  $("sqPat").innerHTML=chipsHtml(pats().map((p,i)=>[i,p.name]),v=>+v===pat);
  $("sqStrRow").hidden=scale!=="minpent";
  $("sqStr").innerHTML=chipsHtml([["off","Off"],["1","From each string's 1st note"],["2","From each string's 2nd note"]],v=>v===str);
}
function opt(){ return scale==="minpent"&&str!=="off"?{step:2,a:str==="2"?1:0}:{}; }
function regroup(){ groups=build(scale,pats()[pat].steps,opt()); }
function lab(i,dir){ const s=syl(scale,i,dir); return LB.html(LB.parts(LB.fromSyl(s),rt,s)); }
const inl=(i,dir)=>{ const s=syl(scale,i,dir), p=LB.parts(LB.fromSyl(s),rt,s); return p[LB.list()[0]]; };   // overview: main label only
function drawAll(cur){                                          // the whole sequence, current group marked
  let turnDone=false;
  $("sqAll").innerHTML=groups.map((g,gi)=>{
    const turn=g.dir==="down"&&!turnDone?(turnDone=true,'<span class="turn">turn</span>'):"";
    return turn+`<span class="g${gi===cur?" on":""}">${g.notes.map(i=>inl(i,g.dir)).join(" ")}</span>`; }).join("");
}
function drawGroup(gi,ni){
  const g=groups[gi]; if(!g){ $("sqGroup").innerHTML=""; return; }
  $("sqGroup").innerHTML=g.notes.map((i,k)=>`<span class="s${k===ni?" on":""}">${lab(i,g.dir)}</span>`).join("");
}
function rest(){
  regroup(); drawAll(-1); drawGroup(0,-1);
  $("sqBig").className="sc-big rest"; $("sqBig").innerHTML=lab(groups[0].notes[0],"up");
  $("sqKey").innerHTML=`Press <b>Start</b> to begin`+(LB.has("let")?` · key of <b>${rt.name}</b>`:"")+
    ` · ${groups.length/2} groups up, ${groups.length/2} down`;
}
function stop(){
  clearInterval(timer); cancelAnimationFrame(raf); events=[]; busy=false;
  $("sqGo").textContent="Start"; $("sqGo").classList.remove("stop"); fresh=true; rest();
}
function finish(){ clearInterval(timer); cancelAnimationFrame(raf); events=[]; busy=false;
  $("sqGo").textContent="Next key"; $("sqGo").classList.remove("stop"); fresh=false; $("sqBig").className="sc-big rest"; drawAll(-1); drawGroup(-1); }
async function start(){
  const go=$("sqGo");
  if(!fresh) newRoot(); fresh=false; regroup();
  go.textContent="Loading sounds…"; go.disabled=true; await Pn().load(); go.disabled=false; Pn().audio();
  const c=Pn().ctx(), seq=[];
  groups.forEach((g,gi)=>{
    if(gi>0&&groups[gi-1].dir!==g.dir) seq.push({gap:0.5});      // groups run straight on; only a tiny breath at the turn
    g.notes.forEach((i,ni)=>seq.push({gi,ni,i,dir:g.dir}));
  });
  $("sqKey").innerHTML=`${SCALES[scale].n} in <b>${rt.name}</b> · ${pats()[pat].name}`;
  busy=true; go.textContent="Stop"; go.classList.add("stop");
  let idx=0, next=c.currentTime+0.15;
  const sched=()=>{ const beat=60/+$("sqBpm").value;
    while(next<c.currentTime+0.12){
      if(idx>=seq.length){ events.push({t:next,end:true}); clearInterval(timer); return; }
      const e=seq[idx++]; if(e.gap){ next+=beat*e.gap; continue; }
      Pn().play(root+semis(scale,e.i),next); events.push({t:next,e}); next+=beat;
    } };
  const draw=()=>{ while(events.length&&events[0].t<=c.currentTime){ const x=events.shift(); if(x.end){ finish(); return; }
      const e=x.e; $("sqBig").className="sc-big"+(e.dir==="down"?" home":""); $("sqBig").innerHTML=lab(e.i,e.dir);
      drawGroup(e.gi,e.ni); if(e.ni===0) drawAll(e.gi); }
    raf=requestAnimationFrame(draw); };
  timer=setInterval(sched,25); sched(); raf=requestAnimationFrame(draw);
}
const pick=(el,f)=>el.addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return; f(b.dataset.v); drawPickers(); stop(); });
pick($("sqScale"),v=>{ if(v!==scale){ scale=v; pat=0; newRoot(); } });
pick($("sqPat"),v=>{ pat=+v; });
pick($("sqStr"),v=>{ str=v; });
$("sqBpm").addEventListener("input",()=>{ $("sqBpmV").textContent=$("sqBpm").value+" bpm"; });
$("sqGo").addEventListener("click",()=>busy?stop():start());
document.querySelectorAll("[data-back]").forEach(b=>b.addEventListener("click",()=>{ if(busy) stop(); }));
LB.mount($("sqLabels")); LB.onChange(()=>{ if(!busy) rest(); });
newRoot(); drawPickers(); rest();
})();
