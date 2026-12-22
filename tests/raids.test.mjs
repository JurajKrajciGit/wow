import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {activeBiomes,matchingItems,filterEncounters,raidView} from '../site/raids.mjs';
const data=JSON.parse(readFileSync(new URL('../site/data/raids.json',import.meta.url)));
const boss=id=>data.encounters.find(e=>e.id===id);
const ids=(id,options)=>matchingItems(data,boss(id),options).map(i=>i.id);

test('roster contains 13 Hyjal, 9 Barrow including optional, and Onyxia',()=>{
 assert.equal(data.encounters.length,23);assert.equal(new Set(data.encounters.map(e=>e.id)).size,23);
 assert.deepEqual(data.raids.map(r=>filterEncounters(data,{raid:r.id}).length),[13,9,1]);
 assert.equal(boss('umbrinoth').optional,true);
 for(const e of data.encounters)assert.ok(data.raids.some(r=>r.id===e.raid));
 for(const item of data.items)assert.match(item.url,/^https:\/\/www\.wowhead\.com\/forever\/item=\d+$/);
});
test('snowy Hyjal rooms retain forest, but uncertain marsh does not activate Reed',()=>{
 const anara=boss('anara-chillwind'),hyjal=data.raids[0];
 assert.deepEqual(activeBiomes(hyjal,anara),['Forest / Grassland','Mountainous','Snowy']);
 assert.ok(ids(anara.id).includes(270225));
 assert.ok(!ids('old-gloomlurker').includes(12930));
 assert.ok(ids('old-gloomlurker',{inferred:true}).includes(12930));
 assert.ok(ids('kathris-the-haunted').includes(12930));
});
test('creature bonuses respect exact type, target and Furbolg family',()=>{
 assert.ok(ids('kathris-the-haunted').includes(19812));assert.ok(!ids('anara-chillwind').includes(19812));
 assert.ok(ids('old-gloomlurker').includes(278419));assert.ok(ids('old-gloomlurker').includes(250954));
 assert.ok(!ids('onyxia').includes(250954));assert.ok(ids('onyxia').includes(22268));
 assert.ok(ids('elder-tangleclaw').includes(269741));assert.ok(!ids('bandalar-summit-guardian').includes(269741));
 assert.deepEqual(boss('time-lost-battalion').types,['Humanoid','Giant','Dragonkin','Demon']);
 assert.ok(!ids('time-lost-battalion').includes(250954),'Basaltus is not automatically an Elemental');
 assert.ok(ids('sylvestris-dusksong').includes(291869),'Stormwraith is a Beast, not Humanoid');
 assert.ok(!activeBiomes(data.raids[2],boss('onyxia')).includes('Volcanic'));
});
test('a biome candidate appears once even with overlapping base and room flags',()=>{
 const e={...boss('bandalar-summit-guardian'),room:{confidence:'published',biomes:['Forest / Grassland']}};
 assert.equal(matchingItems(data,e).filter(i=>i.id===270225).length,1);
});
test('evidence preserves cohort, sparse samples and unknowns rather than invented zeroes',()=>{
 assert.equal(boss('nythus-the-dreambound').usage.parses,2);
 assert.equal(boss('the-wild-king').usage,null);
 assert.equal(boss('gharalis-the-abyssal').usage.spec,'Frost');
 assert.equal(boss('chillhowl').usage.faction,'Alliance');
 const view=raidView(data,{query:'Nythus'});assert.match(view.rows[0],/only TWO parses/);
 assert.match(raidView(data,{query:'Wild King'}).rows[0],/Not verified/);
 assert.match(view.context,/no individual report loadout or live refresh was inspected/i);
});
test('search combines raid, boss, biome, type and item names; rendering escapes research text',()=>{
 assert.deepEqual(filterEncounters(data,{raid:'hyjal',query:'Bandalar forest jewel'}).map(e=>e.id),['bandalar-summit-guardian']);
 assert.equal(filterEncounters(data,{raid:'barrow',query:'Bandalar'}).length,0);
 const copy=structuredClone(data);copy.encounters[0].name='<img src=x onerror=alert(1)>';
 const html=raidView(copy).rows.join('');assert.ok(!html.includes('<img src=x'));assert.ok(html.includes('&lt;img'));
 assert.match(raidView(null).rows[0],/could not be loaded/);
});
