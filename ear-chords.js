/* Chords · hear a chord, name its kind and position, then sing it from the bottom up.
   Kinds: major, minor, diminished, augmented, sus2, sus4.  Positions: root, 1st, 2nd inversion.
   Grading is by SOUND: an answer counts if it makes exactly the notes that were played
   (e.g. sus2 1st inversion = sus4 2nd inversion; augmented sounds the same in every position).
   Sound: window.RPMPiano from ear-intervals.js. */
(function(){
const P=()=>window.RPMPiano, LB=window.RPMLabels;
const TRIADS={
  maj :{n:"Major",      iv:[0,4,7], syl:["do","mi","so"]},
  min :{n:"Minor",      iv:[0,3,7], syl:["do","me","so"]},
  dim :{n:"Diminished", iv:[0,3,6], syl:["do","me","se"]},
  aug :{n:"Augmented",  iv:[0,4,8], syl:["do","mi","si"]},
  sus2:{n:"Sus2",       iv:[0,2,7], syl:["do","re","so"]},
  sus4:{n:"Sus4",       iv:[0,5,7], syl:["do","fa","so"]}
};
const SEVENTHS={
  /* the user's list, in the user's order */
  maj7 :{n:"Maj7",    iv:[0,4,7,11], syl:["do","mi","so","ti"]},
  six  :{n:"6",       iv:[0,4,7,9],  syl:["do","mi","so","la"]},
  dom7 :{n:"7",       iv:[0,4,7,10], syl:["do","mi","so","te"]},
  mMaj7:{n:"MinMaj7", iv:[0,3,7,11], syl:["do","me","so","ti"]},
  min7 :{n:"Min7",    iv:[0,3,7,10], syl:["do","me","so","te"]},
  min6 :{n:"Min6",    iv:[0,3,7,9],  syl:["do","me","so","la"]},
  dimM7:{n:"DimMaj7", iv:[0,3,6,11], syl:["do","me","se","ti"]},
  m7b5 :{n:"Min7♭5",  iv:[0,3,6,10], syl:["do","me","se","te"]},
  dim7 :{n:"Dim7",    iv:[0,3,6,9],  syl:["do","me","se","la"]},
  augM7:{n:"Maj7♯5",  iv:[0,4,8,11], syl:["do","mi","si","ti"]},
  M7b5 :{n:"Maj7♭5",  iv:[0,4,6,11], syl:["do","mi","se","ti"]},
  aug7 :{n:"7♯5",     iv:[0,4,8,10], syl:["do","mi","si","te"]},
  d7b5 :{n:"7♭5",     iv:[0,4,6,10], syl:["do","mi","se","te"]},
  d7s4 :{n:"7sus4",   iv:[0,5,7,10], syl:["do","fa","so","te"]}
};
const HOW={block:"Block (together)",broken:"Broken (one at a time)",both:"Both"};
makeChords("ch",TRIADS,["Root position","1st inversion","2nd inversion"],["maj","min"]);
makeChords("s7",SEVENTHS,["Root position","1st inversion","2nd inversion","3rd inversion"],["maj7","dom7","min7"]);

function makeChords(pre,KINDS,INVS,startKinds){
const $=id=>document.getElementById(pre+id.slice(2));          // "chGo" → pre+"Go"
let kinds=new Set(startKinds), invs=new Set([0]), how="both";
const voice=(k,inv)=>voiceOf(KINDS,k,inv), sig=(k,inv)=>voice(k,inv).iv.join(",");

/* voicing: inversion k moves the lowest k notes up an octave; returns intervals from the bass + syllables */
function voiceOf(KINDS,k,inv){
  let t=KINDS[k].iv.slice(), s=KINDS[k].syl.slice();
  for(let i=0;i<inv;i++){ t.push(t.shift()+12); s.push(s.shift()+"'"); }
  const b=t[0]; return {iv:t.map(x=>x-b), syl:s};
}

/* ---------- settings chips ---------- */
function chips(el,items,isOn,toggle){
  el.innerHTML=items.map(([v,l])=>`<button data-v="${v}" aria-pressed="${isOn(v)}">${l}</button>`).join("");
  el.addEventListener("click",e=>{const b=e.target.closest("button"); if(!b) return; toggle(b.dataset.v);
    el.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",isOn(x.dataset.v))); reset(); });
}
chips($("chKinds"),Object.entries(KINDS).map(([k,v])=>[k,v.n]),k=>kinds.has(k),k=>{ if(kinds.has(k)){ if(kinds.size>1) kinds.delete(k);} else kinds.add(k); });
chips($("chInvs"),INVS.map((n,i)=>[String(i),n]),i=>invs.has(+i),i=>{ i=+i; if(invs.has(i)){ if(invs.size>1) invs.delete(i);} else invs.add(i); });
chips($("chHow"),Object.entries(HOW),v=>how===v,v=>{ how=v; });

/* ---------- score ---------- */
let sk=[0,0], si=[0,0];
function score(){ $("chScore").innerHTML=`First try · chord: <b>${sk[0]} / ${sk[1]}</b>`+(invs.size>1?` · position: <b>${si[0]} / ${si[1]}</b>`:""); }
score();

/* ---------- play, on the flowing line (ear-roll.js) ----------
   Broken = one note per slot, bottom up. Block = all notes in one slot. Both = broken, a rest, then block.
   Notes show as "?" until you've named the chord; then their labels appear. */
let q=null, redraw=null, labs=null;
const roll=RPMRoll.create($("chRoll"));
const st=RPMRoll.controls($("chCtl"),{bpm:108,countIn:false,onChange:()=>{ if(q&&!roll.busy()) draw(how); }});
LB.mount($("chLabels")); LB.onChange(()=>{ if(redraw&&!$("chSing").hidden) redraw(); if(q&&!roll.busy()) draw(how); });
function draw(mode){
  const sub=st.sub, items=[], rests=[]; let b=0; const hid=!labs, L=labs||[];
  if(mode!=="block"){ q.notes.forEach((m,i)=>{ items.push({b,m:[m],html:L[i]||"",hidden:hid,g:0}); b+=1/sub; }); }
  if(mode==="both"){ rests.push(b); b+=1/sub; }
  if(mode!=="broken"){ items.push({b,m:q.notes.slice(),html:`<span class="roll-stack">${L.slice().reverse().join("")}</span>`,hidden:hid,g:1}); b+=1/sub; }
  roll.set(items,{sub,total:b,rests});
}
function sound(mode){ draw(mode); roll.play(st); }
function reset(){ q=null; redraw=null; labs=null; roll.stop(); roll.set([],{total:0}); $("chAnsK").innerHTML=""; $("chAnsI").innerHTML=""; $("chSing").hidden=true;
  $("chAgain").hidden=true; $("chSingBtn").hidden=true; $("chGo").textContent="Play";
  $("chVerdict").innerHTML='<span class="muted">Press <b>Play</b> to hear a chord.</span>'; score(); }

$("chGo").addEventListener("click",()=>{
  const ks=[...kinds], is=[...invs];
  const k=ks[Math.floor(Math.random()*ks.length)], inv=is[Math.floor(Math.random()*is.length)];
  const v=voice(k,inv), bass=45+Math.floor(Math.random()*11);          // bass A2..G3, top stays ≤ F#4
  q={k,inv,v,notes:v.iv.map(x=>bass+x),sig:v.iv.join(","),kDone:false,iDone:false,kTried:false,iTried:false}; labs=null;
  $("chAnsK").innerHTML=ks.map(x=>`<button data-k="${x}">${KINDS[x].n}</button>`).join("");
  $("chAnsI").innerHTML=is.length>1?is.map(i=>`<button data-i="${i}" disabled>${INVS[i]}</button>`).join(""):"";
  $("chVerdict").innerHTML='<span class="muted">Which chord was it?</span>';
  $("chSing").hidden=true; $("chSingBtn").hidden=true; $("chAgain").hidden=false; $("chGo").textContent="Next";
  sound(how);
});
$("chAgain").addEventListener("click",()=>{ if(q) sound(how); });

/* ---------- answers ---------- */
let okInvs=[];
$("chAnsK").addEventListener("click",e=>{
  const b=e.target.closest("button"); if(!b||!q||q.kDone||b.disabled) return;
  const k=b.dataset.k; okInvs=[...invs].filter(i=>sig(k,i)===q.sig);
  const ok=okInvs.length>0;
  if(!q.kTried){ q.kTried=true; sk[1]++; if(ok) sk[0]++; }
  if(!ok){ b.classList.add("wrong"); b.disabled=true; $("chVerdict").innerHTML=`<span class="v no">Not ${KINDS[k].n.toLowerCase()}</span><span class="muted">Play it again and try another.</span>`; score(); return; }
  q.kDone=true; q.ansK=k; b.classList.add("right"); $("chAnsK").querySelectorAll("button").forEach(x=>{ if(x!==b) x.disabled=true; });
  if(invs.size>1 && okInvs.length<invs.size){
    $("chAnsI").querySelectorAll("button").forEach(x=>x.disabled=false);
    $("chVerdict").innerHTML=`<span class="v ok">${KINDS[k].n}</span><span class="muted">Now: which note is on the bottom?</span>`;
  } else { q.iDone=true; q.ansI=okInvs[0]; finish(invs.size>1); }
  score();
});
$("chAnsI").addEventListener("click",e=>{
  const b=e.target.closest("button"); if(!b||!q||!q.kDone||q.iDone||b.disabled) return;
  const i=+b.dataset.i, ok=okInvs.includes(i);
  if(!q.iTried){ q.iTried=true; si[1]++; if(ok) si[0]++; }
  if(!ok){ b.classList.add("wrong"); b.disabled=true; $("chVerdict").innerHTML=`<span class="v no">Not ${INVS[i].toLowerCase()}</span><span class="muted">Listen to the lowest note.</span>`; score(); return; }
  q.iDone=true; q.ansI=i; b.classList.add("right"); $("chAnsI").querySelectorAll("button").forEach(x=>{ if(x!==b) x.disabled=true; });
  score(); finish(false);
});
function finish(allPositionsSame){
  const v=voice(q.ansK,q.ansI);
  const pos=invs.size>1?(allPositionsSame?" · any position (sounds the same)":" · "+INVS[q.ansI]):"";
  const alt=(q.ansK!==q.k||(q.ansI!==q.inv&&!allPositionsSame))?`<span class="muted">Also heard as ${KINDS[q.k].n} · ${INVS[q.inv]}: same notes.</span>`:"";
  $("chVerdict").innerHTML=`<span class="v ok">Correct</span><span class="v">${KINDS[q.ansK].n}${pos}</span>${alt}`;
  /* labels: syllables as written above, numbers from the chord's root, letters spelled from that root */
  const rp=q.notes[0]-KINDS[q.ansK].iv[q.ansI], degs=v.syl.map(x=>LB.fromSyl(x)), rt=LB.root(rp%12,degs);
  redraw=()=>{ labs=v.syl.map((s,i)=>LB.html(LB.parts(degs[i],rt,s)));
    $("chSing").innerHTML=`<span class="lbl">Sing, bottom up:</span>`+labs.map((h,i)=>`<span class="s" data-i="${i}">${h}</span>`).join(""); };
  redraw(); $("chSing").hidden=false; $("chSingBtn").hidden=false;
  if(roll.busy()){ if(how!=="block") labs.forEach((h,i)=>roll.reveal(i,h));
    if(how!=="broken") roll.reveal(how==="block"?0:q.notes.length,`<span class="roll-stack">${labs.slice().reverse().join("")}</span>`); }
  else draw(how);
}
$("chSingBtn").addEventListener("click",()=>{ if(q&&labs) sound("broken"); });
}
})();
