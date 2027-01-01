/* SAFRI HAIL core: trips, money maths, fare check, backup. No DOM here, so it can be tested in Node. */
(function(root){
const SERVICES=["Careem","inDrive","Bykea","Uber","Yango","Other"];
const KEY="hail-trips-v1";
const r2=n=>Math.round(n*100)/100;
const num=v=>{const n=typeof v==="number"?v:parseFloat(String(v).replace(/,/g,""));return Number.isFinite(n)?n:NaN};
const pk=n=>"Rs "+Math.round(n).toLocaleString("en-PK");
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};

/* A day that exists: 31 February is refused, not moved to March */
const realDay=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s||""))return false;const d=new Date(s+"T00:00:00Z");return!isNaN(d)&&d.toISOString().slice(0,10)===s};

/* Check one trip typed in a form. Returns {trip} or {error}. */
function makeTrip(f){
  const fare=num(f.fare),km=f.km===""||f.km==null?null:num(f.km),tip=f.tip===""||f.tip==null?0:num(f.tip);
  if(!realDay(f.date))return{error:"Pick the date of the ride."};
  if(f.date>today())return{error:"That date is in the future."};
  if(!SERVICES.includes(f.service))return{error:"Choose the app you used."};
  if(!(fare>0)||fare>200000)return{error:"Enter what you paid (the fare), in rupees."};
  if(km!==null&&(!(km>0)||km>3000))return{error:"Distance must be more than 0 km, or leave it empty."};
  if(!(tip>=0)||tip>fare*2+5000)return{error:"Tip must be 0 or more."};
  return{trip:{id:f.id||uid(),date:f.date,service:f.service,from:(f.from||"").trim().slice(0,60),to:(f.to||"").trim().slice(0,60),fare:r2(fare),tip:r2(tip),km:km===null?null:r2(km),mins:f.mins?Math.round(num(f.mins))||null:null,note:(f.note||"").trim().slice(0,120)}};
}
const total=t=>r2(t.fare+t.tip);
const perKm=t=>t.km?total(t)/t.km:null;
const median=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const monthOf=t=>t.date.slice(0,7);

/* Totals for a list of trips */
function summary(trips){
  const spent=r2(trips.reduce((s,t)=>s+total(t),0));
  const withKm=trips.filter(t=>t.km);
  const km=r2(withKm.reduce((s,t)=>s+t.km,0)),kmSpent=withKm.reduce((s,t)=>s+total(t),0);
  return{n:trips.length,spent,km,perKm:km?r2(kmSpent/km):null,avg:trips.length?r2(spent/trips.length):null,tips:r2(trips.reduce((s,t)=>s+t.tip,0))};
}
/* Per month, newest first */
function byMonth(trips){
  const m={};trips.forEach(t=>(m[monthOf(t)]=m[monthOf(t)]||[]).push(t));
  return Object.keys(m).sort().reverse().map(k=>({month:k,...summary(m[k])}));
}
/* Per app, biggest spend first, with the typical rupees per km for that app */
function byService(trips){
  const m={};trips.forEach(t=>(m[t.service]=m[t.service]||[]).push(t));
  return Object.keys(m).map(k=>({service:k,...summary(m[k]),typical:median(m[k].map(perKm).filter(Boolean))})).sort((a,b)=>b.spent-a.spent);
}
/* Is this fare high for you? Compare Rs/km with your own median for that app (needs 3+ earlier rides with distance). */
function fareCheck(trips,service,fare,km,tip=0){
  if(!(fare>0)||!(km>0))return null;
  const base=trips.filter(t=>t.service===service&&t.km).map(perKm);
  if(base.length<3)return{enough:false,need:3-base.length};
  const typical=median(base),now=(fare+tip)/km,ratio=now/typical;
  const verdict=ratio>=1.4?"high":ratio<=0.8?"low":"usual";
  return{enough:true,typical:r2(typical),now:r2(now),ratio:r2(ratio),verdict,pct:Math.round(Math.abs(ratio-1)*100)};
}
/* Cheapest app for you so far, only counting apps with 3+ rides with distance */
function cheapest(trips){
  const c=byService(trips).filter(s=>s.typical&&trips.filter(t=>t.service===s.service&&t.km).length>=3);
  return c.length>1?c.reduce((a,b)=>b.typical<a.typical?b:a):null;
}
/* Home vs a car of your own: ride cost per km against your fuel cost per km (typed in once). Positive = the car is cheaper per km. */
function ownCarCompare(trips,fuelPerKm){
  const s=summary(trips);if(!s.perKm||!(fuelPerKm>0))return null;
  return{ride:s.perKm,own:r2(fuelPerKm),diff:r2(s.perKm-fuelPerKm),ratio:r2(s.perKm/fuelPerKm)};
}

/* Backup: one JSON file. "safri-hail" lets SAFRI recognise it when the two apps are joined. */
const SCHEMA="safri-hail";
const exportJson=trips=>JSON.stringify({app:SCHEMA,version:1,exported:new Date().toISOString(),trips},null,1);
function parseJson(text){
  let j;try{j=JSON.parse(text)}catch(e){return{error:"That file is not a SAFRI HAIL backup."}}
  if(!j||j.app!==SCHEMA||!Array.isArray(j.trips))return{error:"That file is not a SAFRI HAIL backup."};
  const ok=[];let bad=0;j.trips.forEach(x=>{const r=makeTrip(x);r.trip?ok.push(r.trip):bad++});
  return{trips:ok,bad};
}
/* Add imported trips without doubling any that are already here (same id, or same day/app/fare/route) */
function merge(have,incoming){
  const ids=new Set(have.map(t=>t.id)),sig=t=>[t.date,t.service,t.fare,t.from,t.to].join("|"),sigs=new Set(have.map(sig));
  const add=incoming.filter(t=>{if(ids.has(t.id)||sigs.has(sig(t)))return false;ids.add(t.id);sigs.add(sig(t));return true});
  return{trips:[...have,...add],added:add.length,skipped:incoming.length-add.length};
}
const csvCell=v=>{v=String(v==null?"":v);return/[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
function exportCsv(trips){
  const head=["Date","App","From","To","Fare","Tip","Total","Km","Rs per km","Minutes","Note"];
  const rows=[...trips].sort((a,b)=>a.date<b.date?-1:1).map(t=>[t.date,t.service,t.from,t.to,t.fare,t.tip,total(t),t.km,t.km?r2(perKm(t)):"",t.mins,t.note].map(csvCell).join(","));
  return"﻿"+[head.join(","),...rows].join("\r\n");
}
/* Read one ride out of the raw text an OCR pass pulled from a screenshot. Returns a candidate
   trip object (fields may be null) or null when there is nothing ride-like. Runs fully offline. */
const MONTHS={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12};
const pad2=n=>String(n).padStart(2,"0");
function parseDate(low,today){
  const Y=/^\d{4}/.test(today||"")?+today.slice(0,4):new Date().getFullYear();
  if(/\byesterday\b/.test(low)&&/^\d{4}-\d{2}-\d{2}$/.test(today||"")){const d=new Date(today+"T12:00");d.setDate(d.getDate()-1);return d.toISOString().slice(0,10)}
  if(/\btoday\b/.test(low))return today||null;
  let m;
  if((m=low.match(/(\d{4})-(\d{2})-(\d{2})/)))return `${m[1]}-${m[2]}-${m[3]}`;
  if((m=low.match(/(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*,?\s*(\d{4})?/))){const mo=MONTHS[m[2]];return `${m[3]?+m[3]:Y}-${pad2(mo)}-${pad2(+m[1])}`}
  if((m=low.match(/(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*(\d{1,2}),?\s*(\d{4})?/))){const mo=MONTHS[m[1]];return `${m[3]?+m[3]:Y}-${pad2(mo)}-${pad2(+m[2])}`}
  if((m=low.match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/))){let dd=+m[1],mm=+m[2],yy=+m[3];if(yy<100)yy+=2000;if(mm>12&&dd<=12){const t=dd;dd=mm;mm=t}if(mm>=1&&mm<=12&&dd>=1&&dd<=31)return `${yy}-${pad2(mm)}-${pad2(dd)}`}
  return null;
}
function parseReceipt(text,today){
  if(!text||typeof text!=="string")return null;
  const T=text.replace(/[₨]/g,"Rs").replace(/[|]/g," ");
  const low=T.toLowerCase();
  const apps=[["Careem",/careem/],["inDrive",/in\s?driv/],["Bykea",/bykea|byke/],["Yango",/yango/],["Uber",/\buber\b/]];
  let service="Other";for(const[n,re]of apps)if(re.test(low)){service=n;break}
  /* inDrive's receipt screen shows no "inDrive" text, only its logo. Fall back to its distinctive wording. */
  if(service==="Other"){const marks=[/repeat ride/,/return route/,/\bi paid\b/,/total paid/,/remove from history/,/name your price/].filter(re=>re.test(low)).length;if(marks>=2)service="inDrive"}
  const appKnown=service!=="Other";
  const money=[];const re=/(?:rs\.?|pkr|rupees)\s*([\d][\d,]*(?:\.\d+)?)|([\d][\d,]*(?:\.\d+)?)\s*(?:rs\b|pkr|rupees)/gi;
  let m;while((m=re.exec(T))){const v=parseFloat((m[1]||m[2]).replace(/,/g,""));if(v>=20&&v<=200000)money.push(v)}
  let fare=null,uncertain=false,tip=0;
  if(money.length){
    const keyLine=T.split(/\n/).find(l=>/total|fare|paid|amount|charged|payable/i.test(l)&&/\d/.test(l));
    let picked=null;
    if(keyLine){const g=keyLine.match(/([\d][\d,]*(?:\.\d+)?)/g);if(g){const nums=g.map(x=>parseFloat(x.replace(/,/g,""))).filter(v=>v>=20&&v<=200000);if(nums.length)picked=Math.max(...nums)}}
    if(picked==null){picked=Math.max(...money);uncertain=true}
    fare=picked;
    const tm=T.match(/tip\s*(?:rs\.?|pkr)?\s*([\d][\d,]*(?:\.\d+)?)/i);if(tm){const tv=parseFloat(tm[1].replace(/,/g,""));if(tv>=0&&tv<fare)tip=tv}
  }
  let km=null;const dm=T.match(/([\d]+(?:\.\d+)?)\s*(?:km\b|kilom)/i);if(dm){const v=parseFloat(dm[1]);if(v>0&&v<3000)km=v}
  const date=parseDate(low,today);
  if(fare==null&&service==="Other"&&km==null)return null;
  return{service,date,fare,tip,km,from:"",to:"",mins:null,appKnown,uncertain:uncertain||date==null};
}

/* Turn what the screenshot reader returned into checked rows for the review screen.
   Each row: {draft (for the edit form), trip (validated, or null), error, issues}.
   issues flags things worth a human glance even when the row is usable (missing distance, a fare the reader was unsure of). */
function prepScan(items){
  if(!Array.isArray(items))return{rows:[]};
  const rows=items.map(it=>{
    it=it||{};
    const draft={date:it.date||"",service:SERVICES.includes(it.service)?it.service:"Other",fare:it.fare==null?"":String(it.fare),tip:it.tip==null?"":String(it.tip),km:it.km==null?"":String(it.km),from:it.from||"",to:it.to||"",mins:it.mins==null?"":String(it.mins),note:it.note||""};
    const r=makeTrip(draft);
    const issues=[];
    if(it.date==null||it.date==="")issues.push("date");
    if(it.fare==null)issues.push("fare");
    if(it.km==null)issues.push("distance");
    if(it.appKnown===false)issues.push("app");
    if(it.uncertain)issues.push("unclear");
    return{draft,trip:r.trip||null,error:r.trip?null:r.error,issues};
  });
  const blocked=x=>!x.trip||x.issues.includes("app");
  return{rows,ready:rows.filter(x=>!blocked(x)).length,fix:rows.filter(blocked).length};
}
const api={SERVICES,KEY,makeTrip,total,perKm,median,summary,byMonth,byService,fareCheck,cheapest,ownCarCompare,exportJson,parseJson,merge,exportCsv,prepScan,parseReceipt,pk,today,uid,r2,num};
if(typeof module!=="undefined")module.exports=api;else root.Hail=api;
})(this);
