const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=(href,label)=>{try{const u=new URL(href);if(!/^https?:$/.test(u.protocol))return esc(label);return `<a class="source-link" href="${esc(u.href)}" target="_blank" rel="noopener">${esc(label)}</a>`;}catch{return esc(label);}};

export function activeBiomes(raid,encounter){
 return [...new Set([...raid.biomes,...(encounter.room?.confidence==='published'?encounter.room.biomes:[])])];
}
export function matchingItems(data,encounter,{inferred=false}={}){
 const raid=data.raids.find(r=>r.id===encounter.raid);
 const biomes=inferred?[...activeBiomes(raid,encounter),...(encounter.room?.biomes||[])]:activeBiomes(raid,encounter);
 return data.items.filter(item=>item.rule.biome?biomes.includes(item.rule.biome):item.rule.type?encounter.types.includes(item.rule.type):item.rule.family===encounter.family);
}
export function filterEncounters(data,{raid='',query=''}={}){
 const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
 return data.encounters.filter(e=>{
  if(raid&&e.raid!==raid)return false;
  const r=data.raids.find(r=>r.id===e.raid);
  const text=[r.name,e.name,...e.types,e.family||'',...activeBiomes(r,e),e.room?.name||'',...(e.room?.biomes||[]),...matchingItems(data,e,{inferred:true}).map(i=>i.name),e.usage?.spec||'',e.targetNote||''].join(' ').toLowerCase();
  return words.every(w=>text.includes(w));
 });
}
const badge=(label,inferred=false)=>`<span class="biome-tag${inferred?' inferred':''}">${esc(label)}${inferred?' ?':''}</span>`;
function gearCell(data,e){
 const active=matchingItems(data,e),activeIds=new Set(active.map(i=>i.id));
 const possible=matchingItems(data,e,{inferred:true}).filter(i=>!activeIds.has(i.id));
 const card=i=>`<div class="gear-candidate">${link(i.url,i.name)}<span class="subtext">${esc(i.slot)} · ${esc(i.effect)}</span><details><summary>Get it / item notes</summary><p>${esc(i.obtain)}${i.note?'<br>'+esc(i.note):''}${(i.sourceKeys||[]).map(key=>'<br>'+link(data.sources[key].url,data.sources[key].label)).join('')}</p></details></div>`;
 return `${active.length?active.map(card).join(''):'<span class="dim">Keep your normal mage set; no verified matching bonus in this shortlist.</span>'}${possible.length?`<details class="room-candidates"><summary>Only if room biome is confirmed (${possible.length})</summary>${possible.map(card).join('')}</details>`:''}`;
}
function usageCell(usage){
 if(!usage)return '<span class="badge neutral">Not verified</span><span class="subtext">No usable boss-specific snapshot retrieved. This does not mean nobody uses the item.</span>';
 const tiny=usage.parses!==null&&usage.parses<100;
 return `<span class="badge ${tiny?'wait':'neutral'}">${esc(usage.spec)} · ${esc(usage.faction)}${tiny?' · small sample':''}</span>${usage.combo?`<p class="usage-combo">${esc(usage.combo)} <strong>${esc(usage.pct)}%</strong></p><span class="subtext">Most common pair in this snapshot${usage.parses===2?' — only TWO parses':''}</span>`:''}${usage.individuals.length?`<div class="usage-items">${usage.individuals.map(([name,pct])=>`<span>${esc(name)} <b>${esc(pct)}%</b></span>`).join('')}</div>`:''}<details><summary>Indexed evidence${usage.parses!==null?' · n='+Number(usage.parses).toLocaleString('en-GB'):' · n unavailable'}</summary><p>${link(usage.url,'Open Archon / Warcraft Logs statistics')}<br>${esc(usage.cohort)} · ${usage.windowDays}-day window.<br>Index crawl label at research: ${esc(usage.indexCrawl)}. Live update time not verified.${usage.note?'<br>'+esc(usage.note):''}</p></details>`;
}
export function raidView(data,filters={}){
 if(!data)return {heads:['Raid gear'],rows:['<tr><td class="empty">Raid research could not be loaded. Reload to try again; price data is unaffected.</td></tr>'],context:'',foot:'No raid recommendation is available without the research dataset.'};
 const encounters=filterEncounters(data,filters);
 const rows=encounters.map(e=>{
  const raid=data.raids.find(r=>r.id===e.raid),biomes=activeBiomes(raid,e);
  const inferred=e.room?.confidence==='inferred'?e.room.biomes.filter(b=>!biomes.includes(b)):[];
  return `<tr><td>${link(data.sources[raid.rosterSource].url,raid.name)}<span class="subtext">${raid.size} players</span></td><td><strong>${esc(e.name)}</strong>${e.optional?'<span class="subtext">Optional · reputation gated</span>':''}<details><summary>Boss sources</summary><p>${link(data.sources.biome.url,'Area / creature mapping')}<br>${link(raid.logsUrl,'Warcraft Logs zone rankings')}${e.room?.source&&e.room.source!=='biome'?'<br>'+link(data.sources[e.room.source].url,'Room corroboration'):''}${(e.sourceKeys||[]).map(key=>'<br>'+link(data.sources[key].url,data.sources[key].label)).join('')}${e.id==='bandalar-summit-guardian'?'<br>'+link(data.sources.bandalar.url,'Wowhead NPC type'):''}</p></details></td><td><div class="biome-tags">${biomes.map(b=>badge(b)).join('')}${inferred.map(b=>badge(b,true)).join('')}</div>${e.room?`<span class="subtext">${esc(e.room.name)}${e.room.confidence==='inferred'?' · room match inferred':' · published room match'}</span>`:''}</td><td>${e.types.map(t=>badge(t)).join('')}${e.family?`<span class="subtext">Family: ${esc(e.family)}</span>`:''}${e.targetNote?`<span class="subtext">${esc(e.targetNote)}</span>`:''}</td><td>${gearCell(data,e)}</td><td>${usageCell(e.usage)}</td></tr>`;
 });
 const verified=data.encounters.filter(e=>e.usage).length;
 const context=`<div class="raid-summary"><span class="badge neutral">${encounters.length} / ${data.encounters.length} encounters</span><span class="badge neutral">${data.items.length} conditional candidates</span><span class="badge neutral">${verified} boss usage snapshots</span><span class="dim">Reviewed ${esc(data.reviewedOn)} · manual research</span></div><p><strong>Choose candidates, not an automatic BiS set.</strong> Match the boss and area below, then compare your complete gear: hit, crit, set bonuses and proc uptime still matter. These are alternatives; you cannot equip every listed trinket together.</p><p><strong>Biome evidence:</strong> solid tags are published area mappings, not our in-game test. Dashed “?” tags are inferred rooms and do not activate the main shortlist. Biomes can overlap; Snowy does not remove Forest. ${link(data.sources.biome.url,'Datamine source')}.</p><p><strong>Log evidence:</strong> ${esc(data.logMethod)} ${link(data.sources.logs.url,'WCL / Archon source')}. No usable snapshot is marked “Not verified”, never 0%.</p><details><summary>Research method, limits and disputed items</summary><p>${esc(data.method)}</p><p>${esc(data.freshness)}</p>${data.excluded.map(i=>`<p>${link(i.url,i.name)} — ${esc(i.reason)}</p>`).join('')}</details>`;
 return {heads:['Raid','Boss','Biomes','Creature type','Mage swap candidates','Observed mage trinkets · indexed'],rows,context,foot:'Item links use Wowhead Forever LIVE. Only matching conditional bonuses from the researched shortlist are shown, not every possible upgrade. Creature bonuses affect that target, not all adds. Popularity is not proof of optimal DPS; small and mixed-faction/spec samples are labelled. Live WCL report gear remains unverified.'};
}
