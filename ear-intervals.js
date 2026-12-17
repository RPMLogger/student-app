/* Interval checker · pick two notes on a keyboard (C3–C5), see how many half steps apart they are,
   low to high or high to low. Quiz: two note names, pick the number of half steps.
   Sound: the same piano samples as Scale degrees (A2–G4); notes above G4 reuse G4, pitched up. */
(function(){
const $=id=>document.getElementById(id);
const LO=48, HI=72;                                            // C3 .. C5
const SHARP=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"];
const FLAT =["C","D♭","D","E♭","E","F","G♭","G","A♭","A","B♭","B"];
const IV=["Unison","Minor 2nd","Major 2nd","Minor 3rd","Major 3rd","Perfect 4th","Tritone","Perfect 5th","Minor 6th","Major 6th","Minor 7th","Major 7th","Octave",
          "Minor 9th","Major 9th","Minor 10th","Major 10th","Perfect 11th","Augmented 11th","Perfect 12th","Minor 13th","Major 13th","Minor 14th","Major 14th","Two octaves"];
const BLACK=new Set([1,3,6,8,10]);
const oct=m=>Math.floor(m/12)-1;
const name=(m,down)=>(down?FLAT:SHARP)[m%12]+"<sub>"+oct(m)+"</sub>";

/* ---------- sound ---------- */
const FILES=["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"], S_LO=45, S_HI=67;
let ctx=null,out=null,loading=null; const samples={};
function audio(){
  if(!ctx){ ctx=new (window.AudioContext||window.webkitAudioContext)(); out=ctx.createGain(); out.gain.value=0.9; out.connect(ctx.destination); }
  ctx.resume(); return ctx;
}
function load(){
  audio();
  if(!loading){
    const jobs=[];
    for(let m=S_LO;m<=S_HI;m++) jobs.push(fetch("samples/piano/"+FILES[m%12]+oct(m)+".mp3").then(r=>r.ok?r.arrayBuffer():null)
      .then(b=>b&&new Promise((res,rej)=>ctx.decodeAudioData(b,res,rej))).then(buf=>{if(buf) samples[m]=buf;}).catch(()=>{}));
    loading=Promise.race([Promise.all(jobs),new Promise(r=>setTimeout(r,5000))]);
  }
  return loading;
}
function play(m,t,vol,dur){                                    // vol (default 1) and dur (default 1.3 s) for softer, shorter backing chords
  const v=vol==null?1:vol, d=dur==null?1.3:dur; let src=Math.max(m,S_LO); while(!samples[src]&&src>S_LO) src--;   // nearest sample at or below, pitched up (below the lowest: it, pitched down)
  const s=ctx.createBufferSource(), g=ctx.createGain();
  if(samples[src]){ s.buffer=samples[src]; s.playbackRate.value=Math.pow(2,(m-src)/12); }
  else{ const o=ctx.createOscillator(); o.frequency.value=440*Math.pow(2,(m-69)/12); o.connect(g); o.start(t); o.stop(t+1.4); g.gain.setValueAtTime(0.2,t); g.gain.setTargetAtTime(0,t+0.8,0.15); g.connect(out); return; }
  g.gain.setValueAtTime(0.8*v,t); g.gain.setTargetAtTime(0,t+d,d<1.3?0.05:0.12);
  s.connect(g).connect(out); s.start(t); s.stop(t+d+0.7);
}
window.RPMPiano={load,audio,play,ctx:()=>ctx};                 // shared with the Chords exercise
async function playPair(a,b){ await load(); audio(); const t=ctx.currentTime+0.05; play(a,t); play(b,t+0.8); }

/* ---------- keyboard ---------- */
function keyboard(el,onPick){
  const whites=[]; for(let m=LO;m<=HI;m++) if(!BLACK.has(m%12)) whites.push(m);
  const W=100/whites.length;
  let html=whites.map(m=>`<div class="k w" data-m="${m}"><span class="cnt"></span><span>${m%12===0?"C"+oct(m):""}</span></div>`).join("");
  for(let m=LO;m<=HI;m++) if(BLACK.has(m%12)){
    const left=(whites.indexOf(m-1)+1)*W - W*0.32;
    html+=`<div class="k b" data-m="${m}" style="left:${left}%;width:${W*0.64}%"><span class="cnt"></span></div>`;
  }
  el.innerHTML=html;
  if(onPick) el.addEventListener("click",e=>{const k=e.target.closest(".k"); if(k) onPick(+k.dataset.m);});
}
function mark(el,a,b){                                          // a = first note, b = second; counts from a
  el.querySelectorAll(".k").forEach(k=>{
    const m=+k.dataset.m, lo=Math.min(a,b??a), hi=Math.max(a,b??a);
    k.classList.toggle("sel",m===a||m===b);
    k.classList.toggle("btw",b!=null&&m>lo&&m<hi);
    k.querySelector(".cnt").textContent=(b!=null&&m!==a&&m>=lo&&m<=hi)?Math.abs(m-a):"";
  });
}
/* the two notes in the chosen labels (ear-labels.js): first note = do, letters spelled by the interval */
const LB=window.RPMLabels;
function note(m,d,rt){ return LB.html(LB.parts(d,rt),{oct:LB.octave(m,d,rt)}); }
function firstOnly(a){ const rt=LB.root(a%12,[]); return note(a,"1",rt); }
function readout(a,b){
  const n=Math.abs(b-a), down=b<a;
  const dir=n===0?"same note":down?"high to low ↓":"low to high ↑";
  const d=LB.interval(n,down), rt=LB.root(a%12,[d]);
  return `<span class="notes">${note(a,"1",rt)} → ${note(b,d,rt)}</span><span class="hs">${n} half step${n===1?"":"s"}</span><span class="nm">${IV[n]} · ${dir}</span>`;
}

/* ---------- checker ---------- */
let a=null,b=null;
function ivShow(){ if(a===null) return;
  $("ivRead").innerHTML=b===null?`<span class="notes">${firstOnly(a)} → ?</span><span class="muted">Now click the second note.</span>`:readout(a,b); }
keyboard($("ivKb"),m=>{
  if(a===null||b!==null){ a=m; b=null; } else b=m;
  mark($("ivKb"),a,b); ivShow();
  $("ivPlay").disabled=b===null;                                // sound only on Play: this tab is about counting
});
$("ivPlay").addEventListener("click",()=>{ if(a!==null&&b!==null) playPair(a,b); });
$("ivClear").addEventListener("click",()=>{ a=b=null; mark($("ivKb"),-1,null); $("ivPlay").disabled=true;
  $("ivRead").innerHTML='<span class="muted">Click a note on the keyboard, then a second note.</span>'; });

/* ---------- quiz ---------- */
keyboard($("qzKb"));
const ans=$("qzAns");
ans.innerHTML=Array.from({length:12},(_,i)=>`<button data-n="${i+1}" disabled>${i+1}</button>`).join("");
let q=null,right=0,total=0;
$("qzNew").addEventListener("click",()=>{
  const n=1+Math.floor(Math.random()*12), down=Math.random()<.5;
  let x; do{ x=LO+Math.floor(Math.random()*(HI-LO+1)); }while(down? x-n<LO : x+n>HI);
  q={a:x,b:down?x-n:x+n,n,down,answered:false};
  $("qzQ").innerHTML=`${name(q.a,down)} → ${name(q.b,down)} <span class="muted" style="font-size:16px;font-weight:600">${down?"high to low ↓":"low to high ↑"}</span>`;
  ans.querySelectorAll("button").forEach(x=>{x.disabled=false;x.className="";});
  $("qzRead").innerHTML=""; $("qzKb").hidden=true; $("qzHear").disabled=false; $("qzNew").textContent="Next";
});
ans.addEventListener("click",e=>{
  const btn=e.target.closest("button"); if(!btn||!q||btn.disabled) return;
  const ok=+btn.dataset.n===q.n;
  if(!q.answered){ q.answered=true; total++; if(ok) right++; $("qzScore").innerHTML=`First try: <b>${right} / ${total}</b>`; }
  if(ok){
    btn.classList.add("right"); ans.querySelectorAll("button").forEach(x=>{ if(x!==btn) x.disabled=true; });
    q.done=true; $("qzRead").innerHTML=`<span class="ok">Correct</span>`+readout(q.a,q.b);
    mark($("qzKb"),q.a,q.b); $("qzKb").hidden=false;
  }else{
    btn.classList.add("wrong"); btn.disabled=true;
    $("qzRead").innerHTML=`<span class="no">Not ${btn.dataset.n}</span><span class="muted">Count again, one key at a time. Try another number.</span>`;
  }
});
$("qzHear").addEventListener("click",()=>{ if(q) playPair(q.a,q.b); });

LB.mount($("ivLabels"));
LB.onChange(()=>{ ivShow(); if(q&&q.done) $("qzRead").innerHTML=`<span class="ok">Correct</span>`+readout(q.a,q.b); });

/* ---------- Checker / Quiz switch ---------- */
document.querySelector(".iv-modes").addEventListener("click",e=>{
  const btn=e.target.closest("button"); if(!btn) return;
  document.querySelectorAll(".iv-modes button").forEach(x=>x.setAttribute("aria-pressed",x===btn));
  $("ivCheck").hidden=btn.dataset.ivm!=="check"; $("ivQuiz").hidden=btn.dataset.ivm!=="quiz";
});
})();
