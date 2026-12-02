/* Scale degrees · a singing exercise.
   Pick the last note (re…do'). The app plays do + each degree in turn, up to that note, then back down:
     do re, do mi, do fa … do LAST, … do mi, do re, do.
   Two ways:  Sing along = both notes play, you sing with them.
              Sing first = do plays, then a silent beat for YOU to sing the note, then the note plays to check you.
   Sound: real piano samples (Fluid R3 GM, CC BY 3.0) shared with the Mode Ear Trainer; synth fallback. */
(function(){
const $=id=>document.getElementById(id);
const SYL=["do","re","mi","fa","so","la","ti","do"];
const STEPS=[0,2,4,5,7,9,11,12];                       // major scale
const NAMES=["C","D♭","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];
const FILES=["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"];
const SAMPLE_DIR="samples/piano/", LOW=45, HIGH=67;   // A2..G4

/* dir "up":   home = low do (0),  pairs low do + re, mi … up to LAST, then back down.
   dir "down": home = high do (7), pairs high do + ti, la … down to LAST, then back up. */
let dir="up", last=5, mode="along";
/* labels (Syllables · Numbers · Letters, ear-labels.js). The key is picked before Start so letters show at rest. */
const DEG=["1","2","3","4","5","6","7","8"], LB=window.RPMLabels;
let lastRoot=-1, rt=null, fresh=false;
function newRoot(){ let r; do{ r=45+Math.floor(Math.random()*11); }while(r===lastRoot); lastRoot=r;   // A2..G3, never the same key twice
  rt=LB.root(r%12,DEG); rt.midi=r; fresh=true; }
newRoot();
const P=i=>LB.parts(DEG[i],rt,SYL[i]);
const lab=i=>LB.html(P(i));                       // last = index into SYL (5 = la)
const home=()=>dir==="up"?0:7;
const inRange=i=>dir==="up"?i<=last:i>=last;

/* ---------- direction ---------- */
const dirRow=document.createElement("div");
dirRow.innerHTML=`<div class="label" style="margin-bottom:8px">Direction</div>
  <div class="deg-pick" id="scDir" style="grid-template-columns:1fr 1fr">
    <button data-d="up" aria-pressed="true">Up from do<small>do re, do mi, do fa …</small></button>
    <button data-d="down" aria-pressed="false">Down from high do<small>do ti, do la, do so …</small></button>
  </div>`;
$("scLast").parentElement.before(dirRow);
$("scDir").addEventListener("click",e=>{const b=e.target.closest("button"); if(!b) return;
  dir=b.dataset.d; last=dir==="up"?5:4;                    // defaults: up → la, down → so
  $("scDir").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b)); stop(); picks(); strip(); });

/* ---------- pick the last note ---------- */
const pick=$("scLast");
function picks(){
  const idx=dir==="up"?[1,2,3,4,5,6,7]:[6,5,4,3,2,1,0];
  pick.innerHTML=idx.map(i=>`<button data-i="${i}" aria-pressed="${i===last}">${lab(i)}${i===7?"<small>high</small>":i===0?"<small>low</small>":""}</button>`).join("");
}
picks();
pick.addEventListener("click",e=>{const b=e.target.closest("button"); if(!b) return;
  last=+b.dataset.i; pick.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b)); stop(); strip(); });

/* ---------- mode ---------- */
const modeRow=document.createElement("div");
modeRow.innerHTML=`<div class="label" style="margin-bottom:8px">How</div>
  <div class="deg-pick" id="scMode" style="grid-template-columns:1fr 1fr">
    <button data-m="along" aria-pressed="true">Sing along<small>both notes play</small></button>
    <button data-m="first" aria-pressed="false">Sing first<small>you sing, then it plays</small></button>
  </div>`;
pick.parentElement.after(modeRow);
$("scMode").addEventListener("click",e=>{const b=e.target.closest("button"); if(!b) return;
  mode=b.dataset.m; $("scMode").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b)); stop(); });

const bpm=$("scBpm"); bpm.addEventListener("input",()=>{$("scBpmV").textContent=bpm.value+" bpm"});

/* ---------- strip ---------- */
function strip(on){
  $("scStrip").innerHTML=SYL.map((s,i)=>`<div class="${inRange(i)?"":"off"}${i===on?" on":""}${i===last&&i===on?" tg":""}">${lab(i)}</div>`).join("");
}
strip();

/* ---------- sound ---------- */
let ctx=null,out=null,loading=null; const samples={},cache={};
function audio(){
  if(!ctx){
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    out=ctx.createGain(); out.gain.value=0.9;
    const verb=ctx.createConvolver(), wet=ctx.createGain(); wet.gain.value=0.22;
    const len=Math.floor(ctx.sampleRate*1.8), ir=ctx.createBuffer(2,len,ctx.sampleRate);
    for(let c=0;c<2;c++){const d=ir.getChannelData(c); for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3);}
    verb.buffer=ir; out.connect(ctx.destination); out.connect(verb).connect(wet).connect(ctx.destination);
  }
  ctx.resume(); return ctx;
}
function load(){
  audio();
  if(!loading){
    const jobs=[];
    for(let m=LOW;m<=HIGH;m++){
      jobs.push(fetch(SAMPLE_DIR+FILES[m%12]+(Math.floor(m/12)-1)+".mp3").then(r=>r.ok?r.arrayBuffer():null)
        .then(b=>b&&new Promise((res,rej)=>ctx.decodeAudioData(b,res,rej))).then(buf=>{if(buf) samples[m]=buf;}).catch(()=>{}));
    }
    loading=Promise.race([Promise.all(jobs),new Promise(r=>setTimeout(r,5000))]);
  }
  return loading;
}
function pluck(midi){
  if(cache[midi]) return cache[midi];
  const sr=ctx.sampleRate,f=440*Math.pow(2,(midi-69)/12),len=Math.floor(sr*1.6),buf=ctx.createBuffer(1,len,sr),d=buf.getChannelData(0),N=Math.round(sr/f);
  const ring=new Float32Array(N); for(let i=0;i<N;i++) ring[i]=Math.random()*2-1;
  let p=0; for(let i=0;i<len;i++){const n=(p+1)%N,v=(ring[p]+ring[n])*0.498; d[i]=ring[p]; ring[p]=v; p=n;}
  return cache[midi]=buf;
}
const live=[];
function play(midi,t){
  const s=ctx.createBufferSource(),real=samples[midi]; s.buffer=real||pluck(midi);
  const g=ctx.createGain(); g.gain.setValueAtTime(real?0.8:0.5,t); g.gain.setTargetAtTime(0,t+1.2,0.12);
  s.connect(g).connect(out); s.start(t); s.stop(t+2); live.push({s,g});
}

/* ---------- sequence ---------- */
function build(){
  const h=home(), seq=[], pair=k=>{ seq.push({i:h}); if(mode==="first") seq.push({i:k,sing:true}); seq.push({i:k}); seq.push({gap:true}); };
  if(dir==="up"){ for(let k=1;k<=last;k++) pair(k); for(let k=last-1;k>=1;k--) pair(k); }
  else          { for(let k=6;k>=last;k--) pair(k); for(let k=last+1;k<=6;k++) pair(k); }
  seq.push({i:h});
  return seq;
}
let timer=0,raf=0,events=[],busy=false;
const go=$("scGo"), big=$("scSyl").parentElement;
function show(e){
  if(e.gap){ big.className="sc-big rest"; return; }
  $("scSyl").innerHTML=lab(e.i); $("scNum").textContent="";
  big.className="sc-big"+(e.sing?" target":e.i===home()?" home":e.i===last?" target":"");
  if(e.sing){ $("scNum").textContent="sing!"; }
  strip(e.i);
}
async function start(){
  if(!loading){ go.textContent="Loading sounds…"; go.disabled=true; await load(); go.disabled=false; }
  audio(); stop(true);
  if(!fresh) newRoot(); fresh=false; const r=rt.midi; picks(); strip();
  $("scKey").innerHTML=`Major scale in <b>${rt.name}</b> · ${dir==="up"?"up":"down"} to <b>${LB.inline(P(last))}</b>`;
  const seq=build(); let idx=0, next=ctx.currentTime+0.15; busy=true; go.textContent="Stop"; go.classList.add("stop");
  const sched=()=>{
    const beat=60/+bpm.value;
    while(next<ctx.currentTime+0.12){
      if(idx>=seq.length){ events.push({t:next,end:true}); clearInterval(timer); return; }
      const e=seq[idx++];
      if(!e.gap && !e.sing) play(r+STEPS[e.i],next);
      events.push({t:next,e}); next+=e.gap?beat*0.5:beat;
    }
  };
  const draw=()=>{
    while(events.length&&events[0].t<=ctx.currentTime){
      const x=events.shift();
      if(x.end){ finish(); return; }
      show(x.e);
    }
    raf=requestAnimationFrame(draw);
  };
  timer=setInterval(sched,25); sched(); raf=requestAnimationFrame(draw);
}
function finish(){ clearInterval(timer); cancelAnimationFrame(raf); events=[]; busy=false; strip(); big.className="sc-big rest"; go.textContent="Next key"; go.classList.remove("stop"); }
function stop(silent){
  clearInterval(timer); cancelAnimationFrame(raf); events=[]; busy=false;
  if(ctx) live.splice(0).forEach(({s,g})=>{ try{ g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0,ctx.currentTime,0.03); s.stop(ctx.currentTime+0.2);}catch(_){} });
  if(silent) return;
  strip(); $("scSyl").innerHTML=lab(home()); $("scNum").textContent=""; big.className="sc-big";
  $("scKey").innerHTML=`Press <b>Start</b> to begin`+(LB.has("let")?` · key of <b>${rt.name}</b>`:""); go.textContent="Start"; go.classList.remove("stop");
}
window.scSTOP=stop; window.scBUILD=()=>build().map(e=>e.gap?"|":(e.sing?"(sing "+SYL[e.i]+")":SYL[e.i]+(e.i===7?"'":""))).join(" ");
go.addEventListener("click",()=>busy?stop():start());
LB.mount($("scLabels")); LB.onChange(()=>{ picks(); if(!busy) stop(); });
stop();
document.querySelector(".nav").addEventListener("click",()=>stop());
})();
