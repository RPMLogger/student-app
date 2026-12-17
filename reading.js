/* Reading · pages from the reading book as scrolling tab, in the original rhythm (the shared line, ear-roll.js),
   with the rhythm drawn under the tab, Guitar Pro style: stems (short for half notes), beams/flags for 8ths, dots, rests in the staff, ties, chord names,
   downstroke marks, beat counts underneath.

   A piece is bars split by "|". Each note token:
     [Name:]string.fret[+string.fret…][length][~]
       Name    chord name shown above (only when it changes), e.g. E5:
       length  w whole · h half · q quarter · e 8th, "." after it = dotted; none = the piece's default
       ~       tied to the next note (the next one is held, not played again)
     r + length = a rest, e.g. rq
   A bar starting with "[" and one ending with "]" = repeat signs: those bars play twice.
   Sound = real guitar pitch (open strings E2 A2 D3 G3 B3 E4). */
(function(){
const OPEN={6:40,5:45,4:50,3:55,2:59,1:64}, LEN={w:4,h:2,q:1,e:.5};
const NAMES=["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"];
const PIECES=[
  {id:"nv", name:"Note values", sub:"whole, half, quarter and 8th notes on one note (5th fret, D string)", len:"q",
   bars:"4.5w | 4.5h 4.5h | 4.5q 4.5q 4.5q 4.5q | 4.5e 4.5e 4.5e 4.5e 4.5e 4.5e 4.5e 4.5e"},
  {id:"fp", name:"Notes in the first position", sub:"C major, no sharps or flats", len:"h",
   bars:"5.3 4.0 | 4.2 4.3 | 3.0 3.2 | 2.0 2.1 | 2.1 2.0 | 3.2 3.0 | 4.3 4.2 | 4.0 5.3"},
  {id:"ex1", name:"Exercise 1", sub:"C major, first position", len:"h",
   bars:"5.3 4.0 | 4.2 5.3 | 4.0 4.2 | 4.3 4.0 |"+
        "4.2 4.3 | 3.0 4.2 | 4.3 3.0 | 3.2 4.3 |"+
        "3.0 3.2 | 2.0 3.0 | 3.2 2.0 | 2.1 3.2 |"+
        "2.0 2.1 | 2.0 3.2 | 3.0 2.0 | 3.2 3.0 |"+
        "4.3 3.2 | 3.0 4.3 | 4.2 4.0 | 5.3w"},
  {id:"ex13", name:"Exercise 13", sub:"power chords E5 G5 A5, all downstrokes", len:"q", down:true,
   bars:"[ E5:6.0+5.2h E5:6.0+5.2 E5:6.0+5.2 | G5:6.3+5.5h A5:6.5+5.7h | E5:6.0+5.2 E5:6.0+5.2 E5:6.0+5.2 E5:6.0+5.2 |"+
        " G5:6.3+5.5 A5:6.5+5.7h G5:6.3+5.5 ] | E5:6.0+5.2w~ | E5:6.0+5.2w"}
];
/* Scale + sequences in the first position (C major, all 6 strings, low E to high G), all quarter notes (tempo slider for speed).
   Up: each group starts one step higher until its top note is high G. Down: the same pattern upside down,
   each group one step lower, until its lowest note is low E. Tab only: no note names (plain). */
const FIRST_POS=["6.0","6.1","6.3","5.0","5.2","5.3","4.0","4.2","4.3","3.0","3.2","2.0","2.1","2.3","1.0","1.1","1.3"];
function seqBars(pat,rhythm,meter,gap){                        // rhythm = one length per note of a group (default all quarters); gap = rests after each group
  const d=[...pat].map(c=>+c-1), top=Math.max(...d), hi=FIRST_POS.length-1, out=[];
  const L=i=>rhythm?rhythm[i]:"q";
  for(let s=0;s+top<=hi;s++){ d.forEach((k,i)=>out.push(FIRST_POS[s+k]+L(i))); if(gap) out.push(...gap); }
  for(let s=hi;s-top>=0;s--){ d.forEach((k,i)=>out.push(FIRST_POS[s-k]+L(i))); if(gap) out.push(...gap); }
  return toBars(out,meter);
}
function toBars(out,meter){                                     // notes with lengths → bars of `meter` beats (4), last bar filled with quarter rests
  meter=meter||4; const bars=[]; let bar=[], n=0;
  out.forEach(t=>{ if(!/[whqe]\.?$/.test(t)) t+="q"; bar.push(t); const l=t.match(/([whqe])(\.?)$/); n+=LEN[l[1]]*(l[2]?1.5:1);
    if(n>=meter-1e-9){ bars.push(bar.join(" ")); bar=[]; n=0; } });
  if(bar.length){ if(n%1){ bar.push("re"); n+=.5; } while(n<meter-1e-9){ bar.push("rq"); n++; } bars.push(bar.join(" ")); }
  return bars.join(" | ");
}
PIECES.push({id:"scaleEG", name:"Scale E to G", len:"q", plain:true, hw:true,
  sub:"first position, all 6 strings, up and down", bars:toBars([...FIRST_POS,...FIRST_POS.slice(0,-1).reverse()])});
PIECES.push({id:"seq12321", name:"Sequence 12321", len:"q", plain:true, hw:true,                // one group every 2 bars: 5 quarters, then a quarter rest + half rest
  sub:"first position, all 6 strings, up and down · one group every 2 bars", bars:seqBars("12321",null,4,["rq","rh"])});
["1231","1321","13"].forEach(p=>PIECES.push({id:"seq"+p, name:"Sequence "+p, len:"q", plain:true, hw:true,
  sub:"first position, all 6 strings, up and down", bars:seqBars(p)}));
const TOK=/^(?:([A-G][#b]?[^:]*):)?(\d\.\d+(?:\+\d\.\d+)*)([whqe]\.?)?(~)?$/, REST=/^r([whqe]\.?)$/;
const len=(l,def)=>{ l=l||def; return LEN[l[0]]*(l[1]==="."?1.5:1); };
/* → {items, rests, total, bars (beat where each played bar starts), repeatAt (beat of the 2nd time through)} */
function parse(p){
  let raw=p.bars.split("|").map(s=>s.trim()), list=[], from=0, repeatAt=null, repBar=null;
  raw.forEach((s,i)=>{ if(s.startsWith("[")){ from=list.length; s=s.slice(1).trim(); }
    let end=false; if(s.endsWith("]")){ end=true; s=s.slice(0,-1).trim(); }
    list.push(s); if(end){ repBar=list.length; list.push(...list.slice(from)); } });
  const items=[], rests=[], restL=[], bars=[]; let b=0, tie=false, prevName=null;
  list.forEach((bar,bi)=>{ bars.push(b); if(bi===repBar) repeatAt=b;
    bar.split(/\s+/).filter(Boolean).forEach(t=>{
      const r=t.match(REST); if(r){ const L=len(r[1],p.len); rests.push(b); restL.push({b,len:L}); b+=L; tie=false; return; }
      const m=t.match(TOK); if(!m) return;
      const notes=m[2].split("+").map(x=>{ const [s,f]=x.split(".").map(Number); return {s,f,midi:OPEN[s]+f}; });
      const L=len(m[3],p.len), chord=m[1]||null;
      items.push({b,len:L,notes,m:notes.map(n=>n.midi),silent:tie,bar:bi,tieNext:!!m[4],
        chord, showName:chord&&chord!==prevName, name:chord||NAMES[notes[0].midi%12], down:!!p.down});
      prevName=chord; tie=!!m[4]; b+=L; }); });
  return {items,rests,restL,total:b,bars,repeatAt};
}
window.RPMReading={PIECES,parse};
if(typeof document==="undefined"||!document.getElementById("reading")) return;

/* ---------- drawing: PAGE view, Guitar Pro style. Lines of 4 bars (2 on narrow screens), 4 lines in view,
   a cursor moves through the bars and the page scrolls so the line being played is the 2nd one.
   Each line (system): chord names/pick marks on top, 6 strings (high e on top), rhythm UNDER the staff, beat counts. ---------- */
const SY=s=>40+(s-1)*20;                                       // string y inside a line (staff 40–140)
const ST_A=158, ST_B=190, ST_HALF=174;                         // stems: from ST_A (quarter) or ST_HALF (half) down to ST_B; beams/flags at ST_B
const SYS_H=222, LM=26, PAD=16;                                 // line height; left margin (string names); space after a barline
const dotted=L=>[3,1.5,.75].includes(L);
function colHtml(x){
  let h="";
  if(x.showName) h+=`<span class="rd-name">${x.chord}</span>`;
  if(x.down) h+=`<span class="rd-pick">⊓</span>`;
  const base=dotted(x.len)?x.len/1.5:x.len;
  if(base<4){ const a=base>=2?ST_HALF:ST_A; h+=`<span class="rd-stem" style="top:${a}px;height:${ST_B-a}px"></span>`; }
  if(base===.5&&!x.beamed) h+=`<svg class="rd-flag" width="10" height="20" viewBox="0 0 10 20" style="top:${ST_B-18}px"><path d="M1 19 Q2 12 8 9 Q4 6 1 0" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>`;
  if(dotted(x.len)) h+=`<span class="rd-dot" style="top:${ST_B-3}px"></span>`;
  h+=x.notes.map(n=>`<span class="rd-f" style="top:${SY(n.s)}px">${n.f}</span>`).join("");
  return h;
}
/* rest signs inside the staff, drawn as SVG (music fonts aren't on every device). Box 40px tall, centred on 90 (between G and D lines). */
function restSvg(L){
  if(L>=4) return `<svg width="18" height="40" viewBox="0 0 18 40"><rect x="1" y="10" width="16" height="6" fill="currentColor"/></svg>`;  // whole: hangs from the G line
  if(L>=2) return `<svg width="18" height="40" viewBox="0 0 18 40"><rect x="1" y="4" width="16" height="6" fill="currentColor"/></svg>`;   // half: sits on the G line
  if(L>=1) return `<svg width="14" height="40" viewBox="0 0 14 40"><path d="M4 3 L10 11 L5.5 17 L10 24" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linejoin="round"/><path d="M10 24 C4 21 2.5 28 7.5 34" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`;  // quarter
  return `<svg width="14" height="40" viewBox="0 0 14 40"><circle cx="4.5" cy="13" r="2.8" fill="currentColor"/><path d="M4 15.5 Q8 16.5 11 12.5 L6 30" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>`;  // 8th
}
function beamGroups(P){                                        // 8ths beamed per half bar (marks them .beamed; a lone 8th gets a flag)
  const groups={};
  P.items.forEach(x=>{ if(x.len!==.5) return; const k=x.bar+"-"+Math.floor((x.b-P.bars[x.bar])/2); (groups[k]=groups[k]||[]).push(x); });
  const out=Object.values(groups).filter(g=>g.length>1);
  out.forEach(g=>g.forEach(x=>x.beamed=true));
  return out;
}

/* layout: which line a beat is on and its x there */
function layout(P,width){
  const BPL=width<640?2:4, BW=(width-LM)/BPL, nb=P.bars.length, lines=Math.ceil(nb/BPL);
  const barOf=b=>{ let i=0; while(i+1<nb&&P.bars[i+1]<=b+1e-9) i++; return i; };
  const barLen=i=>(i+1<nb?P.bars[i+1]:P.total)-P.bars[i];
  const pos=b=>{ const i=barOf(b), L=barLen(i)||4; return {line:Math.floor(i/BPL), x:LM+(i%BPL)*BW+PAD+(b-P.bars[i])*(BW-PAD-10)/L}; };
  return {BPL,BW,lines,barOf,barLen,pos};
}
function pageHtml(P,Lay){
  const lines=Array.from({length:Lay.lines},()=>"");
  const put=(b,html)=>{ const q=Lay.pos(b); lines[q.line]+=html(q.x); };
  P.items.forEach((x,k)=>put(x.b,X=>`<div class="rd-col" data-k="${k}" style="left:${X}px">${colHtml(x)}</div>`));
  beamGroups(P).forEach(g=>{ const a=Lay.pos(g[0].b), z=Lay.pos(g[g.length-1].b);
    lines[a.line]+=`<div class="rd-beam" style="left:${a.x}px;width:${z.x-a.x}px"></div>`; });
  P.items.forEach((x,i)=>{ const n=P.items[i+1]; if(!x.tieNext||!n) return; const a=Lay.pos(x.b), z=Lay.pos(n.b); if(a.line!==z.line) return;
    const y=Math.max(...x.notes.map(q=>SY(q.s)));
    lines[a.line]+=`<div class="rd-tie" style="left:${a.x+8}px;width:${z.x-a.x-16}px;top:${y+10}px"></div>`; });
  P.restL.forEach(r=>put(r.b,X=>`<div class="rd-rest" style="left:${X}px">${restSvg(r.len)}</div>`));
  P.bars.forEach((b0,i)=>{ const L=Lay.barLen(i), line=Math.floor(i/Lay.BPL), bx=LM+(i%Lay.BPL)*Lay.BW;
    lines[line]+=`<div class="rd-bl" style="left:${bx}px"></div><div class="rd-num" style="left:${bx}px">${i+1}</div>`;
    for(let k=0;k<L;k++) put(b0+k,X=>`<div class="rd-beat" style="left:${X}px">${k+1}</div>`); });
  if(P.repeatAt!=null) put(P.repeatAt,X=>`<div class="rd-rep" style="left:${X-PAD}px"></div>`);
  const strs=[1,2,3,4,5,6].map(s=>`<div class="rd-str" style="top:${SY(s)}px"></div>`).join("")+
    ["e","B","G","D","A","E"].map((n,k)=>`<span class="rd-sn" style="top:${SY(k+1)}px">${n}</span>`).join("");
  return lines.map((h,i)=>{ const last=i===Lay.lines-1, used=last?(P.bars.length-i*Lay.BPL):Lay.BPL;
    return `<div class="rd-sys" data-line="${i}">${strs}${h}<div class="rd-bl${last?" end":""}" style="left:${LM+used*Lay.BW-1}px"></div><div class="rd-cur" hidden></div></div>`; }).join("");
}

const $=id=>document.getElementById(id);
let piece=0, cur=null, lay=null, curLine=-1, onK=-1;
const page=$("rdRoll"); page.classList.add("rd-page");
const hidden=document.createElement("div"); hidden.style.display="none"; page.after(hidden);
const roll=RPMRoll.create(hidden);                             // timing + sound only (the shared line, not shown)
const st=RPMRoll.controls($("rdCtl"),{bpm:80,subs:false});
/* hw:true pieces are homework: shown only to a student they're assigned to (practice.js) or in Teacher view */
const shown=p=>!p.hw||($("tv")&&$("tv").checked)||(window.RPMPractice&&RPMPractice.assigned(p.id));
function drawPicker(){ if(!shown(PIECES[piece])) piece=0;
  $("rdPiece").innerHTML=PIECES.map((p,i)=>shown(p)?`<button data-v="${i}" aria-pressed="${i===piece}">${p.name}</button>`:"").join(""); }
/* practice log: one row per run (Start → Stop / end / leaving), sent by practice.js */
let run=null;
function endRun(finished){ if(!run) return; const r=run; run=null;
  window.RPMPractice&&RPMPractice.log({piece:r.p.id, name:r.p.name, bpm:r.bpm, secs:Math.round((Date.now()-r.t0)/1000), finished, bar:finished?cur.bars.length:r.bar, bars:cur.bars.length}); }
function cursor(b){                                             // move the cursor to beat b; scroll so its line is the 2nd in view
  const q=lay.pos(Math.min(b,cur.total-1e-6));
  page.querySelectorAll(".rd-cur").forEach(c=>c.hidden=true);
  const sys=page.querySelector(`.rd-sys[data-line="${q.line}"]`); if(!sys) return;
  const c=sys.querySelector(".rd-cur"); c.hidden=false; c.style.left=q.x+"px";
  if(q.line!==curLine){ curLine=q.line; page.scrollTo({top:Math.max(0,q.line-1)*SYS_H,behavior:"smooth"}); }
}
function light(k){ page.querySelector(`.rd-col[data-k="${onK}"]`)?.classList.remove("on"); page.querySelector(`.rd-col[data-k="${k}"]`)?.classList.add("on"); onK=k; }
function rest(){
  const p=PIECES[piece]; cur=parse(p); beamGroups(cur);
  const cs=getComputedStyle(page); lay=layout(cur,(page.clientWidth||1000)-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight));
  page.innerHTML=pageHtml(cur,lay); curLine=-1; onK=-1; page.scrollTop=0; cursor(0);
  roll.set(cur.items.map(x=>({b:x.b,m:x.m,silent:x.silent,html:""})),{sub:1,total:cur.total});
  $("rdKey").innerHTML=`<b>${p.name}</b> · ${p.sub} · ${cur.bars.length} bars · press <b>Start</b>`;
}
function stop(){ endRun(false); roll.stop(); $("rdGo").textContent="Start"; $("rdGo").classList.remove("stop"); rest(); }
function start(){
  const p=PIECES[piece]; rest(); $("rdGo").textContent="Stop"; $("rdGo").classList.add("stop"); run={p,bpm:st.bpm,t0:Date.now(),bar:0};
  roll.play(st,{onFrame:b=>cursor(b),
    onNote:(k,x)=>{ light(k); const it=cur.items[k]; if(run) run.bar=it.bar+1; $("rdKey").innerHTML=`<b>${p.name}</b> · bar <b>${it.bar+1}</b> of ${cur.bars.length}${p.plain?"":" · "+it.name}${it.silent?" (held)":""}`; },
    onEnd:()=>{ endRun(true); light(-1); $("rdGo").textContent="Start"; $("rdGo").classList.remove("stop"); $("rdKey").innerHTML=`<b>${p.name}</b> · done · press <b>Start</b> to play again`; }});
}
$("rdPiece").addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return; piece=+b.dataset.v; drawPicker(); stop(); });
$("rdGo").addEventListener("click",()=>roll.busy()?stop():start());
document.querySelector('[data-tab="reading"]').addEventListener("click",()=>requestAnimationFrame(()=>{ if(!roll.busy()) rest(); }));  // sizes need it visible
let rz=0; addEventListener("resize",()=>{ clearTimeout(rz); rz=setTimeout(()=>{ if(!roll.busy()&&!$("reading").hidden) rest(); },200); });
document.addEventListener("rpm:hw",()=>{ if(!roll.busy()){ drawPicker(); rest(); } });
$("tv")&&$("tv").addEventListener("change",()=>{ if(!roll.busy()){ drawPicker(); rest(); } });
document.addEventListener("click",e=>{ if(run&&e.target.closest("[role=tab],[data-back]")) endRun(false); },true);   // leaving the tab stops the sound (ear-roll)
addEventListener("pagehide",()=>endRun(false));
window.RPMReading.open=id=>{ const i=PIECES.findIndex(p=>p.id===id); if(i<0) return; piece=i; drawPicker(); stop(); };
drawPicker(); rest();
})();
