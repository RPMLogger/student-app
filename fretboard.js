/* Fretboard notes · frets 0–12, high e on top (like tab).
   Modes: Guess the note (a spot lights up, name it) · Find the note (click every spot of that note).
   Settings: Position (1st–8th or Whole neck) · Notes (Naturals / All notes, accidentals named both ways: A♯/B♭).
   Position N = 1st finger on fret N, fingers 1–4 on N..N+3, stretches 1s = N−1 and 4s = N+4 (6 frets).
   Sound: the piano samples (A2–G4), pitched to the guitar note (E2–E5). */
(function(){
const $=id=>document.getElementById(id);
const OPEN=[64,59,55,50,45,40], SNAME=["e","B","G","D","A","E"];        // string 1 (high e) .. 6 (low E)
const SHARP=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"];
const FLAT =["C","D♭","D","E♭","E","F","G♭","G","A♭","A","B♭","B"];
const NAT=new Set([0,2,4,5,7,9,11]);
const FRETS=12;
const st={mode:"guess",pos:1,lo:0,hi:5,notes:"nat",q:null,found:new Set(),tries:0,first:0,asked:0,t0:0,times:[],busy:false,last:null};

const nm=pc=>NAT.has(pc)?SHARP[pc]:SHARP[pc]+"/"+FLAT[pc];             // A♯/B♭ = one note, both names
const dot=pc=>NAT.has(pc)?SHARP[pc]:`<span class="two">${SHARP[pc]}<br>${FLAT[pc]}</span>`; // on the neck: stacked
const range=()=>[st.lo,st.hi];                                  // lowest..highest fret (a position fills it in)
const inRange=f=>{const[a,b]=range();return f>=a&&f<=b;};
const spots=()=>{const r=[];for(let s=0;s<6;s++)for(let f=0;f<=FRETS;f++) if(inRange(f)) r.push({s,f,m:OPEN[s]+f});return r;};
const pool=()=>st.notes==="nat"?[...NAT]:[...Array(12).keys()];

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
async function play(m){
  await load(); const t=ctx.currentTime+0.02;
  let src=Math.min(Math.max(m,S_LO),S_HI); while(!smp[src]&&src>S_LO) src--;
  if(!smp[src]) return;
  const s=ctx.createBufferSource(), g=ctx.createGain();
  s.buffer=smp[src]; s.playbackRate.value=Math.pow(2,(m-src)/12);
  g.gain.setValueAtTime(0.8,t); g.gain.setTargetAtTime(0,t+1.1,0.12);
  s.connect(g).connect(out); s.start(t); s.stop(t+1.8);
}
function buzz(){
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
      if(!inRange(f)){c.classList.add("off"); c.disabled=true; c.tabIndex=-1;}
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
function mark(s,f,cls,text){ const c=cell(s,f); if(!c) return; c.classList.remove("q","ok","bad"); if(cls) c.classList.add(cls); c.querySelector("i").innerHTML=text||""; }

/* ---------- score ---------- */
function score(){
  const avg=st.times.length?(st.times.reduce((x,y)=>x+y,0)/st.times.length/1000).toFixed(1)+" s":"–";
  $("fbScore").innerHTML=`First try: <b>${st.first} / ${st.asked}</b> · Avg time: <b>${avg}</b>`;
}

/* ---------- questions ---------- */
function next(){
  st.busy=false; st.tries=0; st.found=new Set(); drawNeck(); $("fbRead").innerHTML="";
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
function answers(){
  const el=$("fbAns"); el.innerHTML=""; el.style.setProperty("--n",st.notes==="nat"?7:12);
  for(const pc of pool()){ const b=document.createElement("button"); b.type="button"; b.textContent=nm(pc); b.dataset.pc=pc; el.appendChild(b); }
}
function done(){
  st.busy=true; st.times.push(performance.now()-st.t0); if(st.tries===0) st.first++; score();
  setTimeout(()=>{ if(st.busy) next(); },st.mode==="guess"?1100:1600);
}

$("fbAns").addEventListener("click",e=>{
  const b=e.target.closest("button"); if(!b||b.disabled||st.busy||st.mode!=="guess") return;
  const pc=+b.dataset.pc, q=st.q;
  if(pc===q.m%12){
    b.classList.add("right"); mark(q.s,q.f,"ok",dot(pc)); play(q.m);
    $("fbRead").innerHTML=`<span class="ok">${nm(pc)}</span><span class="muted">${SNAME[q.s]} string, fret ${q.f}</span>`;
    [...$("fbAns").children].forEach(x=>x.disabled=true); done();
  }else{ b.classList.add("wrong"); b.disabled=true; st.tries++; buzz(); }
});
$("fbNeck").addEventListener("click",e=>{
  const c=e.target.closest(".fb-c"); if(!c||c.disabled||st.busy) return;
  const s=+c.dataset.s, f=+c.dataset.f, m=OPEN[s]+f;
  if(st.mode==="guess"){ play(m); return; }                       // in Guess, clicking just plays the sound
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
$("fbHear").addEventListener("click",()=>{ if(st.mode==="guess"&&st.q) play(st.q.m); });
$("fbNew").addEventListener("click",()=>{ st.asked=Math.max(0,st.asked-(st.busy?0:1)); next(); });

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
document.querySelectorAll("[data-fbm]").forEach(b=>b.addEventListener("click",()=>{
  document.querySelectorAll("[data-fbm]").forEach(x=>x.setAttribute("aria-pressed",x===b));
  st.mode=b.dataset.fbm; $("fbAns").hidden=$("fbHear").hidden=st.mode!=="guess"; audio(); reset();
}));
next();
})();
