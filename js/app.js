/* SAFRI HAIL UI. Data lives in this browser (localStorage); nothing is sent anywhere. */
const $=s=>document.querySelector(s),H=Hail;
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let trips=[],tab="home",lastFocus=null,own=0,scanRows=[],scanFixIdx=null;
try{trips=JSON.parse(localStorage.getItem(H.KEY))||[]}catch(e){trips=[]}
own=parseFloat(localStorage.getItem("hail-own-perkm"))||0;
const save=()=>{try{localStorage.setItem(H.KEY,JSON.stringify(trips))}catch(e){toast("Could not save. Your browser storage may be full.")}};
const sorted=()=>[...trips].sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:b.id>a.id?1:-1);
const monthName=k=>new Date(k+"-15").toLocaleString("en-GB",{month:"long",year:"numeric"});
const dayName=d=>new Date(d+"T12:00").toLocaleDateString("en-GB",{day:"numeric",month:"short"});
let tt;function toast(m,undo){const t=$("#toast");t.innerHTML=esc(m)+(undo?' <button class="ghost" id="undo" style="min-height:36px;margin-left:8px">Undo</button>':"");t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,undo?6000:3000);if(undo)$("#undo").onclick=()=>{undo();t.hidden=true}}

const rideRow=t=>`<div class="row"><button data-edit="${esc(t.id)}" aria-label="Edit ride: ${esc(t.service)}, ${esc(dayName(t.date))}, ${H.pk(H.total(t))}"><span class="l"><b>${esc(t.service)}${t.from||t.to?" · "+esc(t.from||"?")+" → "+esc(t.to||"?"):""}</b><span class="mute">${esc(dayName(t.date))}${t.km?" · "+t.km+" km · Rs "+Math.round(H.perKm(t))+"/km":""}</span></span><span class="r"><b>${H.pk(H.total(t))}</b></span></button></div>`;

function home(){
  if(!trips.length)return`<div class="empty"><h1>Know what every ride costs.</h1><p>Screenshot a ride's receipt from any app and it reads the details, or add a ride by hand. Careem, inDrive, Bykea, Uber or Yango.</p><button class="pri" data-act="scan">Scan a screenshot</button><button data-act="add" style="margin-top:10px">Add by hand</button><p class="hint" style="margin-top:18px">Everything is read and kept on this phone. Nothing is uploaded.</p></div>`;
  const ms=H.byMonth(trips),cur=ms[0],prev=ms[1],now=H.today().slice(0,7);
  const thisM=cur.month===now?cur:{month:now,spent:0,n:0,km:0,perKm:null};
  const delta=prev&&cur.month===now?cur.spent-prev.spent:null;
  const sv=H.byService(trips),top=sv[0]?.spent||1,ch=H.cheapest(trips);
  return`<h1>${esc(monthName(thisM.month))}</h1><div class="card"><div class="mute">Spent on rides</div><div class="big">${H.pk(thisM.spent)}</div>
    <div class="mute">${thisM.n} ride${thisM.n===1?"":"s"}${thisM.km?" · "+Math.round(thisM.km)+" km":""}${thisM.perKm?" · Rs "+Math.round(thisM.perKm)+" per km":""}${delta!==null?" · "+(delta>=0?"Rs "+Math.round(delta)+" more":"Rs "+Math.round(-delta)+" less")+" than "+monthName(prev.month).split(" ")[0]:""}</div></div>
  ${ch?`<div class="card"><b>${esc(ch.service)} is cheapest for you</b><div class="mute">About Rs ${Math.round(ch.typical)} per km, the lowest of the apps you use.</div></div>`:""}
  <h2>By app</h2><div class="card">${sv.map(s=>`<div style="margin:8px 0"><div class="row" style="padding:0;border:0"><b>${esc(s.service)}</b><span>${H.pk(s.spent)}</span></div><div class="bar" aria-hidden="true"><i style="width:${Math.max(3,Math.round(s.spent/top*100))}%"></i></div><div class="mute">${s.n} ride${s.n===1?"":"s"}${s.km?" · "+Math.round(s.km)+" km":""}${s.typical?" · typical Rs "+Math.round(s.typical)+"/km":""}</div></div>`).join("")}</div>
  <h2>Latest rides</h2><div class="card">${sorted().slice(0,5).map(rideRow).join("")}</div>`;
}
function log(){
  if(!trips.length)return home();
  const by={};sorted().forEach(t=>(by[t.date.slice(0,7)]=by[t.date.slice(0,7)]||[]).push(t));
  return`<h1>All rides</h1>`+Object.keys(by).map(k=>`<h2>${esc(monthName(k))} · ${H.pk(H.summary(by[k]).spent)}</h2><div class="card">${by[k].map(rideRow).join("")}</div>`).join("");
}
function more(){
  const s=H.summary(trips),oc=H.ownCarCompare(trips,own);
  return`<h1>Insights</h1>
  <div class="grid"><div class="card"><span class="mute">All time</span><b>${H.pk(s.spent)}</b></div><div class="card"><span class="mute">Rides</span><b>${s.n}</b></div><div class="card"><span class="mute">Total distance</span><b>${s.km?Math.round(s.km).toLocaleString("en-PK")+" km":"–"}</b></div><div class="card"><span class="mute">Average ride</span><b>${s.avg?H.pk(s.avg):"–"}</b></div><div class="card"><span class="mute">Per km</span><b>${s.perKm?"Rs "+Math.round(s.perKm):"–"}</b></div></div>
  ${s.n&&s.km<s.n*0.5?`<p class="hint" style="margin-top:4px">Distance counts only rides where you entered the kilometres.</p>`:""}
  <h2>Ride or drive yourself?</h2><div class="card"><label for="own" style="margin-top:0">What your own car costs you per km (fuel), in rupees</label><input id="own" inputmode="decimal" value="${own||""}" placeholder="e.g. 25"><div class="hint">Your Safri app shows this number as cost per km.</div>
  ${oc?`<p style="margin:12px 0 0"><b>${oc.diff>0?"Rides cost Rs "+Math.round(oc.diff)+" more per km":"Rides cost Rs "+Math.round(-oc.diff)+" less per km"}</b> than driving yourself (${oc.ratio}×). This counts fuel only, not parking, servicing or your time.</p>`:""}</div>
  <h2>Your data</h2><div class="card"><div class="two"><button data-act="csv">Download Excel (CSV)</button><button data-act="json">Download backup</button></div>
  <label for="imp" style="margin-top:14px">Restore from a backup</label><input id="imp" type="file" accept="application/json,.json"><div class="hint">Rides already here are not added twice.</div></div>
  <p class="hint">SAFRI HAIL keeps everything in this browser. Clearing site data erases it, so download a backup now and then.</p>`;
}
function render(){
  document.querySelectorAll(".tabs button").forEach(b=>b.dataset.t===tab?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));
  $("#main").innerHTML=({home,log,more})[tab]();$("#add").hidden=!trips.length;
}
function sheet(h){const s=$("#sheet");lastFocus=document.activeElement;s.innerHTML=h;s.hidden=false;$("#scrim").hidden=false;const f=s.querySelector("input,select,button");f&&f.focus()}
function closeSheet(){$("#sheet").hidden=true;$("#scrim").hidden=true;scanFixIdx=null;lastFocus&&lastFocus.focus&&lastFocus.focus()}

let svc="Careem";
function form(t){
  const e=t||{date:H.today(),service:svc,fare:"",tip:"",km:"",from:"",to:"",mins:"",note:""};svc=e.service;
  sheet(`<form id="f" novalidate><h1 id="sheet-h" style="font-size:22px">${t?"Edit ride":"Add a ride"}</h1>
  ${t?"":`<button type="button" data-act="scan" style="width:100%;margin-bottom:6px">Scan a screenshot instead</button>`}
  <label id="sl">App</label><div class="chips" role="group" aria-labelledby="sl">${H.SERVICES.map(s=>`<button type="button" data-svc="${s}" aria-pressed="${s===svc}">${s}</button>`).join("")}</div>
  <div class="two"><div><label for="fare">Fare paid (Rs)</label><input id="fare" inputmode="decimal" autocomplete="off" value="${esc(e.fare)}"></div><div><label for="km">Distance (km)</label><input id="km" inputmode="decimal" autocomplete="off" value="${esc(e.km||"")}"></div></div>
  <div id="chk" aria-live="polite"></div>
  <div class="two"><div><label for="from">From</label><input id="from" autocomplete="off" value="${esc(e.from)}"></div><div><label for="to">To</label><input id="to" autocomplete="off" value="${esc(e.to)}"></div></div>
  <div class="two"><div><label for="date">Date</label><input id="date" type="date" max="${H.today()}" value="${esc(e.date)}"></div><div><label for="tip">Tip (Rs)</label><input id="tip" inputmode="decimal" value="${esc(e.tip||"")}"></div></div>
  <div class="err" id="err" role="alert"></div>
  <div class="two"><button type="button" data-act="close">Cancel</button><button class="pri" type="submit">${t?"Save":"Add ride"}</button></div>
  ${t?`<button type="button" data-del="${esc(t.id)}" style="width:100%;margin-top:10px;color:var(--hi)">Delete this ride</button>`:""}
  <input type="hidden" id="rid" value="${esc(t?t.id:"")}"><input type="hidden" id="mins" value="${esc(e.mins||"")}"><input type="hidden" id="note" value="${esc(e.note||"")}"></form>`);
  fareHint();
}
function fareHint(){
  const el=$("#chk");if(!el)return;const id=$("#rid").value,others=trips.filter(t=>t.id!==id);
  const r=H.fareCheck(others,svc,H.num($("#fare").value),H.num($("#km").value),H.num($("#tip").value)||0);
  el.innerHTML=!r?"":!r.enough?`<div class="check">Log ${r.need} more ${esc(svc)} ride${r.need===1?"":"s"} with distance and I will tell you if a fare is high.</div>`
    :`<div class="check ${r.verdict==="high"?"high":""}"><b>${r.verdict==="high"?"Higher than usual":r.verdict==="low"?"Lower than usual":"About usual"}</b>: Rs ${Math.round(r.now)}/km, your ${esc(svc)} rides are usually Rs ${Math.round(r.typical)}/km${r.verdict==="usual"?"":` (${r.pct}% ${r.verdict==="high"?"more":"less"})`}.${r.verdict==="high"?" Try another app, or wait a few minutes.":""}</div>`;
}
function download(name,text,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}

/* --- Screenshot scan (free, on-device OCR) --- */
const TESS="https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
let tessLoad;
function loadTess(){
  if(window.Tesseract)return Promise.resolve();
  if(!tessLoad)tessLoad=new Promise((res,rej)=>{const s=document.createElement("script");s.src=TESS;s.onload=res;s.onerror=()=>{tessLoad=null;rej(new Error("Could not load the scanner. You need a connection the first time."))};document.head.appendChild(s)});
  return tessLoad;
}
function scanSheet(){
  scanFixIdx=null;
  sheet(`<h1 id="sheet-h" style="font-size:22px">Add from a screenshot</h1>
  <p class="hint">Open a ride's receipt or its summary in any app, take a screenshot, then choose it here. One ride per screenshot works best. Works with any app, inDrive and Yango included. Up to 5 at once.</p>
  <label for="shot" class="btn pri" style="display:block;text-align:center;line-height:48px;margin-top:14px;cursor:pointer">Choose screenshots</label>
  <input id="shot" type="file" accept="image/png,image/jpeg,image/webp" multiple style="position:absolute;width:1px;height:1px;opacity:0">
  <div id="scanstate" aria-live="polite" style="margin-top:12px"></div>
  <button type="button" data-act="close" style="width:100%;margin-top:14px">Cancel</button>
  <p class="hint" style="margin-top:12px">Reading happens on your phone. Your screenshots are never uploaded, and you check every ride before it is saved.</p>`);
}
const scanStatus=s=>/recogniz/i.test(s)?"Reading the text":/trained|lang/i.test(s)?"Loading the scanner":/core|wasm/i.test(s)?"Starting the scanner":/init/i.test(s)?"Getting ready":"Working";
function runScan(files){
  files=[...files].slice(0,5);
  const show=h=>{if($("#scanstate"))$("#scanstate").innerHTML=h};
  const urls=files.map(f=>URL.createObjectURL(f));
  const cleanup=()=>urls.forEach(u=>URL.revokeObjectURL(u));
  show(`<div class="scanwrap">${urls.map((u,i)=>`<div class="scanbox" id="sb${i}"><img src="${u}" alt="screenshot ${i+1}"><div class="scanline" aria-hidden="true"></div></div>`).join("")}</div>
    <div class="pbar" aria-hidden="true"><i id="pbi"></i></div>
    <div class="check" id="pmsg"><span class="spin" aria-hidden="true"></span> Starting the scanner…</div>`);
  const setP=(frac,msg)=>{const b=$("#pbi");if(b)b.style.width=Math.max(5,Math.min(100,Math.round(frac*100)))+"%";if(msg&&$("#pmsg"))$("#pmsg").innerHTML=`<span class="spin" aria-hidden="true"></span> ${esc(msg)}`};
  return scanWork(files,show,setP,cleanup);
}
async function scanWork(files,show,setP,cleanup){
  try{await loadTess()}catch(e){cleanup();return show(`<div class="err">${esc(e.message)}</div><button type="button" class="pri" data-act="add" style="width:100%;margin-top:10px">Add the ride by hand</button>`)}
  const items=[];
  for(let i=0;i<files.length;i++){
    const box=$("#sb"+i);if(box)box.classList.add("on");
    const base=i/files.length,span=1/files.length,tail=files.length>1?` (${i+1} of ${files.length})`:"";
    setP(base,"Reading the text"+tail);
    try{
      const {data}=await Tesseract.recognize(files[i],"eng",{logger:m=>{if(m&&typeof m.progress==="number")setP(base+span*m.progress,scanStatus(m.status||"")+tail)}});
      const t=H.parseReceipt(data.text,H.today());if(t)items.push(t);
    }catch(e){}
    if(box)box.classList.remove("on");
  }
  setP(1,"Sorting the rides");cleanup();
  const p=H.prepScan(items);
  if(!p.rows.length)return show(`<div class="check">No rides found. Use a clear screenshot of one ride's receipt or summary, where the fare is shown. Or add it by hand.</div><button type="button" class="pri" data-act="add" style="width:100%;margin-top:10px">Add by hand</button>`);
  scanRows=p.rows;scanReview();
}
const scanBlocked=x=>!x.trip||x.issues.includes("app");
function scanReview(){
  const ready=scanRows.filter(x=>!scanBlocked(x)).length,fix=scanRows.length-ready;
  const rowHtml=(x,i)=>{
    const d=x.draft,money=x.trip?H.pk(H.total(x.trip)):(d.fare?"Rs "+esc(d.fare):"Rs ?");
    const tag=!x.trip?`<span class="t wn">needs you</span>`:x.issues.includes("app")?`<span class="t wn">which app?</span>`:x.issues.includes("distance")?`<span class="t wn">no distance</span>`:`<span class="t ok">ready</span>`;
    const sub=[d.date&&dayName(d.date),d.km&&d.km+" km",(d.from||d.to)&&((d.from||"?")+" → "+(d.to||"?"))].filter(Boolean).join(" · ");
    return `<div class="row"><span class="l"><b>${esc(d.service)} ${tag}</b><span class="mute">${esc(sub||"tap Fix to complete")}</span></span><span class="r"><b>${money}</b>${scanBlocked(x)?` <button type="button" data-fix="${i}" style="min-height:40px;padding:0 12px">Fix</button>`:""}</span></div>`;
  };
  sheet(`<h1 id="sheet-h" style="font-size:22px">${scanRows.length} ride${scanRows.length===1?"":"s"} found</h1>
  <p class="hint">${ready} ready to add${fix?", "+fix+" need a detail from you":""}. Anything unclear is marked; nothing is guessed. Check the figures against your app.</p>
  <div class="card">${scanRows.map(rowHtml).join("")}</div>
  <div class="two"><button type="button" data-act="scan">Scan more</button><button type="button" class="pri" data-act="scan-add" ${ready?"":"disabled"}>Add ${ready} ride${ready===1?"":"s"}</button></div>
  <button type="button" data-act="close" style="width:100%;margin-top:10px">Cancel</button>`);
}
function scanAdd(){
  const ready=scanRows.filter(x=>!scanBlocked(x)).map(x=>x.trip);
  const m=H.merge(trips,ready);trips=m.trips;save();scanRows=[];closeSheet();render();
  toast(`Added ${m.added} ride${m.added===1?"":"s"}${m.skipped?", "+m.skipped+" already here":""}.`);
}

document.addEventListener("click",e=>{
  const t=e.target.closest("button,#scrim");if(!t)return;
  if(t.dataset.t){tab=t.dataset.t;render();scrollTo(0,0);return}
  if(t.id==="add"||t.dataset.act==="add")return form();
  if(t.dataset.act==="scan")return scanSheet();
  if(t.dataset.act==="scan-add")return scanAdd();
  if(t.dataset.fix!=null){scanFixIdx=+t.dataset.fix;return form(scanRows[scanFixIdx].draft)}
  if(t.dataset.edit)return form(trips.find(x=>x.id===t.dataset.edit));
  if(t.dataset.svc){svc=t.dataset.svc;document.querySelectorAll("[data-svc]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.svc===svc));return fareHint()}
  if(t.id==="scrim"||t.dataset.act==="close")return closeSheet();
  if(t.dataset.del){const i=trips.findIndex(x=>x.id===t.dataset.del),gone=trips[i];trips.splice(i,1);save();closeSheet();render();toast("Ride deleted.",()=>{trips.push(gone);save();render()});return}
  if(t.dataset.act==="csv")return download("safri-hail-rides.csv",H.exportCsv(trips),"text/csv;charset=utf-8");
  if(t.dataset.act==="json")return download("safri-hail-backup.json",H.exportJson(trips),"application/json");
});
document.addEventListener("input",e=>{
  if(["fare","km","tip"].includes(e.target.id))fareHint();
  if(e.target.id==="own"){own=H.num(e.target.value)||0;localStorage.setItem("hail-own-perkm",own);clearTimeout(window._o);window._o=setTimeout(()=>{if(tab==="more"){const v=e.target.value;render();const n=$("#own");n.value=v;n.focus()}},700)}
});
document.addEventListener("change",async e=>{
  if(e.target.id==="shot"&&e.target.files.length){const f=[...e.target.files];e.target.value="";return runScan(f)}
  if(e.target.id!=="imp"||!e.target.files[0])return;
  const r=H.parseJson(await e.target.files[0].text());e.target.value="";
  if(r.error)return toast(r.error);
  const m=H.merge(trips,r.trips);trips=m.trips;save();render();toast(`Added ${m.added} ride${m.added===1?"":"s"}${m.skipped?", "+m.skipped+" already here":""}${r.bad?", "+r.bad+" unreadable":""}.`);
});
document.addEventListener("submit",e=>{
  if(e.target.id!=="f")return;e.preventDefault();
  const r=H.makeTrip({id:$("#rid").value||undefined,date:$("#date").value,service:svc,fare:$("#fare").value,tip:$("#tip").value,km:$("#km").value,from:$("#from").value,to:$("#to").value,mins:$("#mins").value,note:$("#note").value});
  if(r.error){$("#err").textContent=r.error;return}
  const i=trips.findIndex(x=>x.id===r.trip.id);i>=0?trips[i]=r.trip:trips.push(r.trip);save();render();
  if(scanFixIdx!=null){const k=scanFixIdx;scanFixIdx=null;scanRows.splice(k,1);toast("Ride added.");return scanRows.length?scanReview():closeSheet()}
  closeSheet();toast(i>=0?"Saved.":"Ride added.");
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#sheet").hidden)closeSheet()});
render();
if("serviceWorker"in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
