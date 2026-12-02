/* Interval Trainer · hear two notes, name the interval (m2 … P8, up or down).
   Pick which intervals can come up; after the right answer the two notes show in the chosen labels
   (ear-labels.js: first note = do). Sound: window.RPMPiano from ear-intervals.js. Notes stay within C3–C5. */
(function(){
const $=id=>document.getElementById(id), LB=window.RPMLabels, P=()=>window.RPMPiano;
const SHORT=["m2","M2","m3","M3","P4","TT","P5","m6","M6","m7","M7","P8"];
const LONG=["Minor 2nd","Major 2nd","Minor 3rd","Major 3rd","Perfect 4th","Tritone","Perfect 5th","Minor 6th","Major 6th","Minor 7th","Major 7th","Octave"];
const LO=48, HI=72, KEY="rpm.it.sel";
let sel; try{ sel=JSON.parse(localStorage.getItem(KEY)); }catch(e){}
if(!Array.isArray(sel)||!sel.length) sel=[1,2,3,4,5,6,7,8,9,10,11,12].flatMap(x=>[x,-x]);   // down = negative
sel=new Set(sel);
const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify([...sel])); }catch(e){} };

/* ---------- which intervals ---------- */
function picks(){
  [["itUp",1],["itDown",-1]].forEach(([id,sg])=>{
    $(id).innerHTML=SHORT.map((n,i)=>`<button data-n="${(i+1)*sg}" title="${LONG[i]}" aria-pressed="${sel.has((i+1)*sg)}">${n}</button>`).join(""); });
  answers();
}
function toggle(n){ if(sel.has(n)){ if(sel.size>1) sel.delete(n); } else sel.add(n); save(); picks(); reset(); }
["itUp","itDown"].forEach(id=>$(id).addEventListener("click",e=>{ const b=e.target.closest("button"); if(b) toggle(+b.dataset.n); }));
$("itQuick").addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return;
  const all=[1,2,3,4,5,6,7,8,9,10,11,12], w=b.dataset.q;
  sel=new Set(w==="up"?all:w==="down"?all.map(x=>-x):[...all,...all.map(x=>-x)]); save(); picks(); reset(); });

/* ---------- answers: every interval, only the picked ones open ---------- */
function answers(){
  [["itAnsUp",1],["itAnsDown",-1]].forEach(([id,sg])=>{
    $(id).innerHTML=SHORT.map((n,i)=>`<button data-n="${(i+1)*sg}" title="${LONG[i]}" ${q&&sel.has((i+1)*sg)?"":"disabled"}>${n}</button>`).join("");
    $(id).previousElementSibling.hidden=![...sel].some(x=>Math.sign(x)===sg);
    $(id).hidden=$(id).previousElementSibling.hidden;
  });
}

/* ---------- play ---------- */
let q=null, right=0, total=0, last=0;
/* on the flowing line (ear-roll.js): first note shows (it's do), the second is "?" until you've named it */
const roll=RPMRoll.create($("itRoll"));
const st=RPMRoll.controls($("itCtl"),{bpm:66,countIn:false,onChange:()=>{ if(q&&!roll.busy()) draw(); }});
function draw(){ const d=LB.interval(q.n,q.n<0), rt=LB.root(q.a%12,[d]), sub=st.sub;
  roll.set([{b:0,m:[q.a],html:LB.html(LB.parts("1",rt))},{b:1/sub,m:[q.b],html:LB.html(LB.parts(d,rt)),hidden:!q.done}],{sub,total:2/sub}); }
function sound(){ draw(); roll.play(st); }
function reset(){ q=null; roll.stop(); roll.set([],{total:0}); answers(); $("itNotes").hidden=true; $("itAgain").hidden=true; $("itGo").textContent="Play";
  $("itVerdict").innerHTML='<span class="muted">Press <b>Play</b> to hear two notes.</span>'; }
$("itGo").addEventListener("click",()=>{
  const pool=[...sel]; let n; do{ n=pool[Math.floor(Math.random()*pool.length)]; }while(n===last&&pool.length>1); last=n;
  const lo=Math.max(LO,LO-n), hi=Math.min(HI,HI-n), a=lo+Math.floor(Math.random()*(hi-lo+1));
  q={a,b:a+n,n,tried:false,done:false}; answers();
  $("itVerdict").innerHTML='<span class="muted">Which interval was it?</span>';
  $("itNotes").hidden=true; $("itAgain").hidden=false; $("itGo").textContent="Next"; sound();
});
$("itAgain").addEventListener("click",()=>{ if(q) sound(); });
[$("itAnsUp"),$("itAnsDown")].forEach(el=>el.addEventListener("click",e=>{
  const b=e.target.closest("button"); if(!b||!q||q.done||b.disabled) return;
  const n=+b.dataset.n, ok=n===q.n, word=x=>LONG[Math.abs(x)-1].toLowerCase()+(x>0?" up":" down");
  if(!q.tried){ q.tried=true; total++; if(ok) right++; $("itScore").innerHTML=`First try: <b>${right} / ${total}</b>`; }
  if(!ok){ b.classList.add("wrong"); b.disabled=true;
    $("itVerdict").innerHTML=`<span class="v no">Not ${word(n)}</span><span class="muted">Play it again and try another.</span>`; return; }
  q.done=true; b.classList.add("right");
  document.querySelectorAll("#itAnsUp button,#itAnsDown button").forEach(x=>{ if(x!==b) x.disabled=true; });
  $("itVerdict").innerHTML=`<span class="v ok">Correct</span><span class="v">${LONG[Math.abs(n)-1]} ${n>0?"up ↑":"down ↓"}</span>`;
  notes(); if(roll.busy()) roll.reveal(1,LB.html(LB.parts(LB.interval(q.n,q.n<0),LB.root(q.a%12,[LB.interval(q.n,q.n<0)])))); else draw();
}));
/* the two notes, in the chosen labels; first note = do */
function notes(){
  if(!q||!q.done) return;
  const d=LB.interval(q.n,q.n<0), rt=LB.root(q.a%12,[d]);
  $("itNotes").innerHTML=`<span class="lbl">The notes:</span><span class="s">${LB.html(LB.parts("1",rt))}</span><span class="arr">→</span><span class="s">${LB.html(LB.parts(d,rt))}</span>`;
  $("itNotes").hidden=false;
}
LB.mount($("itLabels")); LB.onChange(()=>{ notes(); if(q&&!roll.busy()) draw(); });
picks(); reset();
})();
