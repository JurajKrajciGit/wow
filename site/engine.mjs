export function quote(check,id){const q=check?.quotes?.[id];return Number.isFinite(q?.min)&&q.min>=0?q:null;}
export function money(value){if(value===null||value===undefined||!Number.isFinite(value))return 'Unavailable';const n=Math.round(Math.abs(value)),g=Math.floor(n/10000),s=Math.floor(n%10000/100),c=n%100;return (value<0?'−':'')+[[g,'g'],[s,'s'],[c,'c']].filter(([v])=>v).map(([v,u])=>`${v}${u}`).join(' ')||(n===0?'0c':'Unavailable');}
export function change(now,before){return Number.isFinite(now)&&Number.isFinite(before)&&before>0?(now-before)/before*100:null;}
export function materialCost(id,check,catalog,overrides={},seen=new Set()){
 if(seen.has(id))return null;
 const next=new Set([...seen,id]), direct=Number.isFinite(overrides[id])?overrides[id]:(VENDOR_DEFAULTS[id]??quote(check,id)?.min);
 const recipe=catalog.materials.find(x=>x.id===id)?.recipe;
 if(!recipe)return direct??null;
 const costs=recipe.inputs.map(([item,n])=>{const c=materialCost(item,check,catalog,overrides,next);return c===null?null:c*n;});
 const made=costs.every(x=>x!==null)?costs.reduce((a,b)=>a+b,0)/recipe.output:null;
 return direct===undefined?made:made===null?direct:Math.min(direct,made);
}
export function compare(item,check,catalog,fee=null,overrides={}){
 const finished=quote(check,item.id)?.min??null;
 if(!item.recipe)return {finished,cost:null,saving:null,percent:null,feeKnown:false,advice:finished===null?'No quote':'Buy finished',kind:'neutral'};
 const costs=item.recipe.inputs.map(([id,n])=>{const c=materialCost(id,check,catalog,overrides);return c===null?null:c*n;});
 const cost=costs.every(x=>x!==null)?costs.reduce((a,b)=>a+b,0)/(item.recipe.output||1):null;
 const effectiveFee=item.profession==='Alchemy'?fee:0,feeKnown=effectiveFee!==null;
 const headroom=finished!==null&&cost!==null?finished-cost:null;
 const saving=headroom===null?null:headroom-(effectiveFee??0),percent=saving===null||finished===0?null:saving/finished*100;
 let advice='Incomplete cost',kind='wait';
 if(finished!==null&&cost!==null){if(saving>0){advice=feeKnown?(item.profession==='Alchemy'?'Buy mats · commission':'Craft yourself'):'Commission if fee fits';kind='good';}else{advice='Buy finished';kind='neutral';}}
 else if(finished===null&&cost!==null){advice='Craft price only';kind='wait';}
 return {finished,cost,headroom,saving,percent,feeKnown,advice,kind,fee:effectiveFee};
}
// Base vendor cost in copper PER ITEM, before reputation discounts.
// Crystal/Leaded/Empty Vials and Spring Water are sold in packs of five:
// 25s / 2s / 20c / 25c per pack respectively. Checked 22 Dec 2026:
// https://www.wowhead.com/forever/item=8925
// https://www.wowhead.com/forever/item=3372
// https://www.wowhead.com/forever/item=3371
// https://www.wowhead.com/forever/npc=3186/kwaii
export const VENDOR_DEFAULTS=Object.freeze({8925:500,3372:40,3371:4,159:5});
