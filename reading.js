/* Reading · pages from the reading book as scrolling tab, in the original rhythm (the shared line, ear-roll.js),
   with the book's rhythm marks drawn on the tab: stems, circled half/whole notes, beamed 8ths, ties, chord names,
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
const TOK=/^(?:([A-G][#b]?[^:]*):)?(\d\.\d+(?:\+\d\.\d+)*)([whqe]\.?)?(~)?$/, REST=/^r([whqe]\.?)$/;
const len=(l,def)=>{ l=l||def; return LEN[l[0]]*(l[1]==="."?1.5:1); };
/* → {items, rests, total, bars (beat where each played bar starts), repeatAt (beat of the 2nd time through)} */
function parse(p){
  let raw=p.bars.split("|").map(s=>s.trim()), list=[], from=0, repeatAt=null, repBar=null;
  raw.forEach((s,i)=>{ if(s.startsWith("[")){ from=list.length; s=s.slice(1).trim(); }
    let end=false; if(s.endsWith("]")){ end=true; s=s.slice(0,-1).trim(); }
    list.push(s); if(end){ repBar=list.length; list.push(...list.slice(from)); } });
  const items=[], rests=[], bars=[]; let b=0, tie=false, prevName=null;
  list.forEach((bar,bi)=>{ bars.push(b); if(bi===repBar) repeatAt=b;
    bar.split(/\s+/).filter(Boolean).forEach(t=>{
      const r=t.match(REST); if(r){ rests.push(b); b+=len(r[1],p.len); tie=false; return; }
      const m=t.match(TOK); if(!m) return;
      const notes=m[2].split("+").map(x=>{ const [s,f]=x.split(".").map(Number); return {s,f,midi:OPEN[s]+f}; });
      const L=len(m[3],p.len), chord=m[1]||null;
      items.push({b,len:L,notes,m:notes.map(n=>n.midi),silent:tie,bar:bi,tieNext:!!m[4],
        chord, showName:chord&&chord!==prevName, name:chord||NAMES[notes[0].midi%12], down:!!p.down});
      prevName=chord; tie=!!m[4]; b+=L; }); });
  return {items,rests,total:b,bars,repeatAt};
}
window.RPMReading={PIECES,parse};
if(typeof document==="undefined"||!document.getElementById("reading")) return;

/* ---------- drawing: the staff is 6 strings, high e on top ---------- */
const PXB=64, SY=s=>90+(s-1)*24, STEM_TOP=60;               // px per beat (ear-roll PXN, quarter notes); string y
function colHtml(x){
  const ys=x.notes.map(n=>SY(n.s)), top=Math.min(...ys), bot=Math.max(...ys), circ=x.len>=2;
  let h="";
  if(x.showName) h+=`<span class="rd-name">${x.chord}</span>`;
  if(x.down) h+=`<span class="rd-pick">⊓</span>`;
  if(x.len<4) h+=`<span class="rd-stem" style="top:${STEM_TOP}px;height:${top-(circ?13:10)-STEM_TOP}px"></span>`;
  if(circ) h+=`<span class="rd-circ" style="top:${top-12}px;height:${bot-top+24}px"></span>`;
  h+=x.notes.map(n=>`<span class="rd-f" style="top:${SY(n.s)}px">${n.f}</span>`).join("");
  return h;
}
function extras(P){                                             // beams, ties, beat counts, repeat mark (drawn into the track)
  const X=b=>b*PXB; let h="";
  const groups={};                                              // 8ths beamed per half bar
  P.items.forEach(x=>{ if(x.len!==.5) return; const k=x.bar+"-"+Math.floor((x.b-P.bars[x.bar])/2); (groups[k]=groups[k]||[]).push(x); });
  Object.values(groups).forEach(g=>{ if(g.length<2) return;
    h+=`<div class="rd-beam" style="left:${X(g[0].b)}px;width:${X(g[g.length-1].b-g[0].b)}px"></div>`; });
  P.items.forEach((x,i)=>{ if(!x.tieNext||!P.items[i+1]) return; const y=Math.max(...x.notes.map(n=>SY(n.s)));
    h+=`<div class="rd-tie" style="left:${X(x.b)+8}px;width:${X(P.items[i+1].b-x.b)-16}px;top:${y+16}px"></div>`; });
  for(let b=0;b<Math.ceil(P.total-1e-9);b++) h+=`<div class="rd-beat" style="left:${X(b)}px">${(b-P.bars[0])%4+1}</div>`;
  if(P.repeatAt!=null) h+=`<div class="rd-rep" style="left:${X(P.repeatAt)}px"></div>`;
  return h;
}

const $=id=>document.getElementById(id);
let piece=0, cur=null;
const el=$("rdRoll"), roll=RPMRoll.create(el);
el.classList.add("tab","rd");
el.insertAdjacentHTML("afterbegin",
  [1,2,3,4,5,6].map(s=>`<div class="roll-str" style="top:${SY(s)}px"></div>`).join("")+
  `<div class="roll-names">${["e","B","G","D","A","E"].map((n,k)=>`<span style="top:${SY(k+1)}px">${n}</span>`).join("")}</div>`);
const st=RPMRoll.controls($("rdCtl"),{bpm:80,subs:false});
function drawPicker(){ $("rdPiece").innerHTML=PIECES.map((p,i)=>`<button data-v="${i}" aria-pressed="${i===piece}">${p.name}</button>`).join(""); }
function rest(){
  const p=PIECES[piece]; cur=parse(p);
  roll.set(cur.items.map(x=>({...x,html:colHtml(x),cls:"col"})),{sub:1,total:cur.total,rests:cur.rests});
  el.querySelector(".roll-track").insertAdjacentHTML("beforeend",extras(cur));
  $("rdKey").innerHTML=`<b>${p.name}</b> · ${p.sub} · ${cur.bars.length} bars · press <b>Start</b>`;
}
function stop(){ roll.stop(); $("rdGo").textContent="Start"; $("rdGo").classList.remove("stop"); rest(); }
function start(){
  const p=PIECES[piece]; rest(); $("rdGo").textContent="Stop"; $("rdGo").classList.add("stop");
  roll.play(st,{onNote:(k,x)=>{ $("rdKey").innerHTML=`<b>${p.name}</b> · bar <b>${x.bar+1}</b> of ${cur.bars.length} · ${x.name}${x.silent?" (held)":""}`; },
    onEnd:()=>{ $("rdGo").textContent="Start"; $("rdGo").classList.remove("stop"); $("rdKey").innerHTML=`<b>${p.name}</b> · done · press <b>Start</b> to play again`; }});
}
$("rdPiece").addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return; piece=+b.dataset.v; drawPicker(); stop(); });
$("rdGo").addEventListener("click",()=>roll.busy()?stop():start());
document.querySelector('[data-tab="reading"]').addEventListener("click",()=>requestAnimationFrame(()=>{ if(!roll.busy()) rest(); }));  // sizes need it visible
drawPicker(); rest();
})();
