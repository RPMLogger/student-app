/* Mode Ear Trainer, inside the app, on the flowing line (ear-roll.js).
   Practice: pick a scale, it plays up / down / up & down from a random note, you sing along.
   Quiz: it plays a scale from your pool; name it; the line shows its notes once you've answered.
   The notes that give a scale its sound are marked (accent colour). Settings shared with the old page (et.*). */
(function(){
const $=id=>document.getElementById(id), LB=window.RPMLabels;
/* ---------- scales: numbers as sung, one octave up to 8; char = the notes that give it its sound ---------- */
const GROUPS=[
  {id:"major", name:"Modes of the major scale", scales:[
    {id:"ionian",     name:"Ionian",     hint:"major · 7",     f:"1 2 3 4 5 6 7",       char:["7"]},
    {id:"dorian",     name:"Dorian",     hint:"♭3 · 6",        f:"1 2 ♭3 4 5 6 ♭7",     char:["6"]},
    {id:"phrygian",   name:"Phrygian",   hint:"♭2",            f:"1 ♭2 ♭3 4 5 ♭6 ♭7",   char:["♭2"]},
    {id:"lydian",     name:"Lydian",     hint:"♯4",            f:"1 2 3 ♯4 5 6 7",      char:["♯4"]},
    {id:"mixolydian", name:"Mixolydian", hint:"♭7",            f:"1 2 3 4 5 6 ♭7",      char:["♭7"]},
    {id:"aeolian",    name:"Aeolian",    hint:"natural minor · ♭6", f:"1 2 ♭3 4 5 ♭6 ♭7", char:["♭6"]},
    {id:"locrian",    name:"Locrian",    hint:"♭2 · ♭5",       f:"1 ♭2 ♭3 4 ♭5 ♭6 ♭7",  char:["♭2","♭5"]}]},
  {id:"harmonic", name:"Harmonic minor", scales:[
    {id:"harmonic",   name:"Harmonic minor",     hint:"♭6 · 7",            f:"1 2 ♭3 4 5 ♭6 7",  char:["♭6","7"]},
    {id:"mixob9b13",  name:"Mixolydian ♭9 ♭13",  hint:"5th mode · ♭2 · ♭6", f:"1 ♭2 3 4 5 ♭6 ♭7", char:["♭2","♭6"]}]},
  {id:"melodic", name:"Melodic minor", scales:[
    {id:"melodic",    name:"Melodic minor",  hint:"♭3 · 6 · 7",    f:"1 2 ♭3 4 5 6 7",      char:["6","7"]},
    {id:"mixob13",    name:"Mixolydian ♭13", hint:"5th mode · ♭6", f:"1 2 3 4 5 ♭6 ♭7",     char:["♭6"]}]},
  {id:"penta", name:"Pentatonic & blues", scales:[
    {id:"minpent",    name:"Minor pentatonic", hint:"5 notes",  f:"1 ♭3 4 5 ♭7",         char:[]},
    {id:"minblues",   name:"Minor blues",      hint:"♭5",       f:"1 ♭3 4 ♭5 5 ♭7",      char:["♭5"]},
    {id:"majpent",    name:"Major pentatonic", hint:"5 notes",  f:"1 2 3 5 6",           char:[]},
    {id:"majblues",   name:"Major blues",      hint:"♭3",       f:"1 2 ♭3 3 5 6",        char:["♭3"]}]},
  {id:"symmetric", name:"Chromatic & whole tone", scales:[
    {id:"chromatic",  name:"Chromatic",  hint:"all 12 notes", f:"1 ♭2 2 ♭3 3 4 ♯4 5 ♭6 6 ♭7 7", char:[]},
    {id:"wholetone",  name:"Whole tone", hint:"whole steps",  f:"1 2 3 ♯4 ♯5 ♭7",      char:["♯4","♯5"]}]}
];
const SEMI={"1":0,"♭2":1,"2":2,"♯2":3,"♭3":3,"3":4,"4":5,"♯4":6,"♭5":6,"5":7,"♯5":8,"♭6":8,"6":9,"♭7":10,"7":11,"8":12};
const MODES={};
GROUPS.forEach(g=>g.scales.forEach(sc=>{ const labels=[...sc.f.split(" "),"8"];
  MODES[sc.id]={...sc,labels,steps:labels.map(l=>SEMI[l]),chars:labels.map((l,i)=>sc.char.includes(l)?i:-1).filter(i=>i>=0)}; }));
const ALL=Object.keys(MODES);
/* chromatic: sharps going up (li), flats coming down (se) */
const CHROM_UP={"♭2":"♯1","♭3":"♯2","♭6":"♯5","♭7":"♯6"}, CHROM_DOWN={"♯4":"♭5"};
const num=(m,i,down)=>(m.id==="chromatic"&&(down?CHROM_DOWN:CHROM_UP)[m.labels[i]])||m.labels[i];
const store={get(k,d){try{const v=localStorage.getItem("et."+k);return v==null?d:JSON.parse(v)}catch(e){return d}},
             set(k,v){try{localStorage.setItem("et."+k,JSON.stringify(v))}catch(e){}}};
let lastRoot=-1;
function randomRoot(){ let r; do{ r=45+Math.floor(Math.random()*11); }while(r===lastRoot); return lastRoot=r; }   // A2–G3
function rootFor(m,midi){ const ds=m.labels.map((_,i)=>num(m,i,false)).concat(m.labels.map((_,i)=>num(m,i,true)));
  const r=LB.root(midi%12,ds); r.midi=midi; return r; }

/* ---------- shared: direction, controls ---------- */
let dir=store.get("dir","both"); if(!["up","down","both"].includes(dir)) dir="both";
const DIR_WORDS={up:"up",down:"down",both:"up and down"};
let gap=store.get("gap",1); if(![0,1,2,3,4].includes(gap)) gap=1;   // Up & down: rest before coming back down (like Sequences)
const st=RPMRoll.controls($("mdCtl"),{bpm:80,onChange:k=>{ if(k==="sub"){ pStop(); if(q&&q.revealed) qDraw(); } }});
function drawDir(){ if($("mdGapRow")) drawGap(); $("mdDir").innerHTML=[["up","Up ↑"],["down","Down ↓"],["both","Up & down ↕"]]
  .map(([v,l])=>`<button data-v="${v}" aria-pressed="${v===dir}">${l}</button>`).join(""); }
$("mdDir").addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return; dir=b.dataset.v; store.set("dir",dir); drawDir(); pStop(); qReset(); });
function drawGap(){ $("mdGapRow").hidden=dir!=="both";
  $("mdGap").innerHTML=[["0","None"],["1","1"],["2","2"],["3","3"],["4","4"]]
  .map(([v,l])=>`<button data-v="${v}" aria-pressed="${+v===gap}">${l}</button>`).join(""); }
$("mdGap").addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return; gap=+b.dataset.v; store.set("gap",gap); drawGap(); pStop(); if(q&&q.revealed&&!qRoll.busy()) qDraw(); });
/* the notes in order on the line; Up & down repeats the top note after "gap" notes of rest (0 = straight on) */
function lineItems(m,rootMidi,d,hidden){
  const rt=rootFor(m,rootMidi), n=m.labels.length, up=[...Array(n).keys()], sub=st.sub;
  const order=d==="up"?up.map(i=>[i,false]):d==="down"?up.slice().reverse().map(i=>[i,true]):[...up.map(i=>[i,false]),...Array(gap).fill(null),...up.slice().reverse().map(i=>[i,true])];
  const items=[], rests=[]; let b=0;
  order.forEach(o=>{ if(!o){ rests.push(b); b+=1/sub; return; } const [i,dn]=o;
    items.push({b,m:[rootMidi+m.steps[i]],html:LB.html(LB.parts(num(m,i,dn),rt)),cls:m.chars.includes(i)?"char":"",hidden}); b+=1/sub; });
  return {items,opt:{sub,total:b,rests},rt};
}
const groupsHtml=(btn,extra)=>GROUPS.map(g=>`<div><div class="group-h"><div class="label">${g.name}</div>${extra?extra(g):""}</div>
  <div class="mode-grid">${g.scales.map(btn).join("")}</div></div>`).join("");

/* ---------- Practice / Quiz tabs ---------- */
$("mdTabs").addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return;
  $("mdTabs").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b));
  $("mdPractice").hidden=b.dataset.t!=="practice"; $("mdQuiz").hidden=b.dataset.t!=="quiz"; pStop(); qStopSound(); if(b.dataset.t==="practice") pStop(); });

/* ---------- PRACTICE ---------- */
const pRoll=RPMRoll.create($("mdRoll"));
let pMode=store.get("scale","mixolydian"); if(!MODES[pMode]) pMode="mixolydian";
let pRoot=randomRoot(), pFresh=true;                            // pFresh: the key on screen hasn't been played yet
function drawModes(){ $("mdModes").innerHTML=groupsHtml(sc=>`<button data-mode="${sc.id}" aria-pressed="${sc.id===pMode}">${sc.name}<small>${sc.hint}</small></button>`); }
$("mdModes").addEventListener("click",e=>{ const b=e.target.closest("[data-mode]"); if(!b) return; pMode=b.dataset.mode; store.set("scale",pMode); drawModes(); pStop(); });
function pDraw(){ const L=lineItems(MODES[pMode],pRoot,dir,false); pRoll.set(L.items,L.opt); return L; }
function pStop(){ pRoll.stop(); pFresh=true; const L=pDraw();
  $("mdKey").innerHTML="Press <b>Start</b> to begin"+(LB.has("let")?` · from <b>${L.rt.name}</b>`:"");
  $("mdGo").textContent="Start"; $("mdGo").classList.remove("stop"); }
async function pStart(){
  if(!pFresh) pRoot=randomRoot(); pFresh=false; const m=MODES[pMode], L=pDraw();
  $("mdKey").innerHTML=`${m.name} from <b>${L.rt.name}</b>`; $("mdGo").textContent="Stop"; $("mdGo").classList.add("stop");
  pRoll.play(st,{onEnd:()=>{ $("mdGo").textContent="Next"; $("mdGo").classList.remove("stop"); }});
}
$("mdGo").addEventListener("click",()=>pRoll.busy()?pStop():pStart());

/* ---------- QUIZ ---------- */
const qRoll=RPMRoll.create($("mdQRoll"));
let pool=store.get("pool",GROUPS[0].scales.map(sc=>sc.id)).filter(id=>MODES[id]); if(pool.length<2) pool=GROUPS[0].scales.map(sc=>sc.id);
let q=null, right=0, total=0, lastMode=null;
function drawPool(){
  $("mdPool").innerHTML=groupsHtml(sc=>`<button data-id="${sc.id}" aria-pressed="${pool.includes(sc.id)}">${sc.name}</button>`,
    g=>`<button class="link" data-group="${g.id}">All / none</button>`);
  $("mdPoolSum").textContent=pool.length===ALL.length?"all "+ALL.length+" scales":pool.length<=3?pool.map(id=>MODES[id].name).join(", "):pool.length+" scales";
  $("mdAns").innerHTML=pool.map(id=>`<button data-mode="${id}" disabled>${MODES[id].name}</button>`).join("");
}
$("mdPool").addEventListener("click",e=>{
  const b=e.target.closest("[data-id]"), g=e.target.closest("[data-group]");
  if(b){ const id=b.dataset.id; if(pool.includes(id)){ if(pool.length<=2) return; pool=pool.filter(x=>x!==id); } else pool.push(id); }
  else if(g){ const ids=GROUPS.find(x=>x.id===g.dataset.group).scales.map(sc=>sc.id), allOn=ids.every(id=>pool.includes(id)), rest=pool.filter(id=>!ids.includes(id));
    if(allOn){ if(rest.length<2) return; pool=rest; } else pool=[...rest,...ids]; }
  else return;
  pool=ALL.filter(id=>pool.includes(id)); store.set("pool",pool); drawPool(); qReset();
});
function qStopSound(){ qRoll.stop(); }
function qReset(){ qStopSound(); q=null; $("mdQAgain").hidden=true; $("mdQGo").textContent="Play"; qRoll.set([],{total:0});
  $("mdVerdict").innerHTML='<span class="muted">Press <b>Play</b> to hear a scale. It starts from a random note.</span>'; }
function qDraw(){ const L=lineItems(MODES[q.mode],q.root,q.dir,!q.revealed); qRoll.set(L.items,L.opt); return L; }
function qNew(){
  let mode; do{ mode=pool[Math.floor(Math.random()*pool.length)]; }while(mode===lastMode&&pool.length>2); lastMode=mode;
  q={mode,root:randomRoot(),dir,answered:false,revealed:false}; qDraw();
  $("mdAns").querySelectorAll("button").forEach(a=>{a.disabled=false;a.classList.remove("right","wrong")});
  $("mdVerdict").innerHTML='<span class="muted">Listening… pick the scale.</span>';
  $("mdQGo").textContent="Next"; $("mdQAgain").hidden=false; qRoll.play(st);
}
$("mdAns").addEventListener("click",e=>{
  const b=e.target.closest("button"); if(!b||!q||b.disabled) return;
  const m=MODES[q.mode], ok=b.dataset.mode===q.mode;
  const where=`${m.name}, going <b>${DIR_WORDS[q.dir]}</b> from <b>${rootFor(m,q.root).name}</b>`;
  if(!q.answered){ q.answered=true; total++; if(ok) right++; $("mdScore").innerHTML=`First try: <b>${right} / ${total}</b>`; }
  if(ok){ b.classList.add("right"); $("mdAns").querySelectorAll("button").forEach(a=>a.disabled=a!==b);
    $("mdVerdict").innerHTML=`<span class="v ok">Correct</span><span class="muted">${where}</span>`; }
  else{ b.classList.add("wrong"); b.disabled=true; $("mdVerdict").innerHTML=`<span class="v no">Wrong</span><span class="muted">It was ${where}. Play it again and sing along.</span>`; }
  if(!q.revealed){ q.revealed=true; if(!qRoll.busy()) qDraw(); else lineItems(m,q.root,q.dir,false).items.forEach((x,k)=>qRoll.reveal(k,x.html)); }
});
$("mdQGo").addEventListener("click",qNew);
$("mdQAgain").addEventListener("click",()=>{ if(q){ qDraw(); qRoll.play(st); } });

/* ---------- labels, back, first draw ---------- */
LB.mount($("mdLabels")); LB.onChange(()=>{ if(!pRoll.busy()) pStop(); if(q&&q.revealed&&!qRoll.busy()) qDraw(); });
document.querySelectorAll("[data-back]").forEach(b=>b.addEventListener("click",()=>{ pRoll.stop(); qRoll.stop(); }));
document.querySelector('[data-ex="exModes"]').addEventListener("click",()=>requestAnimationFrame(()=>{ if(!pRoll.busy()) pStop(); }));
drawDir(); drawGap(); drawModes(); drawPool(); qReset(); pStop();
})();
