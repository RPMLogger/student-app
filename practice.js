/* Homework for one student + practice log.
   The student opens their private link (…/student-app/?s=<code>); the code is kept in localStorage, so later visits
   without it still work. Homework (name, note, piece ids) comes from the Student Practice web app
   (apps-script/student-practice, NOT the Lesson Portal), and every practice run is sent back there as one row.
   Pieces marked hw:true in reading.js only show for a student they are assigned to (or in Teacher view).

   window.RPMPractice = {code, hw, assigned(id), log(run)}     event "rpm:hw" on document once homework is in
   Preview only: ?mock on localhost = sample homework, logs go to the console (nothing is sent). */
(function(){
const URL_="";                                                 // Student Practice /exec, set when it is deployed
const KEY="rpm.student", qs=new URLSearchParams(location.search);
let code=qs.get("s"); if(code) localStorage.setItem(KEY,code); else code=localStorage.getItem(KEY);
const mock=qs.has("mock")&&/^(localhost|127\.|\[::1\])/.test(location.hostname);
const P={code, hw:null, assigned:id=>!!(P.hw&&P.hw.pieces.includes(id)), log};
window.RPMPractice=P;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

/* what this device has practised, per piece (for the homework card) */
const mine=id=>{ try{ return JSON.parse(localStorage.getItem("rpm.practice."+id))||{n:0,min:0,last:0}; }catch(e){ return {n:0,min:0,last:0}; } };
function remember(id,secs){ const m=mine(id); m.n++; m.min+=secs/60; m.last=Date.now(); localStorage.setItem("rpm.practice."+id,JSON.stringify(m)); }

async function load(){
  if(!code) return;
  try{
    if(mock) P.hw={ok:true,name:"Huda",note:"",pieces:["scaleEG","seq12321","seq1231","seq1321","seq13"]};
    else if(URL_) P.hw=await (await fetch(URL_+"?s="+encodeURIComponent(code))).json();
  }catch(e){ P.hw=null; }
  if(!P.hw||!P.hw.ok){ P.hw=null; return; }
  render(); document.dispatchEvent(new Event("rpm:hw"));
}
/* run = {piece, name, bpm, secs, finished, bar, bars} */
function log(run){
  if(!P.hw||!run||run.secs<5) return;
  remember(run.piece,run.secs); render();
  const d=Object.assign({s:code},run,{dev:/Mobi|Android|iPhone|iPad/.test(navigator.userAgent)?"phone":"computer"});
  if(mock){ console.log("[practice log]",d); (P.sent=P.sent||[]).push(d); return; }
  if(URL_) fetch(URL_,{method:"POST",body:JSON.stringify(d),keepalive:true}).catch(()=>{});
}
function ago(t){ if(!t) return ""; const d=Math.floor((Date.now()-t)/864e5); return d<1?"today":d<2?"yesterday":d+" days ago"; }
function render(){
  const home=$("home"); if(!home||!P.hw) return;
  const pieces=(window.RPMReading?RPMReading.PIECES:[]), byId=id=>pieces.find(p=>p.id===id);
  let box=$("hwBox"); if(!box){ box=document.createElement("div"); box.id="hwBox"; home.firstElementChild.replaceWith(box); }
  box.innerHTML=`<div><h1>Hi ${esc(P.hw.name)}</h1><div class="muted">Your homework. Press <b>Practise</b> to open a piece, then press <b>Start</b> and play along.</div></div>
    ${P.hw.note?`<div class="card hw-note">${esc(P.hw.note)}</div>`:""}
    <div class="hw-list">${P.hw.pieces.map(byId).filter(Boolean).map(p=>{ const m=mine(p.id);
      return `<div class="card hw-item"><div><div class="hw-name">${esc(p.name)}</div><div class="muted">${esc(p.sub)}</div>
        <div class="hw-done">${m.n?`Practised ${m.n} time${m.n>1?"s":""} · ${m.min<1?"under 1":Math.round(m.min)} min · last ${ago(m.last)}`:"Not practised yet"}</div></div>
        <button class="btn sc-go" data-hw="${esc(p.id)}">Practise</button></div>`; }).join("")}</div>`;
}
document.addEventListener("click",e=>{ const b=e.target.closest("[data-hw]"); if(!b) return;
  document.querySelector('[data-tab="reading"]').click(); window.RPMReading&&RPMReading.open&&RPMReading.open(b.dataset.hw); });
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",load); else setTimeout(load);
})();
