export const WORKFLOW_URL='https://github.com/JurajKrajciGit/wow/actions/workflows/pages.yml';
export const RUNS_URL='https://api.github.com/repos/JurajKrajciGit/wow/actions/workflows/pages.yml/runs?event=workflow_dispatch&branch=main&per_page=5';

export function findRequestedRun(runs,startedAt){
 return (Array.isArray(runs)?runs:[]).filter(r=>r&&r.event==='workflow_dispatch'&&r.head_branch==='main'&&Number.isSafeInteger(r.id)&&r.id>0&&Date.parse(r.created_at)>=startedAt-15000).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at))[0]||null;
}
export function runProgress(run){
 if(!run)return {stage:'Waiting for GitHub',message:'In the GitHub tab, choose Run workflow, keep main selected, then confirm Run workflow. Sign in if asked. This page will load the result automatically.'};
 if(run.status!=='completed')return {stage:run.status==='in_progress'?'Scanning and publishing…':'Scan queued',message:'GitHub is collecting your selected consumables and materials, saving the check and publishing the dashboard. You can leave this tab open.'};
 if(run.conclusion!=='success')return {stage:'Scan did not complete',message:`GitHub reported ${run.conclusion||'an unknown result'}. Your last saved prices remain available. Open the run for details.`,done:true,failed:true};
 return {stage:'Scan finished · waiting for site',message:'GitHub finished successfully. Waiting for the newly published price history; the source may still return the same underlying auction scan.'};
}
// Only accept a newer, complete cloud history. Never replace history with an
// older cached response or manufacture a new observation from existing quotes.
export function newerHistory(current,candidate){
 if(!candidate||!Array.isArray(candidate.checks)||!Array.isArray(current.checks))throw new Error('Invalid price history');
 const next=candidate.checks.at(-1),last=current.checks.at(-1);
 if(!next||!Number.isFinite(Date.parse(next.observedAt)))throw new Error('Invalid observation time');
 if(last&&Date.parse(next.observedAt)<=Date.parse(last.observedAt))return null;
 const retained=new Map(candidate.checks.map(c=>[c.observedAt,JSON.stringify(c)]));
 if(!current.checks.every(c=>retained.get(c.observedAt)===JSON.stringify(c)))throw new Error('Published history does not preserve previous checks');
 for(const c of candidate.checks){
  if(!Number.isFinite(Date.parse(c.observedAt))||!c.quotes||typeof c.quotes!=='object'||Array.isArray(c.quotes))throw new Error('Invalid saved check');
  if(Object.values(c.quotes).some(q=>!q||!Number.isSafeInteger(q.min)||q.min<0))throw new Error('Invalid saved price');
 }
 return candidate;
}

export function setupScan({getHistory,onHistory,root=document,fetcher=fetch,pollMs=30000,maxWaitMs=20*60*1000}){
 const $=s=>root.querySelector(s),button=$('#scan-now'),panel=$('#scan-status'),stage=$('#scan-stage'),message=$('#scan-message'),runLink=$('#scan-run'),check=$('#scan-check'),stop=$('#scan-stop');
 let generation=0,timer=null,startedAt=0,watchAt=0,busy=false;
 const show=state=>{stage.textContent=state.stage;message.textContent=state.message;panel.classList.toggle('scan-error',!!state.failed);};
 const halt=()=>{generation++;clearTimeout(timer);timer=null;busy=false;check.disabled=false;stop.hidden=true;};
 async function tick(version){
  if(version!==generation||busy)return;
  busy=true;check.disabled=true;clearTimeout(timer);
  const json=async path=>{const r=await fetcher(path,{cache:'no-store',credentials:'omit',headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});if(!r.ok)throw new Error(`HTTP ${r.status}`);return r.json();};
  const [runs,prices]=await Promise.allSettled([json(RUNS_URL),json(`./data/history.json?check=${Date.now()}`)]);
  if(version!==generation)return;
  busy=false;check.disabled=false;
  const run=runs.status==='fulfilled'?findRequestedRun(runs.value?.workflow_runs,startedAt):null;
  runLink.href=run?`https://github.com/JurajKrajciGit/wow/actions/runs/${run.id}`:WORKFLOW_URL;
  runLink.textContent=run?'Open GitHub run ↗':'Open GitHub · Run workflow ↗';
  let updated=null;
  if(prices.status==='fulfilled'){
   try{updated=newerHistory(getHistory(),prices.value);if(updated)onHistory(updated);}catch{ /* Keep the last known valid history. */ }
  }
  const state=runProgress(run);
  if(state.failed){show(state);halt();return;}
  if(updated){
   const latest=updated.checks.at(-1);
   show({stage:'New price check loaded',message:`Tables and history are updated.${latest.recheck?' The auction source returned the same scan; this is labelled as a recheck.':' The underlying auction scan time is shown above.'}${run?.status==='completed'?' GitHub scan and publication finished.':''}`});
   halt();return;
  }
  if(Date.now()-watchAt>=maxWaitMs){show({stage:'Stopped waiting',message:'No newer published price check was available within 20 minutes. Your old prices are unchanged. Open GitHub to check or start the workflow, then choose Check result.',failed:true});halt();return;}
  if(runs.status==='rejected')show({stage:'Watching for published prices',message:'GitHub status is temporarily unavailable or rate-limited. Published history is still being checked. If you have not started the scan, use Open GitHub · Run workflow.'});
  else show(state);
  timer=setTimeout(()=>tick(version),pollMs);
 }
 // A real link keeps GitHub authentication in GitHub and needs no public token.
 // Opening the workflow is NOT described as a successful dispatch.
 button.addEventListener('click',()=>{
  halt();startedAt=watchAt=Date.now();const version=generation;panel.hidden=false;stop.hidden=false;runLink.href=WORKFLOW_URL;runLink.textContent='Open GitHub · Run workflow ↗';show(runProgress(null));tick(version);
 });
 check.addEventListener('click',()=>{if(!timer&&!busy){generation++;watchAt=Date.now();stop.hidden=false;}tick(generation);});
 stop.addEventListener('click',()=>{halt();show({stage:'Stopped watching',message:'This only stops dashboard refresh checks; it does not cancel a GitHub scan. Choose Check result to resume.'});});
 return {stop:halt};
}
