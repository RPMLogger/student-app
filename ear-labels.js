/* Note labels shared by every ear exercise: Syllables · Numbers · Letters.
   One switch, any mix (at least one stays on), remembered for every exercise and page (localStorage "rpm.labels").
   A note is a scale degree from do ("1", "♭3", "♯4", "8"…) plus a root. Letters are spelled from the degree,
   so F major gets B♭ (not A♯) and C dim gets G♭ (not F♯). The root's own spelling (D♭ or C♯) is picked
   to need the fewest sharps and flats for the notes in play.
   Used by index.html (Scales, Chords, Interval Trainer, Interval checker) and ear-trainer/ (Modes). */
(function(){
const KEY="rpm.labels", ALL=["syl","num","let"], WORD={syl:"Syllables",num:"Numbers",let:"Letters"};
let on=read(); const subs=[];
function read(){ let v; try{ v=JSON.parse(localStorage.getItem(KEY)); }catch(e){}
  return Array.isArray(v)&&v.length&&v.every(x=>ALL.includes(x))?ALL.filter(x=>v.includes(x)):["syl","num"]; }
function changed(){ document.querySelectorAll(".lb-switch").forEach(paint); subs.forEach(f=>f(on.slice())); }
function set(list){ on=ALL.filter(x=>list.includes(x)); try{ localStorage.setItem(KEY,JSON.stringify(on)); }catch(e){} changed(); }
window.addEventListener("storage",e=>{ if(e.key===KEY){ on=read(); changed(); } });   // another tab changed it
function paint(el){ el.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",on.includes(b.dataset.lb))); }
/* the switch: three toggle buttons inside el (el keeps its own look: .chips here, .seg in the Mode trainer) */
function mount(el){
  el.classList.add("lb-switch"); el.setAttribute("role","group"); el.setAttribute("aria-label","Show notes as");
  el.innerHTML=ALL.map(k=>`<button type="button" data-lb="${k}">${WORD[k]}</button>`).join("");
  el.addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return; const k=b.dataset.lb;
    if(on.includes(k)){ if(on.length>1) set(on.filter(x=>x!==k)); } else set([...on,k]); });
  paint(el);
}

/* ---------- theory ---------- */
const LET="CDEFGAB", NAT=[0,2,4,5,7,9,11];
const ACC={"-2":"𝄫","-1":"♭","0":"","1":"♯","2":"𝄪"};
const SYL=[{0:"do",1:"di"},{"-1":"ra",0:"re",1:"ri"},{"-1":"me",0:"mi"},{0:"fa",1:"fi"},{"-1":"se",0:"so",1:"si"},{"-1":"le",0:"la",1:"li"},{"-1":"te",0:"ti"}];
const FROM_SYL={do:"1",di:"♯1",ra:"♭2",re:"2",ri:"♯2",me:"♭3",mi:"3",fa:"4",fi:"♯4",se:"♭5",so:"5",si:"♯5",le:"♭6",la:"6",li:"♯6",te:"♭7",ti:"7"};
const mod=(x,n)=>((x%n)+n)%n, wrap=x=>{ x=mod(x,12); return x>6?x-12:x; };
function parse(d){ const m=/^([♭♯]*)(\d+)$/.exec(String(d)); if(!m) return null;
  const acc=[...m[1]].reduce((a,c)=>a+(c==="♯"?1:-1),0), n=+m[2]; return {acc,n,i:(n-1)%7}; }
/* letter for degree d over root {pc,L} → {L,a} */
function letterOf(d,root){ const p=parse(d); if(!p) return null;
  const L=(root.L+p.i)%7, pc=mod(root.pc+NAT[p.i]+p.acc,12); return {L,a:wrap(pc-NAT[L])}; }
const nameOf=x=>x&&Math.abs(x.a)<=2?LET[x.L]+ACC[x.a]:"?";
/* root(pc, degrees): spell the root (e.g. pc 1 → D♭ or C♯) so the degrees need the fewest accidentals */
function root(pc,degs){
  pc=mod(pc,12); const opts=[];
  for(let L=0;L<7;L++){ const a=wrap(pc-NAT[L]); if(a===0||(Math.abs(a)===1&&NAT.indexOf(pc)<0)) opts.push({pc,L,a}); }
  let best=null,bestS=1e9;
  opts.forEach(o=>{ let s=Math.abs(o.a);
    (degs||[]).forEach(d=>{ const x=letterOf(d,o); if(x) s+=Math.abs(x.a)>=2?5:Math.abs(x.a); });
    if(s<bestS||(s===bestS&&(pc===6?o.a>0:o.a<0))){ best=o; bestS=s; } });   // ties: flats, but F♯ over G♭
  best.name=LET[best.L]+ACC[best.a]; return best;
}
/* parts(degree, root[, syllable]) → {syl, num, let}; pass a syllable to keep one the exercise already has (do') */
function parts(d,rt,sylOverride){
  const p=parse(d), sy=sylOverride||(p&&(SYL[p.i][p.acc]))||String(d);
  return {syl:sy, num:String(d), let:rt?nameOf(letterOf(d,rt)):"?"};
}
/* octave number for a spelled note at a MIDI pitch (B♯3 sounds as C4) */
function octave(midi,d,rt){ const x=letterOf(d,rt); return Math.floor((midi-(x?x.a:0))/12)-1; }
/* stacked: first label big, the others smaller under it; inline: "do · 1 · C" */
function html(p,opt){ opt=opt||{};
  const ls=on.map(k=>k==="let"&&opt.oct!=null?p.let+`<sub>${opt.oct}</sub>`:p[k]);
  return `<span class="lbs${ls.length===1?" one":""}">${ls.map(x=>`<span>${x}</span>`).join("")}</span>`; }
const inline=p=>on.map(k=>p[k]).join(" · ");
/* interval of n half steps, up or down, as the degree of the second note when the first is do.
   Up: 1 ♭2 2 ♭3 3 4 ♯4 5 ♭6 6 ♭7 7 8.  Down (do falls to …): 7 ♭7 6 ♭6 5 ♭5 4 3 ♭3 2 ♭2 1. */
const UP=["1","♭2","2","♭3","3","4","♯4","5","♭6","6","♭7","7"], DOWN=["1","7","♭7","6","♭6","5","♭5","4","3","♭3","2","♭2"];
function interval(n,down){ n=Math.abs(n); const o=Math.floor(n/12), r=n%12;
  if(down) return DOWN[r];
  if(r===0) return o?String(1+7*o):"1";
  const p=parse(UP[r]); return UP[r].replace(/\d+/,p.n+7*o); }
/* words for the how-to text */
function words(){ const one={syl:"syllable",num:"number",let:"note name"}, many={syl:"syllables",num:"numbers",let:"note names"};
  const j=(a,w)=>a.length<2?a[0]:a.slice(0,-1).join(", ")+" "+w+" "+a[a.length-1];
  return {one:j(on.map(k=>one[k]),"or"), many:j(on.map(k=>many[k]),"and")}; }

/* look: works in both pages; the first label is the main one */
const css=document.createElement("style");
css.textContent=`.lbs{display:inline-flex;flex-direction:column;align-items:center;line-height:1.05;vertical-align:middle}
.lbs>span+span{font-size:max(.52em,10px);font-weight:600;opacity:.72;margin-top:.12em;font-family:inherit}
.lbs sub{font-size:.6em;vertical-align:baseline;position:relative;top:.25em}`;
document.head.appendChild(css);

window.RPMLabels={mount,has:k=>on.includes(k),list:()=>on.slice(),onChange:f=>subs.push(f),
  root,parts,html,inline,interval,octave,fromSyl:s=>FROM_SYL[String(s).replace(/'+$/,"")]||"1",words};
})();
