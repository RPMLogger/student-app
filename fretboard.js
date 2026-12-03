/* Fretboard notes · frets 0–12, high e on top (like tab).
   Modes: Guess the note (a spot lights up, name it) · Find the note (click every spot of that note).
   Settings: Position (1st–8th or Whole neck) · Notes (Naturals / All notes, accidentals named both ways: A♯/B♭).
   Position N = 1st finger on fret N, fingers 1–4 on N..N+3, stretches 1s = N−1 and 4s = N+4 (6 frets).
   Sound: the piano samples (A2–G4), pitched to the guitar note (E2–E5).
   INTERVALS (Notes | Intervals switch): shapes from the "Geometrical Location of Intervals" sheet.
   Guess the interval = any shape in the fret range lights up (R + ?), name it (user 2026-12-03: "forget the paper, we want it all") · Find the interval = root shown, click every spot of that pitch.
   Direction: Up / Down / Both (down = the other note is below R; Find says "below R").
   Range: up to an octave · 9th to 14th (13–23 semitones, = simple + an octave) · both. Sound On/Off mutes notes + buzz.
   B-string shapes are always in (user 2026-12-03: no separate setting). */
(function(){
const $=id=>document.getElementById(id);
const OPEN=[64,59,55,50,45,40], SNAME=["e","B","G","D","A","E"];        // string 1 (high e) .. 6 (low E)
const SHARP=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"];
const FLAT =["C","D♭","D","E♭","E","F","G♭","G","A♭","A","B♭","B"];
const NAT=new Set([0,2,4,5,7,9,11]);
const FRETS=12;
const st={kind:"notes",range:"up",dir:"up",mute:localStorage.getItem("rpm.fbMute")==="1",ivs:new Set([1,2,3,4,5,6,7,8,9,10,11,12]),offStr:new Set(),mode:"guess",pos:1,lo:0,hi:5,notes:"nat",q:null,found:new Set(),tries:0,first:0,asked:0,t0:0,times:[],busy:false,last:null};

const nm=pc=>NAT.has(pc)?SHARP[pc]:SHARP[pc]+"/"+FLAT[pc];             // A♯/B♭ = one note, both names
const dot=pc=>NAT.has(pc)?SHARP[pc]:`<span class="two">${SHARP[pc]}<br>${FLAT[pc]}</span>`; // on the neck: stacked
const range=()=>[st.lo,st.hi];                                  // lowest..highest fret (a position fills it in)
const inRange=f=>{const[a,b]=range();return f>=a&&f<=b;};
const spots=()=>{const r=[];for(let s=0;s<6;s++)for(let f=0;f<=FRETS;f++) if(inRange(f)) r.push({s,f,m:OPEN[s]+f});return r;};
const pool=()=>st.notes==="nat"?[...NAT]:[...Array(12).keys()];

/* intervals: [number, name, (old handout shape data, no longer used: strings up, fret move, move across G→B)] */
const IV=[null,
  ["♭2","minor 2nd",0,1,1],["2","major 2nd",0,2,2],
  ["♭3","minor 3rd",1,-2,-1],["3","major 3rd",1,-1,0],["4","perfect 4th",1,0,1],["♭5","flat 5th",1,1,2],["5","perfect 5th",1,2,3],
  ["♭6","minor 6th",2,-2,-1],["6","major 6th",2,-1,0],["♭7","minor 7th",2,0,1],["7","major 7th",2,1,2],["8","octave",2,2,3],
  /* beyond the octave (13–23 semitones): shape = whatever fits, 1–5 strings up, at most 4 frets from the root */
  ["♭9","minor 9th"],["9","major 9th"],["♭10","minor 10th"],["10","major 10th"],["11","perfect 11th"],["♭12","flat 12th"],
  ["12","perfect 12th"],["♭13","minor 13th"],["13","major 13th"],["♭14","minor 14th"],["14","major 14th"]];
const GROUP_NAMES={up:["2nds","3rds","4 · ♭5 · 5","6ths","7ths · 8"],comp:["9ths","10ths","11 · ♭12 · 12","13ths","14ths"],
  both:["2nds + 9ths","3rds + 10ths","4 · 5 + 11 · 12","6ths + 13ths","7ths · 8 + 14ths"]};
/* the intervals asked = the picked groups, in the picked range (8 has no twin under 2 octaves) */
const asked=()=>{const a=[];for(const n of st.ivs){ if(st.range!=="comp") a.push(n); if(st.range!=="up"&&n+12<=23) a.push(n+12); } return a;};
const IV_GROUPS=[["2nds",[1,2]],["3rds",[3,4]],["4 · ♭5 · 5",[5,6,7]],["6ths",[8,9]],["7ths · 8",[10,11,12]]];
const ft=o=>o===0?"same fret":Math.abs(o)+" fret"+(Math.abs(o)>1?"s":"")+(o>0?" higher":" lower");
const strMove=d=>d===0?"same string":(Math.abs(d)===1?"next string":Math.abs(d)+" strings")+(d>0?" up":" down");
function rule(n,q){
  let h=`<b>${IV[n][0]} · ${IV[n][1]}${q&&q.dir<0?" down":""}</b>`+(n>12?` = ${IV[n-12][0]} + an octave.`:"");
  const sep=n>12?" ":" — ";
  if(q&&q.t) return `${h}${sep}${n>12?"This":"this"} shape: ${strMove(q.r.s-q.t.s)}, ${ft(q.t.f-q.r.f)}.`;
  if(q&&q.total) return `${h}${sep}${q.total} place${q.total>1?"s":""} in these frets.`;
  return h;
}
const ivLabel=d=>d===0?"R":(Math.abs(d)<=23?IV[Math.abs(d)][0]+(d<0?"↓":""):"✕");   // below R gets ↓
const dirs=()=>st.dir==="up"?[1]:st.dir==="down"?[-1]:[1,-1];
const dirTag=q=>`<span class="muted" style="font-size:.5em;font-weight:600">${q.dir<0?"↓ going down":"↑ going up"}</span>`;

/* ---------- sound ---------- */
const FILES=["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"], S_LO=45, S_HI=67;
let ctx=null,out=null,loading=null; const smp={};
function audio(){ if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();out=ctx.createGain();out.gain.value=0.9;out.connect(ctx.destination);} ctx.resume(); }
function load(){
  audio();
  if(!loading){ const jobs=[];
    for(let m=S_LO;m<=S_HI;m++) jobs.push(fetch("samples/piano/"+FILES[m%12]+(Math.floor(m/12)-1)+".mp3").then(r=>r.ok?r.arrayBuffer():null)
      .then(b=>b&&new Promise((res,rej)=>ctx.decodeAudioData(b,res,rej))).then(buf=>{if(buf) smp[m]=buf;}).catch(()=>{}));
    loading=Promise.race([Promise.all(jobs),new Promise(r=>setTimeout(r,5000))]); }
  return loading;
}
async function play(m,dl=0){
  if(st.mute) return;
  await load(); const t=ctx.currentTime+0.02+dl;
  let src=Math.min(Math.max(m,S_LO),S_HI); while(!smp[src]&&src>S_LO) src--;
  if(!smp[src]) return;
  const s=ctx.createBufferSource(), g=ctx.createGain();
  s.buffer=smp[src]; s.playbackRate.value=Math.pow(2,(m-src)/12);
  g.gain.setValueAtTime(0.8,t); g.gain.setTargetAtTime(0,t+1.1,0.12);
  s.connect(g).connect(out); s.start(t); s.stop(t+1.8);
}
function buzz(){
  if(st.mute) return;
  audio(); const t=ctx.currentTime+0.01, o=ctx.createOscillator(), g=ctx.createGain();
  o.type="sawtooth"; o.frequency.value=92; g.gain.setValueAtTime(0.12,t); g.gain.setTargetAtTime(0,t+0.16,0.03);
  o.connect(g).connect(out); o.start(t); o.stop(t+0.35);
}

/* ---------- neck ---------- */
function drawNeck(){
  const el=$("fbNeck"); el.innerHTML="";
  const[a,b]=range();
  for(let s=0;s<6;s++){
    const lab=document.createElement("div"); lab.className="fb-sn"; lab.textContent=SNAME[s]; el.appendChild(lab);
    for(let f=0;f<=FRETS;f++){
      const c=document.createElement("button"); c.type="button"; c.className="fb-c"+(f===0?" open":"");
      c.dataset.s=s; c.dataset.f=f; c.style.setProperty("--w",(4-s*0.45)+"px");
      if(!inRange(f)||st.offStr.has(s)){c.classList.add("off"); c.disabled=true; c.tabIndex=-1;}
      else if(st.pos>0&&(f===a||f===b)) c.classList.add("stretch");
      if((f===3||f===5||f===7||f===9)&&s===2) c.classList.add("inlay");
      if(f===12&&(s===1||s===3)) c.classList.add("inlay");
      c.setAttribute("aria-label",SNAME[s]+" string, fret "+f);
      c.innerHTML="<i></i>";
      el.appendChild(c);
    }
  }
  // fret numbers + finger row
  el.appendChild(Object.assign(document.createElement("div"),{className:"fb-sn"}));
  for(let f=0;f<=FRETS;f++){
    const d=document.createElement("div"); d.className="fb-num"+([3,5,7,9,12].includes(f)?" mark":"");
    let fing=""; if(st.pos>0&&inRange(f)) fing=["1s","1","2","3","4","4s"][f-a];
    d.innerHTML=`<b>${f}</b><span>${fing}</span>`; el.appendChild(d);
  }
}
const cell=(s,f)=>$("fbNeck").querySelector(`.fb-c[data-s="${s}"][data-f="${f}"]`);
function mark(s,f,cls,text){ const c=cell(s,f); if(!c) return; c.classList.remove("q","ok","bad","qo","rt"); if(cls) c.classList.add(cls); c.querySelector("i").innerHTML=text||""; }

/* ---------- score ---------- */
function score(){
  const avg=st.times.length?(st.times.reduce((x,y)=>x+y,0)/st.times.length/1000).toFixed(1)+" s":"–";
  $("fbScore").innerHTML=`First try: <b>${st.first} / ${st.asked}</b> · Avg time: <b>${avg}</b>`;
}

/* ---------- questions ---------- */
function next(){
  st.busy=false; st.tries=0; st.found=new Set(); st.offStr=new Set(); $("fbRead").innerHTML=""; $("fbRule").hidden=true;
  if(st.kind==="iv") return nextIv();
  drawNeck();
  const ps=new Set(pool());
  if(st.mode==="guess"){
    const c=spots().filter(p=>ps.has(p.m%12)&&!(st.last&&p.s===st.last.s&&p.f===st.last.f));
    const p=c[Math.floor(Math.random()*c.length)]; st.q=p; st.last=p;
    mark(p.s,p.f,"q","?");
    $("fbQ").textContent="What note is this?";
    if(ctx) play(p.m);                                             // hear it as it lights up (after the first click unlocks sound)
    answers();
  }else{
    const have=new Set(spots().map(p=>p.m%12));
    const c=[...ps].filter(pc=>have.has(pc)&&pc!==(st.last&&st.last.pc));
    const pc=c[Math.floor(Math.random()*c.length)];
    st.q={pc,total:spots().filter(p=>p.m%12===pc).length}; st.last={pc};
    $("fbQ").innerHTML=`Find every <span class="fb-target">${nm(pc)}</span>`;
    $("fbAns").innerHTML=""; $("fbRead").innerHTML=`<span class="muted">0 of ${st.q.total} found</span>`;
  }
  st.asked++; st.t0=performance.now(); score();
}
/* ---------- intervals ---------- */
const pick=a=>a[Math.floor(Math.random()*a.length)];
const playPair=()=>{const q=st.q; play(q.r.m); play(q.r.m+q.dir*q.n,0.6);};
function noFit(){
  st.q=null; drawNeck(); $("fbQ").textContent="No shapes fit here"; $("fbAns").innerHTML="";
  $("fbRead").innerHTML=`<span class="muted">Widen the frets or pick more intervals.</span>`; score();
}
function nextIv(){
  const lastKey=st.last&&st.last.key;
  if(st.mode==="guess"){
    const by={};
    const add=(r,t,n,dir)=>{ const k=n*dir;                      // key = signed interval, so up/down are picked evenly
      if(r.s+"-"+r.f+"-"+k===lastKey) return; (by[k]=by[k]||[]).push({r,t,n,dir}); };
    const want=new Set(asked()), sp=spots(), ds=dirs();             // EVERY shape: any two spots in the fret range, any strings
    for(const r of sp) for(const t of sp){ const d=t.m-r.m, dir=Math.sign(d);
      if(dir&&ds.includes(dir)&&want.has(Math.abs(d))) add(r,t,Math.abs(d),dir); }
    const ns=Object.keys(by); if(!ns.length) return noFit();
    const q=pick(by[pick(ns)]); st.q=q; st.last={key:q.r.s+"-"+q.r.f+"-"+q.n*q.dir};
    drawNeck(); mark(q.r.s,q.r.f,"rt","R"); mark(q.t.s,q.t.f,"qo","?");
    $("fbQ").innerHTML=`What interval is this? ${dirTag(q)}`;
    if(ctx) playPair();
    ivAnswers();
  }else{
    const roots=spots(), ns=asked(), ds=dirs(); let q=null;
    for(let i=0;i<400&&!q;i++){
      const r=pick(roots), n=pick(ns), dir=pick(ds); if(r.s+"-"+r.f+"-"+n*dir===lastKey&&i<399) continue;
      const hits=spots().filter(p=>p.m===r.m+dir*n);
      if(hits.length) q={r,n,dir,total:hits.length};
    }
    if(!q) return noFit();
    st.q=q; st.last={key:q.r.s+"-"+q.r.f+"-"+q.n*q.dir};
    drawNeck(); mark(q.r.s,q.r.f,"rt","R");
    $("fbQ").innerHTML=`Find every <span class="fb-target">${IV[q.n][0]}</span> ${q.dir<0?"below":"above"} R <span class="muted" style="font-size:.5em;font-weight:600">${IV[q.n][1]}</span>`;
    $("fbAns").innerHTML=""; $("fbRead").innerHTML=`<span class="muted">0 of ${q.total} found</span>`;
    if(ctx) play(q.r.m);
  }
  st.asked++; st.t0=performance.now(); score();
}
function ivAnswers(){
  const el=$("fbAns"); el.innerHTML=""; el.classList.add("iv"); el.style.setProperty("--n",12);
  const ns=st.range==="up"?[...Array(12)].map((_,i)=>i+1):st.range==="comp"?[...Array(11)].map((_,i)=>i+13):[...Array(23)].map((_,i)=>i+1);
  for(const n of ns){ const b=document.createElement("button"); b.type="button"; b.dataset.n=n;
    b.innerHTML=`${IV[n][0]}<small>${IV[n][1]}</small>`; el.appendChild(b); }
}
function showRule(n,q){ $("fbRule").innerHTML=rule(n,q); $("fbRule").hidden=false; }

function answers(){
  const el=$("fbAns"); el.innerHTML=""; el.classList.remove("iv"); el.style.setProperty("--n",st.notes==="nat"?7:12);
  for(const pc of pool()){ const b=document.createElement("button"); b.type="button"; b.textContent=nm(pc); b.dataset.pc=pc; el.appendChild(b); }
}
function done(){
  st.busy=true; st.times.push(performance.now()-st.t0); if(st.tries===0) st.first++; score();
  setTimeout(()=>{ if(st.busy) next(); },st.mode==="guess"?1100:1600);
}

$("fbAns").addEventListener("click",e=>{
  const b=e.target.closest("button"); if(!b||b.disabled||st.busy||st.mode!=="guess") return;
  if(st.kind==="iv"){
    const n=+b.dataset.n, q=st.q;
    if(n===q.n){
      b.classList.add("right"); mark(q.t.s,q.t.f,"ok",IV[n][0]); playPair();
      $("fbRead").innerHTML=`<span class="ok">${IV[n][0]}${q.dir<0?" ↓":""}</span><span class="muted">${IV[n][1]}${q.dir<0?" down":""}</span>`;
      showRule(n,q); [...$("fbAns").children].forEach(x=>x.disabled=true); st.busy=true;
      st.times.push(performance.now()-st.t0); if(st.tries===0) st.first++; score();
    }else{ b.classList.add("wrong"); b.disabled=true; st.tries++; buzz(); }
    return;
  }
  const pc=+b.dataset.pc, q=st.q;
  if(pc===q.m%12){
    b.classList.add("right"); mark(q.s,q.f,"ok",dot(pc)); play(q.m);
    $("fbRead").innerHTML=`<span class="ok">${nm(pc)}</span><span class="muted">${SNAME[q.s]} string, fret ${q.f}</span>`;
    [...$("fbAns").children].forEach(x=>x.disabled=true); done();
  }else{ b.classList.add("wrong"); b.disabled=true; st.tries++; buzz(); }
});
$("fbNeck").addEventListener("click",e=>{
  const c=e.target.closest(".fb-c"); if(!c||c.disabled||st.busy||!st.q) return;
  const s=+c.dataset.s, f=+c.dataset.f, m=OPEN[s]+f;
  if(st.mode==="guess"){ play(m); return; }                       // in Guess, clicking just plays the sound
  if(st.kind==="iv"){
    const q=st.q, key=s+"-"+f;
    if((s===q.r.s&&f===q.r.f)||st.found.has(key)){ play(m); return; }
    if(m===q.r.m+q.dir*q.n){
      st.found.add(key); mark(s,f,"ok",IV[q.n][0]); play(m);
      $("fbRead").innerHTML=`<span class="muted">${st.found.size} of ${q.total} found</span>`;
      if(st.found.size===q.total){ $("fbRead").innerHTML=`<span class="ok">All ${q.total} found</span>`; showRule(q.n,q);
        st.busy=true; st.times.push(performance.now()-st.t0); if(st.tries===0) st.first++; score(); }
    }else{
      st.tries++; buzz(); mark(s,f,"bad",ivLabel(m-q.r.m));
      setTimeout(()=>{ if(!st.found.has(key)) mark(s,f,"",""); },900);
    }
    return;
  }
  const key=s+"-"+f; if(st.found.has(key)) { play(m); return; }
  if(m%12===st.q.pc){
    st.found.add(key); mark(s,f,"ok",dot(m%12)); play(m);
    $("fbRead").innerHTML=`<span class="muted">${st.found.size} of ${st.q.total} found</span>`;
    if(st.found.size===st.q.total){ $("fbRead").innerHTML=`<span class="ok">All ${st.q.total} found</span>`; done(); }
  }else{
    st.tries++; buzz(); mark(s,f,"bad",dot(m%12));
    setTimeout(()=>{ if(!st.found.has(key)) mark(s,f,"",""); },900);
  }
});
$("fbHear").addEventListener("click",()=>{ if(st.mode!=="guess"||!st.q) return; if(st.kind==="iv") playPair(); else play(st.q.m); });
$("fbNew").addEventListener("click",()=>{ st.asked=Math.max(0,st.asked-(st.busy||!st.q?0:1)); next(); });

/* ---------- settings ---------- */
function chips(el,items,cur,on){
  el.innerHTML=""; for(const[v,t] of items){ const b=document.createElement("button"); b.type="button"; b.textContent=t; b.setAttribute("aria-pressed",v===cur); b.onclick=()=>{[...el.children].forEach(x=>x.setAttribute("aria-pressed",x===b)); on(v);}; el.appendChild(b); }
}
const ORD=["","1st","2nd","3rd","4th","5th","6th","7th","8th"];
function reset(){ audio(); st.first=0; st.asked=0; st.times=[]; st.last=null; next(); }
chips($("fbPos"),[...[1,2,3,4,5,6,7,8].map(n=>[n,ORD[n]]),[0,"Whole neck"]],st.pos,v=>{
  st.pos=v; if(v>0){st.lo=v-1;st.hi=v+4;}else{st.lo=0;st.hi=FRETS;} showRange(); reset();});
/* fret range: lowest / highest fret, 0–12, ▲▼ arrows; moving them = custom range (no position picked) */
function showRange(){ $("fbLo").textContent=st.lo; $("fbHi").textContent=st.hi; }
document.querySelectorAll("[data-fbr]").forEach(b=>b.addEventListener("click",()=>{
  const[k,d]=b.dataset.fbr.split(":"); const v=st[k]+(+d);
  if(k==="lo"&&(v<0||v>st.hi)) return; if(k==="hi"&&(v>FRETS||v<st.lo)) return;
  st[k]=v; st.pos=-1; [...$("fbPos").children].forEach(x=>x.setAttribute("aria-pressed","false")); showRange(); reset();
}));
showRange();
chips($("fbNotes"),[["nat","Naturals"],["all","All notes"]],st.notes,v=>{st.notes=v;reset();});
/* intervals: All, or groups. From All, a group click = that group only; after that, groups toggle (never none). */
function ivChips(){
  const el=$("fbIvs"); el.innerHTML="";
  const add=(t,on,fn)=>{const b=document.createElement("button"); b.type="button"; b.textContent=t; b.setAttribute("aria-pressed",on); b.onclick=()=>{fn(); ivChips(); reset();}; el.appendChild(b);};
  const all=st.ivs.size===12;
  add("All",all,()=>{st.ivs=new Set(IV_GROUPS.flatMap(g=>g[1]));});
  for(const[gi,[,ns]] of IV_GROUPS.entries()){ const t=GROUP_NAMES[st.range][gi];
    const on=!all&&ns.every(n=>st.ivs.has(n));
    add(t,on,()=>{
      if(all){ st.ivs=new Set(ns); return; }
      if(on){ const left=[...st.ivs].filter(n=>!ns.includes(n)); if(left.length) st.ivs=new Set(left); }
      else ns.forEach(n=>st.ivs.add(n));
    });
  }
}
ivChips();
chips($("fbDir"),[["up","Up"],["down","Down"],["both","Both"]],st.dir,v=>{st.dir=v;reset();});
chips($("fbRange"),[["up","Up to an octave"],["comp","9th to 14th"],["both","Both"]],st.range,v=>{st.range=v;ivChips();reset();});
/* sound on/off: mutes every note + the buzz (remembered on this device) */
function hearShown(){ $("fbHear").hidden=st.mode!=="guess"||st.mute; }
chips($("fbSound"),[["on","On"],["off","Off"]],st.mute?"off":"on",v=>{st.mute=v==="off"; localStorage.setItem("rpm.fbMute",st.mute?"1":"0"); hearShown();});
const SUB={notes:"Learn every note on the neck, frets 0–12, one position at a time.",
  iv:"Every interval has a shape on the neck. Learn the shapes, one position at a time."};
function modeLabels(){
  const w=st.kind==="iv"?"interval":"note";
  document.querySelectorAll("[data-fbm]").forEach(b=>b.textContent=(b.dataset.fbm==="guess"?"Guess the ":"Find the ")+w);
  $("fbNew").textContent="New "+w; $("fbSub").textContent=SUB[st.kind];
  $("fbNotesSet").hidden=st.kind==="iv"; $("fbIvSet").hidden=$("fbRangeSet").hidden=$("fbDirSet").hidden=st.kind!=="iv";
}
document.querySelectorAll("[data-fbk]").forEach(b=>b.addEventListener("click",()=>{
  document.querySelectorAll("[data-fbk]").forEach(x=>x.setAttribute("aria-pressed",x===b));
  st.kind=b.dataset.fbk; st.q=null; modeLabels(); reset();
}));
document.querySelectorAll("[data-fbm]").forEach(b=>b.addEventListener("click",()=>{
  document.querySelectorAll("[data-fbm]").forEach(x=>x.setAttribute("aria-pressed",x===b));
  st.mode=b.dataset.fbm; $("fbAns").hidden=st.mode!=="guess"; hearShown(); audio(); reset();
}));
hearShown();
next();
})();
