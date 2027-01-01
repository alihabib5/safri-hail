/* The offline copy must never be replaced by an error page. Runs sw.js with a fake browser. */
const assert=require("node:assert"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),{test}=require("node:test");
function worker(fetch){
  const on={},store=new Map(),cache={addAll:async()=>{},put:async(q,r)=>{store.set(q.url,r)}};
  const caches={open:async()=>cache,keys:async()=>[],delete:async()=>{},match:async q=>store.get(typeof q==="string"?q:q.url)};
  const self={addEventListener:(n,f)=>{on[n]=f},skipWaiting(){},clients:{claim(){}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../sw.js"),"utf8"),{self,caches,fetch});
  return async url=>{let out;on.fetch({request:{method:"GET",url},respondWith:p=>{out=p}});const r=await out;await new Promise(setImmediate);return r};
}
const reply=(status,name)=>({ok:status<400,status,type:"basic",name,clone(){return this}});
test("an error from the server does not replace the saved copy",async()=>{
  let next=()=>Promise.resolve(reply(200,"good"));
  const get=worker(()=>next());
  assert.equal((await get("/js/app.js")).name,"good");
  next=()=>Promise.resolve(reply(500,"broken"));
  assert.equal((await get("/js/app.js")).status,500);
  next=()=>Promise.reject(new Error("offline"));
  assert.equal((await get("/js/app.js")).name,"good");
});
