import test from 'node:test';
import assert from 'node:assert/strict';
import {findRequestedRun,runProgress,newerHistory,setupScan,WORKFLOW_URL} from '../site/scan.mjs';
const at=Date.parse('2026-12-23T08:00:00Z');
const run=(extra={})=>({id:42,event:'workflow_dispatch',head_branch:'main',created_at:new Date(at).toISOString(),status:'queued',conclusion:null,...extra});
const old={schemaVersion:1,checks:[{observedAt:'2026-12-23T07:00:00Z',scanAt:'2026-12-23T06:02:00Z',quotes:{13463:{min:4200}}}]};
const fresh=()=>({...structuredClone(old),checks:[...structuredClone(old.checks),{observedAt:'2026-12-23T08:01:00Z',scanAt:'2026-12-23T06:02:00Z',recheck:true,quotes:{13463:{min:4300}}}]});

test('only recent manual runs on main are associated with the button',()=>{
 const records=[run({id:1,created_at:'2026-12-23T07:59:00Z'}),run({id:2,event:'push'}),run({id:3,head_branch:'other'}),run({id:'invalid'}),run(),run({id:43,created_at:'2026-12-23T08:00:10Z'})];
 assert.equal(findRequestedRun(records,at).id,43);assert.equal(findRequestedRun([],at),null);
 assert.equal(findRequestedRun(null,at),null);assert.equal(findRequestedRun([null,{}],at),null);
});
test('opening GitHub is not reported as an accepted scan; failure is not success',()=>{
 assert.match(runProgress(null).message,/confirm Run workflow/);
 assert.equal(runProgress(run()).stage,'Scan queued');
 assert.match(runProgress(run({status:'in_progress'})).stage,/Scanning/);
 assert.equal(runProgress(run({status:'completed',conclusion:'failure'})).failed,true);
 assert.equal(runProgress(run({status:'completed',conclusion:'cancelled'})).failed,true);
 assert.match(runProgress(run({status:'completed',conclusion:'success'})).stage,/waiting for site/);
});
test('new checks can reuse an auction scan, but old cached histories never replace newer observations',()=>{
 const next=fresh(),before=JSON.stringify(old);
 assert.equal(newerHistory(old,next),next);assert.equal(next.checks.at(-1).recheck,true);
 assert.equal(newerHistory(next,old),null);assert.equal(newerHistory(old,structuredClone(old)),null);
 assert.equal(JSON.stringify(old),before);
});
test('dropped cloud checks and invalid prices are rejected, without filling missing items',()=>{
 let next=fresh();next.checks.shift();assert.throws(()=>newerHistory(old,next),/preserve/);
 for(const price of [-1,NaN,1.5,true]){next=fresh();next.checks[1].quotes[13463].min=price;assert.throws(()=>newerHistory(old,next),/price/);}
 next=fresh();next.checks[1].quotes={};assert.deepEqual(newerHistory(old,next).checks.at(-1).quotes,{});
 assert.throws(()=>newerHistory(old,{checks:[]}),/time/);
});
function fixture(){
 const elements=new Map();
 const root={querySelector:id=>{if(!elements.has(id))elements.set(id,{textContent:'',hidden:true,disabled:false,href:'',classList:{toggle(){}},listeners:{},addEventListener(name,fn){this.listeners[name]=fn;},click(){this.listeners.click?.();}});return elements.get(id);}};
 return {root,el:id=>root.querySelector(id)};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('scan monitoring performs credential-free GET reads and loads a newly published check',async t=>{
 const {root,el}=fixture(),calls=[];let history=structuredClone(old);
 const controller=setupScan({root,getHistory:()=>history,onHistory:h=>{history=h;},pollMs:1e6,fetcher:async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>url.includes('api.github.com')?{workflow_runs:[]}:fresh()};}});
 t.after(controller.stop);el('#scan-now').click();await flush();
 assert.equal(history.checks.length,2);assert.equal(el('#scan-stage').textContent,'New price check loaded');
 assert.match(el('#scan-message').textContent,/same scan/);assert.equal(el('#scan-stop').hidden,true);
 assert.equal(calls.length,2);assert.ok(calls.every(c=>c.options.credentials==='omit'&&!c.options.method));
 assert.equal(el('#scan-run').href,WORKFLOW_URL);
});
test('a late response cannot overwrite the dashboard after stopping the watcher',async t=>{
 const {root,el}=fixture();let resolvePrices,updates=0;
 const controller=setupScan({root,getHistory:()=>old,onHistory:()=>updates++,pollMs:1e6,fetcher:async url=>({ok:true,json:()=>url.includes('api.github.com')?Promise.resolve({workflow_runs:[]}):new Promise(resolve=>{resolvePrices=resolve;})})});
 t.after(controller.stop);el('#scan-now').click();await flush();el('#scan-stop').click();resolvePrices(fresh());await flush();
 assert.equal(updates,0);assert.equal(el('#scan-stage').textContent,'Stopped watching');
});
