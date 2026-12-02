/* Scale degrees · a singing exercise, on the flowing line (ear-roll.js).
   Pick the last note (re…do'). The app plays do + each degree in turn, up to that note, then back down:
     do re, do mi, do fa … do LAST, … do mi, do re, do.  One note's rest after each pair.
   Two ways:  Sing along = both notes play, you sing with them.
              Sing first = do plays, then a silent "sing" slot for YOU, then the note plays to check you.
   Direction: up from low do, or down from high do. Sound: window.RPMPiano. Labels: window.RPMLabels. */
(function(){
const $=id=>document.getElementById(id), LB=window.RPMLabels;
const SYL=["do","re","mi","fa","so","la","ti","do"], DEG=["1","2","3","4","5","6","7","8"];
const STEPS=[0,2,4,5,7,9,11,12];                                // major scale
let dir="up", last=5, mode="along";                              // last = index into SYL (5 = la)
const home=()=>dir==="up"?0:7, inRange=i=>dir==="up"?i<=last:i>=last;
let lastRoot=-1, rt=null, fresh=false;
function newRoot(){ let r; do{ r=45+Math.floor(Math.random()*11); }while(r===lastRoot); lastRoot=r;   // A2..G3, never the same key twice
  rt=LB.root(r%12,DEG); rt.midi=r; fresh=true; }
newRoot();
const lab=i=>LB.html(LB.parts(DEG[i],rt,SYL[i]));
const roll=RPMRoll.create($("scRoll"));
const st=RPMRoll.controls($("scCtl"),{bpm:80,onChange:k=>{ if(k==="sub"&&!roll.busy()) stop(); }});

/* ---------- direction ---------- */
const dirRow=document.createElement("div");
dirRow.innerHTML=`<div class="label" style="margin-bottom:8px">Direction</div>
  <div class="deg-pick" id="scDir" style="grid-template-columns:1fr 1fr">
    <button data-d="up" aria-pressed="true">Up from do<small>do re, do mi, do fa …</small></button>
    <button data-d="down" aria-pressed="false">Down from high do<small>do ti, do la, do so …</small></button>
  </div>`;
$("scLast").parentElement.before(dirRow);
$("scDir").addEventListener("click",e=>{const b=e.target.closest("button"); if(!b) return;
  dir=b.dataset.d; last=dir==="up"?5:4;                         // defaults: up → la, down → so
  $("scDir").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b)); picks(); stop(); });

/* ---------- pick the last note ---------- */
const pick=$("scLast");
function picks(){
  const idx=dir==="up"?[1,2,3,4,5,6,7]:[6,5,4,3,2,1,0];
  pick.innerHTML=idx.map(i=>`<button data-i="${i}" aria-pressed="${i===last}">${lab(i)}${i===7?"<small>high</small>":i===0?"<small>low</small>":""}</button>`).join("");
}
picks();
pick.addEventListener("click",e=>{const b=e.target.closest("button"); if(!b) return; last=+b.dataset.i; picks(); stop(); });

/* ---------- sing along / sing first ---------- */
const modeRow=document.createElement("div");
modeRow.innerHTML=`<div class="label" style="margin-bottom:8px">How</div>
  <div class="deg-pick" id="scMode" style="grid-template-columns:1fr 1fr">
    <button data-m="along" aria-pressed="true">Sing along<small>both notes play</small></button>
    <button data-m="first" aria-pressed="false">Sing first<small>you sing, then it plays</small></button>
  </div>`;
pick.parentElement.after(modeRow);
$("scMode").addEventListener("click",e=>{const b=e.target.closest("button"); if(!b) return;
  mode=b.dataset.m; $("scMode").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b)); stop(); });

/* ---------- the pairs, on the line ---------- */
function build(){
  const h=home(), seq=[], pair=k=>{ seq.push(h); if(mode==="first") seq.push({sing:k}); seq.push(k); seq.push(null); };
  if(dir==="up"){ for(let k=1;k<=last;k++) pair(k); for(let k=last-1;k>=1;k--) pair(k); }
  else          { for(let k=6;k>=last;k--) pair(k); for(let k=last+1;k<=6;k++) pair(k); }
  seq.push(h);
  return seq;
}
function layout(){
  const sub=st.sub, items=[], rests=[]; let b=0, g=0;
  build().forEach(e=>{
    if(e===null){ rests.push(b); b+=1/sub; g++; return; }
    if(typeof e==="object") items.push({b,m:[rt.midi+STEPS[e.sing]],html:"sing",cls:"sing",silent:true,g});
    else items.push({b,m:[rt.midi+STEPS[e]],html:lab(e),cls:e===home()?"home":e===last?"char":"",g});
    b+=1/sub; });
  roll.set(items,{sub,total:b,rests});
}
function stop(){
  roll.stop(); fresh=true; layout();
  $("scKey").innerHTML=`Press <b>Start</b> to begin`+(LB.has("let")?` · key of <b>${rt.name}</b>`:"");
  $("scGo").textContent="Start"; $("scGo").classList.remove("stop");
}
function start(){
  if(!fresh) newRoot(); fresh=false; picks(); layout();
  $("scKey").innerHTML=`Major scale in <b>${rt.name}</b> · ${dir==="up"?"up":"down"} to <b>${LB.inline(LB.parts(DEG[last],rt,SYL[last]))}</b>`;
  $("scGo").textContent="Stop"; $("scGo").classList.add("stop");
  roll.play(st,{onEnd:()=>{ $("scGo").textContent="Next key"; $("scGo").classList.remove("stop"); }});
}
window.scSTOP=()=>{ if(roll.busy()) stop(); };
$("scGo").addEventListener("click",()=>roll.busy()?stop():start());
document.querySelector('[data-ex="exScales"]').addEventListener("click",()=>requestAnimationFrame(()=>{ if(!roll.busy()) stop(); }));
LB.mount($("scLabels")); LB.onChange(()=>{ picks(); if(!roll.busy()) stop(); });
stop();
})();
