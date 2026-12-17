/* The flowing line, shared by every ear exercise (Guitar Pro style).
   One line slides right to left past a fixed marker, in time. Notes sit higher or lower by pitch, beat lines
   show the rhythm (thicker on the 1 of each bar), light bands show groups, dashes show rests.
   Plays through window.RPMPiano (ear-intervals.js) with a metronome click and an optional one-bar count-in.

   RPMRoll.controls(el, cfg) → st   Tempo slider + Notes (quarter/8th/triplet/16th) + Metronome + Count-in.
                                    st = {bpm, sub, met, countIn} kept live; cfg.onChange(key) after a change.
   RPMRoll.create(el) → roll        roll.set(items, {sub, total, rests, marks})   items: {b (beats), m:[midi…],
                                    html, cls, g (group), silent, hidden}; roll.play(st,{onNote,onEnd});
                                    roll.stop(); roll.reveal(k,html); roll.busy()
                                    play cb: onStart(t0,ctx) at beat 0 · sounds:[{b, play(t,ctx)}] extra sounds on the same
                                    timeline (a backing), so they follow the tempo slider */
(function(){
const PXN=64, BAR=4;                                            // px between notes; beats per bar
const P=()=>window.RPMPiano;

/* ---------- controls ---------- */
const SUBS=[["1","Quarter notes"],["2","8th notes"],["3","Triplets"],["4","16th notes"]];
function controls(el,cfg){
  const st={bpm:cfg.bpm||80,sub:cfg.sub||1,met:cfg.met!==false,countIn:cfg.countIn!==false};
  const chips=(list,on)=>list.map(([v,l])=>`<button data-v="${v}" aria-pressed="${on(v)}">${l}</button>`).join("");
  const onoff=k=>chips([["1","On"],["0","Off"]],v=>(v==="1")===st[k]);
  function draw(){
    el.innerHTML=`<div class="tempo"><div class="tempo-row"><span class="label">Tempo</span><b>${st.bpm} bpm</b></div>
      <input type="range" min="40" max="200" step="2" value="${st.bpm}" aria-label="Tempo"></div>
      ${cfg.subs===false?"":`<div><div class="label" style="margin-bottom:8px">Notes</div><div class="chips" data-k="sub">${chips(SUBS,v=>+v===st.sub)}</div></div>`}
      <div style="display:flex;gap:28px;flex-wrap:wrap">
        <div><div class="label" style="margin-bottom:8px">Metronome</div><div class="chips" data-k="met">${onoff("met")}</div></div>
        <div><div class="label" style="margin-bottom:8px">Count-in (1 bar)</div><div class="chips" data-k="countIn">${onoff("countIn")}</div></div>
      </div>`;
  }
  el.classList.add("roll-ctl"); draw();
  el.addEventListener("input",e=>{ if(e.target.type!=="range") return; st.bpm=+e.target.value; el.querySelector(".tempo-row b").textContent=st.bpm+" bpm"; });
  el.addEventListener("click",e=>{ const b=e.target.closest("button"), box=e.target.closest("[data-k]"); if(!b||!box) return;
    const k=box.dataset.k; st[k]=k==="sub"?+b.dataset.v:b.dataset.v==="1"; draw(); cfg.onChange&&cfg.onChange(k); });
  return st;
}

/* ---------- metronome click ---------- */
function click(c,t,acc){ const o=c.createOscillator(), g=c.createGain();
  o.frequency.value=acc?1760:1180; g.gain.setValueAtTime(acc?0.32:0.2,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.05);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t+0.06); }

/* ---------- the line ---------- */
function create(el){
  el.classList.add("roll"); el.innerHTML=`<div class="roll-track"></div><div class="roll-head"></div>`;
  const track=el.firstChild;
  let items=[], total=0, sub=1, timer=0, raf=0, events=[], busy=false, prev=null, cur=-1;
  const PXB=()=>PXN*sub, X=b=>b*PXB();
  function set(list,o){
    o=o||{}; items=list; sub=o.sub||1;
    total=o.total!=null?o.total:(items.length?items[items.length-1].b+1/sub:0);
    const H=el.offsetHeight||210, ps=items.map(x=>x.m&&x.m.length?x.m.reduce((a,z)=>a+z,0)/x.m.length:null).filter(p=>p!=null);
    const lo=Math.min(...ps), hi=Math.max(...ps), y=p=>p==null||hi===lo?H/2:H-38-(p-lo)/(hi-lo)*(H-86);
    let h="";
    for(let b=0;b<=Math.ceil(total);b++) h+=`<div class="roll-bl${b%BAR===0?" bar":""}" style="left:${X(b)}px"></div>`;
    const gs=[...new Set(items.filter(x=>x.g!=null).map(x=>x.g))];
    gs.forEach((g,n)=>{ const its=items.filter(x=>x.g===g); const a=X(its[0].b)-PXN*.42, w=X(its[its.length-1].b)-X(its[0].b)+PXN*.84;
      h+=`<div class="roll-gb${n%2?" alt":""}" style="left:${a}px;width:${w}px"></div>`; });
    (o.marks||[]).forEach(m=>h+=`<div class="roll-mark${m.cls?" "+m.cls:""}" style="left:${X(m.b)}px">${m.text}</div>`);
    (o.rests||[]).forEach(b=>h+=`<div class="roll-r" style="left:${X(b)}px">–</div>`);
    h+=items.map((x,k)=>{ const p=x.m&&x.m.length?x.m.reduce((a,z)=>a+z,0)/x.m.length:null;
      return `<div class="roll-n ${x.cls||""}${x.hidden?" q":""}" data-k="${k}" style="left:${X(x.b)}px;top:${y(p)}px">${x.hidden?"?":x.html}</div>`; }).join("");
    track.innerHTML=h; cur=-1; place(o.at!=null?o.at:0);
  }
  function place(pos){ track.style.transform=`translateX(${el.clientWidth*0.3-pos*PXB()}px)`; }
  function light(k){ if(k===cur) return; track.querySelector(`.roll-n[data-k="${cur}"]`)?.classList.remove("on");
    track.querySelector(`.roll-n[data-k="${k}"]`)?.classList.add("on"); cur=k; }
  function reveal(k,html){ const n=track.querySelector(`.roll-n[data-k="${k}"]`); if(n){ n.classList.remove("q"); n.innerHTML=html; } if(items[k]) items[k].hidden=false; }
  function halt(){ clearInterval(timer); cancelAnimationFrame(raf); events=[]; busy=false; }
  function stop(){ halt(); light(-1); }
  /* one timeline in beats: count-in clicks before 0, a click on every beat, the notes */
  async function play(st,cb){
    cb=cb||{}; halt(); await P().load(); P().audio(); const c=P().ctx(), beat=()=>60/st.bpm;
    const tl=[]; if(st.countIn) for(let b=-BAR;b<0;b++) tl.push({b,click:true,acc:b===-BAR});
    for(let b=0;b<Math.ceil(total-1e-9);b++) tl.push({b,click:true,acc:b%BAR===0,metro:true});
    items.forEach((x,k)=>tl.push({b:x.b,k})); (cb.sounds||[]).forEach(x=>tl.push({b:x.b,fx:x.play})); tl.sort((a,z)=>a.b-z.b||(a.click?-1:1));
    let idx=0, next=c.currentTime+0.25; prev={t:next,b:tl.length?tl[0].b:0,k:-1}; busy=true;
    cb.onStart&&cb.onStart(next-(tl.length?tl[0].b:0)*beat(),c);   // audio time of beat 0 (to line up a backing track)
    timer=setInterval(sched,25); sched(); raf=requestAnimationFrame(draw);
    function sched(){
      while(next<c.currentTime+0.12){
        if(idx>=tl.length){ next+=(total-(tl.length?tl[tl.length-1].b:0))*beat(); events.push({t:next,end:true}); clearInterval(timer); return; }
        const x=tl[idx];
        if(x.click){ if(!x.metro||st.met) click(c,next,x.acc); }
        else if(x.fx) x.fx(next,c);
        else{ const it=items[x.k]; if(!it.silent) (it.m||[]).forEach(m=>P().play(m,next)); events.push({t:next,k:x.k}); }
        if(idx+1<tl.length) next+=(tl[idx+1].b-x.b)*beat(); idx++;
      }
    }
    function draw(){
      const now=c.currentTime;
      while(events.length&&events[0].t<=now){ const e=events.shift();
        if(e.end){ place(total); halt(); light(-1); cb.onEnd&&cb.onEnd(); return; }
        prev={t:e.t,b:items[e.k].b,k:e.k}; light(e.k); cb.onNote&&cb.onNote(e.k,items[e.k]); }
      const nb=prev.k+1<items.length?items[prev.k+1].b:total;    // glide toward the next note, never past it
      const pos=Math.min(nb,prev.b+(now-prev.t)/beat()); place(pos); cb.onFrame&&cb.onFrame(pos);   // onFrame(beat): for players that draw their own cursor
      raf=requestAnimationFrame(draw);
    }
  }
  const api={set,play,stop,reveal,light,busy:()=>busy,place}; ROLLS.push(api); return api;
}
const ROLLS=[]; const stopAll=()=>ROLLS.forEach(r=>r.busy()&&r.stop());
document.addEventListener("click",e=>{ if(e.target.closest("[data-back],[role=tab]")) stopAll(); });   // leaving an exercise stops its sound
window.RPMRoll={controls,create,click,stopAll};
})();
