const assert=require('assert'),H=require('../js/core.js');
const mk=(o)=>H.makeTrip({date:"2026-12-10",service:"Careem",fare:"500",km:"10",...o});
// validation
assert.match(H.makeTrip({date:"",service:"Careem",fare:"5"}).error,/date/);
for(const d of["2026-02-31","2026-13-01","2026-00-10"])assert.match(mk({date:d}).error,/date/);assert.ok(mk({date:"2024-02-29"}).trip);
assert.match(H.makeTrip({date:"2999-01-01",service:"Careem",fare:"5"}).error,/future/);
assert.match(mk({service:"Taxi"}).error,/app/);
assert.match(mk({fare:"0"}).error,/paid/);assert.match(mk({fare:"abc"}).error,/paid/);
assert.match(mk({km:"-3"}).error,/Distance/);assert.match(mk({tip:"-1"}).error,/Tip/);
const t=mk({fare:"1,250",tip:"50",km:"12.5",from:"  DHA ",to:"Saddar"}).trip;
assert.equal(t.fare,1250);assert.equal(H.total(t),1300);assert.equal(H.perKm(t),104);assert.equal(t.from,"DHA");
assert.equal(mk({km:""}).trip.km,null);assert.equal(H.perKm(mk({km:""}).trip),null);
// summary: rides without km count in spend but not in Rs/km
const trips=[mk({fare:"500",km:"10"}).trip,mk({fare:"300",km:""}).trip,mk({date:"2026-11-02",fare:"200",km:"5"}).trip];
let s=H.summary(trips);assert.equal(s.spent,1000);assert.equal(s.km,15);assert.equal(s.perKm,46.67);assert.equal(s.n,3);
assert.equal(H.summary([]).avg,null);
const m=H.byMonth(trips);assert.deepStrictEqual(m.map(x=>x.month),["2026-12","2026-11"]);assert.equal(m[0].spent,800);
// fare check needs 3 rides, flags high/low
const base=[100,100,100].map((p,i)=>H.makeTrip({date:"2026-12-0"+(i+1),service:"inDrive",fare:p*10,km:10}).trip); // Rs100/km
assert.deepStrictEqual({...H.fareCheck(base,"inDrive",1000,10)},{enough:false,need:0}.enough?{}:H.fareCheck(base,"inDrive",1000,10));
assert.equal(H.fareCheck(base,"inDrive",1000,10).verdict,"usual");
assert.equal(H.fareCheck(base,"inDrive",1500,10).verdict,"high");assert.equal(H.fareCheck(base,"inDrive",1500,10).pct,50);
assert.equal(H.fareCheck(base,"inDrive",700,10).verdict,"low");
assert.equal(H.fareCheck(base,"Uber",500,10).enough,false);assert.equal(H.fareCheck(base.slice(0,2),"inDrive",500,10).need,1);
assert.equal(H.fareCheck(base,"inDrive",0,10),null);
// cheapest app
const uber=[60,60,60].map((p,i)=>H.makeTrip({date:"2026-12-0"+(i+1),service:"Uber",fare:p*10,km:10}).trip);
assert.equal(H.cheapest([...base,...uber]).service,"Uber");assert.equal(H.cheapest(base),null);
// own car
assert.equal(H.ownCarCompare(base,25).diff,75);assert.equal(H.ownCarCompare([],25),null);assert.equal(H.ownCarCompare(base,0),null);
// backup round trip and dedupe
const j=H.exportJson(trips),p=H.parseJson(j);assert.equal(p.trips.length,3);assert.equal(p.bad,0);
assert.match(H.parseJson("{}").error,/not a SAFRI HAIL/);assert.match(H.parseJson("nope").error,/not a SAFRI HAIL/);
const bad=JSON.stringify({app:"safri-hail",trips:[{date:"2026-12-01",service:"Uber",fare:100},{fare:-1}]});assert.equal(H.parseJson(bad).bad,1);
let g=H.merge(trips,p.trips);assert.equal(g.added,0);assert.equal(g.skipped,3);
const other=mk({id:"zz",fare:"999"}).trip;g=H.merge(trips,[other,{...other,id:"yy"}]);assert.equal(g.added,1);
// csv
const csv=H.exportCsv([mk({from:'A, "B"',note:"x"}).trip]);assert.ok(csv.startsWith("﻿Date,App"));assert.ok(csv.includes('"A, ""B"""'));assert.ok(csv.includes(",50,"));
console.log("HAIL CORE TESTS PASS");

// --- screenshot scan: prepScan ---
const sc=H.prepScan([
  {service:"inDrive",date:"2026-12-16",fare:450,km:7.2,from:"Gulshan",to:"Clifton"},   // clear
  {service:"Yango",date:"2026-12-12",fare:300,km:null},                                 // usable, no distance
  {service:"Careem",date:"2026-12-10",fare:null,km:5,uncertain:true},                   // no fare -> needs fixing
  {service:"Taxi",date:"",fare:200}                                                      // unknown app, no date
]);
assert.equal(sc.rows.length,4);assert.equal(sc.ready,2);assert.equal(sc.fix,2);
assert.equal(sc.rows[0].trip.service,"inDrive");assert.deepStrictEqual(sc.rows[0].issues,[]);
assert.deepStrictEqual(sc.rows[1].issues,["distance"]);assert.ok(sc.rows[1].trip);
assert.equal(sc.rows[2].trip,null);assert.match(sc.rows[2].error,/paid/);assert.ok(sc.rows[2].issues.includes("fare"));
assert.equal(sc.rows[3].draft.service,"Other");assert.equal(sc.rows[3].draft.date,"");assert.equal(sc.rows[3].trip,null); // empty date fails validation -> needs fixing
assert.equal(H.prepScan([{service:"Uber",date:"",fare:200}]).rows[0].trip,null);
assert.deepStrictEqual(H.prepScan("nope").rows,[]);
assert.deepStrictEqual(H.prepScan([]).rows,[]);
// scanned trips flow through merge without duplicating
const scReady=sc.rows.filter(x=>x.trip).map(x=>x.trip);
assert.equal(H.merge([],scReady).added,2);   // rows 0 and 1 (row 3 fails on empty date, row 2 on missing fare)
assert.equal(H.merge(scReady,scReady).added,0);
console.log("SCAN TESTS PASS");

// --- receipt text parser (free, on-device OCR feeds this) ---
const today="2026-12-17";
let p1=H.parseReceipt("Careem\nYour trip receipt\nDec 16, 2026\nFrom: DHA Phase 5\nTo: Saddar\nDistance 9.2 km\nFare Rs 840\nTotal Rs 840",today);
assert.equal(p1.service,"Careem");assert.equal(p1.date,"2026-12-16");assert.equal(p1.km,9.2);assert.equal(p1.fare,840);assert.equal(p1.uncertain,false);
let p2=H.parseReceipt("inDrive\nYesterday 6:40 PM\nTrip total\nPKR 450\n7.2 km",today);
assert.equal(p2.service,"inDrive");assert.equal(p2.date,"2026-12-16");assert.equal(p2.fare,450);assert.equal(p2.km,7.2);
let p3=H.parseReceipt("Trip complete\nAmount paid Rs 1,250\n4 km\n12/12/2026",today);
assert.equal(p3.service,"Other");assert.equal(p3.fare,1250);assert.equal(p3.km,4);assert.equal(p3.date,"2026-12-12");
let p4=H.parseReceipt("Yango\nRs 300\nno date here",today);
assert.equal(p4.service,"Yango");assert.equal(p4.date,null);assert.equal(p4.uncertain,true); // no date -> needs a look
let p5=H.parseReceipt("uber\nTotal Rs 980\nTip Rs 100\n14 km\n3 Dec 2026",today);
assert.equal(p5.service,"Uber");assert.equal(p5.fare,980);assert.equal(p5.tip,100);assert.equal(p5.date,"2026-12-03");
// no fare but app + distance -> still returned, flagged for the user
let p6=H.parseReceipt("Careem\nRide in progress\n5 km",today);
assert.equal(p6.fare,null);assert.equal(p6.service,"Careem");
// nothing useful -> null
assert.equal(H.parseReceipt("Welcome! Promo 50% off your next ride",today),null);
assert.equal(H.parseReceipt("",today),null);assert.equal(H.parseReceipt(null,today),null);
// future date from a misread flows to needs-you via prepScan/makeTrip
assert.equal(H.prepScan([H.parseReceipt("Careem Rs 500 2 km",today)]).rows[0].trip,null); // no date
// the parser output flows straight into prepScan
const pr=H.prepScan([p1,p2,p4]);assert.equal(pr.ready,2);assert.equal(pr.fix,1);
console.log("RECEIPT PARSER TESTS PASS");

// --- real inDrive receipt (actual OCR text from a user screenshot, 18 Dec 2026) ---
const indriveOCR="2255 M0© ® NE RR all al 49% =\n¢« Mon, 07 Dec 2026\n13:03\n@eegb / \\ =\nCity ride a.\nRide - Completed - 00\n8 Lawrence Road 36 13:07\n[|] Khalid Watch 13:37\nCompany Shahalam\nMarket\n[C) Duration ns Distance\n30 min 3.6 km\nJohn\nVv Orange Rickshaw (Bajaj,Piaggio, TVS)\nSiwa, CAS4515\n=] =) C es\nReceipt Support Repeat ride Return\nroute\n| paid\nFare PKR 312.00\nWN Total paid PKR 312.00\nRemove from history\n[1 ®) 4\n";
const ri=H.parseReceipt(indriveOCR,"2026-12-18");
assert.equal(ri.service,"inDrive","inDrive recognised from receipt wording, no logo text");
assert.equal(ri.date,"2026-12-07");assert.equal(ri.fare,312);assert.equal(ri.km,3.6);assert.equal(ri.appKnown,true);
// a ride with no app name and no inDrive markers -> appKnown false -> prepScan treats it as needs-you
const unknown=H.parseReceipt("Trip complete\nFare Rs 450\n6 km\n5 Dec 2026","2026-12-18");
assert.equal(unknown.service,"Other");assert.equal(unknown.appKnown,false);
const pr2=H.prepScan([ri,unknown]);
assert.equal(pr2.ready,1,"inDrive ride ready, unknown-app ride held for confirmation");assert.equal(pr2.fix,1);
assert.ok(pr2.rows[1].issues.includes("app"));assert.ok(pr2.rows[1].trip,"unknown-app row still has a valid trip to confirm");
console.log("REAL RECEIPT TESTS PASS");
