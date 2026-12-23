import {setupScan} from './scan.mjs';
import {raidView} from './raids.mjs';
import {quote,money,change,compare,VENDOR_DEFAULTS} from './engine.mjs';
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=s=>{if(!s)return 'Not recorded';const d=new Date(s);return Number.isNaN(+d)?s:new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Prague',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hour12:false}).format(d);};
const url=s=>{try{const u=new URL(s);return /^https?:$/.test(u.protocol)?esc(u.href):'#';}catch{return '#';}};
const currency=n=>`<span class="${n===null?'dim':'money'}">${esc(money(n))}</span>`;
const delta=(a,b)=>{const n=change(a,b);return n===null?'<span class="dim">—</span>':`<span class="${n<0?'positive':n>0?'negative':'dim'}">${n>0?'+':''}${n.toFixed(1)}%</span>`;};
let catalog,history,raidData,view='consumables',settings={fee:null,vendors:{},vendorDefaultsVersion:1};
// Drop pre-default vendor overrides once (including an old accidental zero), but keep the fee.
try{const saved=JSON.parse(localStorage.getItem('raid-desk-settings')||'null');if(saved){settings.fee=Number.isFinite(saved.fee)&&saved.fee>=0?saved.fee:null;if(saved.vendorDefaultsVersion===1)settings.vendors=Object.fromEntries(Object.entries(saved.vendors||{}).filter(([id,v])=>id in VENDOR_DEFAULTS&&Number.isFinite(v)&&v>=0));localStorage.setItem('raid-desk-settings',JSON.stringify(settings));}}catch{}
const itemCell=(item,extra='')=>`<div class="item-cell"><span class="item-symbol" aria-hidden="true">${esc(item.symbol||'✧')}</span><div><a href="https://www.wowhead.com/forever/item=${item.id}" target="_blank" rel="noopener"><strong>${esc(item.name)}</strong></a><small>${esc(extra||item.category||'Crafting material')}</small></div></div>`;
const table=(heads,rows,cls='')=>`<table class="${cls}"><thead><tr>${heads.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.join(''):`<tr><td class="empty" colspan="${heads.length}">No matching items.</td></tr>`}</tbody></table>`;
function render(){
 const checks=history.checks,latest=checks.at(-1),previous=checks.at(-2),query=$('#search').value.toLowerCase(),items=catalog.items.filter(i=>i.name.toLowerCase().includes(query));
 const results=catalog.items.map(i=>compare(i,latest,catalog,settings.fee,settings.vendors));
 $('#item-count').textContent=catalog.items.length;$('#check-count').textContent=checks.length;
 $('#savings-count').textContent=`${results.filter(x=>x.cost!==null&&x.saving>0).length} / ${catalog.items.filter(i=>i.recipe).length}`;
 $('#savings-note').textContent=settings.fee===null?'Potential savings · alchemist fee unknown':'At your configured alchemist fee';
 $('#scan-count').textContent=`${new Set(checks.map(c=>c.scanAt||c.scanLabel||c.observedAt)).size} recorded scan labels · rechecks retained`;
 $('#checked-at').textContent=latest?`${date(latest.observedAt)} · Prague`:'No checks yet';
 $('#scan-at').textContent=latest?`Auction scan: ${date(latest.scanAt)||latest.scanLabel}`:'';
 const scanMs=latest?.scanAt?Date.parse(latest.scanAt):NaN,age=Number.isFinite(scanMs)?(Date.now()-scanMs)/3600000:null;
 const stale=age===null||age>3;
 $('#notice').className=`notice${stale?'':' fresh'}`;
 $('#notice').textContent=!latest?'No price checks saved yet.':stale?`Saved observations, not live prices. ${age===null?'The exact scan time is unavailable.':`Latest auction scan is ${age<24?Math.floor(age)+' hours':Math.floor(age/24)+' days'} old.`} Recheck offers before buying.`:`Auction scan saved ${date(latest.scanAt)} Prague time. Recommendations use observed unit minima; verify depth before buying.`;
 $('#history-limit').hidden=view!=='history';$('#history-kind').hidden=view!=='history';
 const isRaid=view==='raids';
 $('#raid-filter').hidden=!isRaid;$('#raid-context').hidden=!isRaid;
 $('.metrics').hidden=isRaid;$('.check-meta').hidden=isRaid;$('.bottom-note').hidden=isRaid;
 $('#settings-toggle').hidden=isRaid;if(isRaid){$('#settings').hidden=true;$('#settings-toggle').setAttribute('aria-expanded','false');}
 $('#search').placeholder=isRaid?'Boss, biome, type or item…':'Find an item…';
 $('#search').setAttribute('aria-label',isRaid?'Search bosses, biomes, types or items':'Search items');
 $('.intro h1').innerHTML=isRaid?'Boss gear swaps<span>.</span>':'My consumables<span>.</span>';
 $('.intro p').textContent=isRaid?'Know the encounter. Check the biome. Pack the right swaps.':'Your supplies. Every price check. A clearer buying decision.';
 let heads=[],rows=[],foot='';
 if(isRaid){
  $('#view-title').textContent='Boss → biome → gear';$('#view-description').textContent='Phase 1 mage swaps, with Fire-first usage evidence. Search any boss, type, biome or candidate item.';
  $('#notice').className='notice';$('#notice').textContent=raidData?`Raid research reviewed ${raidData.reviewedOn}. Log percentages are indexed snapshots, not a live WCL report inspection. Auction refreshes do not update this table.`:'Raid research unavailable; price checks are still available in the other tabs.';
  const result=raidView(raidData,{raid:$('#raid-filter').value,query});
  heads=result.heads;rows=result.rows;foot=result.foot;$('#raid-context').innerHTML=result.context;
 }else if(view==='consumables'){
  $('#view-title').textContent='Craft or buy?';$('#view-description').textContent='Your 14 consumables. Full ingredient costs, transparent fees, practical choices.';
  heads=['My consumable','Buy finished','Previous check','Craft materials','Saving / margin','Recommendation'];
  rows=items.map(i=>{const r=compare(i,latest,catalog,settings.fee,settings.vendors),old=quote(previous,i.id)?.min??null;
   let note=i.recipe?(r.cost===null?'Missing ingredient quote':i.profession==='Alchemy'?'All inputs · commission':'All inputs · your profession'):'Bought / looted · no recipe';
   const detail=i.recipe?i.recipe.inputs.map(([id,n])=>`${n} × ${catalog.materials.find(m=>m.id===id)?.name||id}`).join(' + '):'No deterministic crafting recipe';
   return `<tr><td>${itemCell(i,i.charges?`${i.category} · ${i.charges} charges per bottle`:i.category)}</td><td>${currency(r.finished)}<span class="subtext">${quote(latest,i.id)?.unitsAtMin!=null?esc(quote(latest,i.id).unitsAtMin)+' at minimum':'Minimum depth unknown'}</span></td><td>${currency(old)}<span class="subtext">${delta(r.finished,old)}</span></td><td title="${esc(detail)}">${i.recipe?currency(r.cost):'<span class="dim">N/A</span>'}<span class="subtext">${esc(note)}</span></td><td>${r.saving===null?'<span class="dim">—</span>':`<span class="${r.saving>0?'positive':r.saving<0?'negative':'dim'}">${esc(money(r.saving))}${r.percent!==null?' · '+r.percent.toFixed(1)+'%':''}</span><span class="subtext">${r.feeKnown?'After fee':'Before fee · not net saving'}</span>`}</td><td><span class="badge ${r.kind==='good'?'':r.kind==='wait'?'wait':'neutral'}">${esc(r.advice)}</span>${!r.feeKnown&&r.headroom>0?`<span class="subtext">Fee must be below ${esc(money(r.headroom))}</span>`:''}${i.recipe&&r.feeKnown&&r.fee>0?`<span class="subtext">Fee ${esc(money(r.fee))} included</span>`:''}</td></tr>`;});
  foot='Margins are personal-use savings, not resale profit. A blank alchemist fee shows savings BEFORE fee and the break-even fee. Vials and spring water use base vendor prices before reputation discounts; other ingredients use observed AH minima. Custom prices override vendor defaults. Food/oil assume you can craft the known recipe yourself. Hover the material cost for ingredients.';
 }else if(view==='history'){
  const limit=Number($('#history-limit').value),visible=limit?checks.slice(-limit):checks,materialView=$('#history-kind').value==='materials';
  $('#view-title').textContent=materialView?'Material price history':'Every check, side by side';$('#view-description').textContent='Actual saved prices per check. Missing observations are never filled forward.';
  const selected=materialView?catalog.materials.filter(i=>i.name.toLowerCase().includes(query)):items;
  heads=['Item',...visible.map(c=>`<span class="check-heading">${esc(date(c.observedAt))}<small>${c.recheck?'Same scan · recheck':c.scanAt?'Scan '+esc(date(c.scanAt)):'Exact scan time unrecorded'}</small></span>`),'Latest change'];
  rows=selected.map(i=>`<tr><td>${itemCell(i)}</td>${visible.map(c=>`<td>${currency(quote(c,i.id)?.min??null)}</td>`).join('')}<td>${delta(quote(latest,i.id)?.min??null,quote(previous,i.id)?.min??null)}</td></tr>`);
  foot=`${visible.length} of ${checks.length} saved checks displayed, in observation order. All times Europe/Prague. A recheck may add item coverage without a new market scan. Columns do not represent daily averages.`;
 }else if(view==='materials'){
  $('#view-title').textContent='Only the ingredients you need';$('#view-description').textContent='Herbs, fish, dust and vials for your selected consumables.';
  heads=['Material','Current AH price','Previous check','Screenshot baseline','Since baseline','Available / at min'];
  rows=catalog.materials.filter(i=>i.name.toLowerCase().includes(query)).map(i=>{const q=quote(latest,i.id),old=quote(previous,i.id)?.min??null,base=history.baseline?.[i.id]?.min??null;return `<tr><td>${itemCell(i,i.recipe?'Intermediate · can be crafted':i.category)}</td><td>${currency(q?.min??null)}${VENDOR_DEFAULTS[i.id]!=null?`<span class="subtext">${settings.vendors[i.id]!=null?'Your vendor':'Base vendor'}: ${money(settings.vendors[i.id]??VENDOR_DEFAULTS[i.id])}</span>`:''}</td><td>${currency(old)}<span class="subtext">${delta(q?.min??null,old)}</span></td><td>${currency(base)}<span class="subtext">${base!==null?'21 Dec 2026 · screenshot':'No screenshot quote'}</span></td><td>${delta(q?.min??null,base)}</td><td>${q?.quantity!=null?Number(q.quantity).toLocaleString('en-GB'):'—'}<span class="subtext">${q?.unitsAtMin!=null?Number(q.unitsAtMin).toLocaleString('en-GB')+' at minimum':'Minimum depth unknown'}</span></td></tr>`;});
  foot='Total listed stock is not the quantity available at the lowest price. Fire Oil costs use the cheaper fully priced option: buy oil, or craft 2 oil from 2 Firefin Snapper + 1 Empty Vial. Any alchemist fee must cover all intermediate steps.';
 }else{
  $('#view-title').textContent='A source for every observation';$('#view-description').textContent='Keep the market scan separate from when the check was made.';
  heads=['Check made · Prague','Underlying auction scan','Observation','Source'];
  rows=checks.map(c=>`<tr><td>${esc(date(c.observedAt))}<span class="subtext">${esc(c.observedAt)}</span></td><td>${esc(c.scanAt?date(c.scanAt):c.scanLabel||'Not recorded')}<span class="subtext">${esc(c.scanAt||'Source display label only')}</span></td><td><span class="badge ${c.recheck?'wait':'neutral'}">${c.recheck?'Same scan recheck':'Saved observation'}</span><span class="subtext">${Object.keys(c.quotes).length} priced items</span></td><td><a class="source-link" href="${url(c.source)}" target="_blank" rel="noopener">Open auction source ↗</a></td></tr>`);
  foot='GitHub Actions collects your selected-item prices and publishes new checks at 08:00 and 20:00 Europe/Prague (GitHub may delay a run). No local computer or approval clicks are needed. Earlier checks were imported from your local history. Prices shown are saved scans, not live browser quotes. Reference design: kompicka.github.io/raid-consumable-demand/; data and recipe scope are your own.';
 }
 $('#table-container').innerHTML=table(heads,rows,view==='history'?'history-table':isRaid?'raid-table':'');$('#table-footnote').textContent=foot;
}
async function main(){
 try{const responses=await Promise.all(['./data/catalog.json','./data/history.json'].map(p=>fetch(p,{cache:'no-store'})));if(responses.some(r=>!r.ok))throw new Error('Data files could not be loaded');[catalog,history]=await Promise.all(responses.map(r=>r.json()));
  raidData=await fetch('./data/raids.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
  $('#raid-filter').insertAdjacentHTML('beforeend',(raidData?.raids||[]).map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join(''));
  $('#raid-filter').addEventListener('change',render);
  $('#history-limit').insertAdjacentHTML('beforebegin','<select id="history-kind" aria-label="History item type" hidden><option value="consumables">My consumables</option><option value="materials">My materials</option></select>');
  document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>{view=b.dataset.view;document.querySelectorAll('.tab').forEach(t=>{t.classList.toggle('active',t===b);if(t===b)t.setAttribute('aria-current','page');else t.removeAttribute('aria-current');});globalThis.history.replaceState(null,'',`#${view}`);render();}));
  $('#search').addEventListener('input',render);$('#history-limit').addEventListener('change',render);$('#history-kind').addEventListener('change',render);
  $('#settings-toggle').addEventListener('click',()=>{const p=$('#settings');p.hidden=!p.hidden;$('#settings-toggle').setAttribute('aria-expanded',String(!p.hidden));});
  const fee=$('#crafter-fee');fee.value=settings.fee===null?'':settings.fee/100;
  const persist=()=>{try{localStorage.setItem('raid-desk-settings',JSON.stringify(settings));}catch{}render();};
  fee.addEventListener('input',()=>{const v=fee.valueAsNumber;settings.fee=Number.isFinite(v)&&v>=0?Math.round(v*100):null;persist();});
  const fillVendorInputs=()=>document.querySelectorAll('[data-vendor]').forEach(input=>{input.value=(settings.vendors[input.dataset.vendor]??VENDOR_DEFAULTS[input.dataset.vendor])/100;});
  fillVendorInputs();
  document.querySelectorAll('[data-vendor]').forEach(input=>{const id=input.dataset.vendor;input.addEventListener('input',()=>{const v=input.valueAsNumber;if(Number.isFinite(v)&&v>=0)settings.vendors[id]=Math.round(v*100);else delete settings.vendors[id];persist();});input.addEventListener('blur',()=>{if(input.value==='')input.value=VENDOR_DEFAULTS[id]/100;});});
  $('#reset-settings').addEventListener('click',()=>{settings={fee:null,vendors:{},vendorDefaultsVersion:1};fee.value='';fillVendorInputs();persist();});setupScan({getHistory:()=>history,onHistory:next=>{history=next;render();}});const initialTab=[...document.querySelectorAll('.tab')].find(b=>b.dataset.view===location.hash.slice(1));if(initialTab)initialTab.click();else render();
 }catch(error){$('#notice').textContent='Could not load the saved price data. Try reloading, or download the history using the footer link.';$('#table-container').innerHTML='<p class="empty">Price data unavailable. No buying recommendation can be made.</p>';console.error(error);}
}main();
