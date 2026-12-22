import {readFileSync,appendFileSync} from 'node:fs';
import {compare,money,quote} from '../site/engine.mjs';
const catalog=JSON.parse(readFileSync(new URL('../site/data/catalog.json',import.meta.url)));
const history=JSON.parse(readFileSync(new URL('../site/data/history.json',import.meta.url)));
const latest=history.checks.at(-1),previous=history.checks.at(-2);
let text='\n## My consumables: craft or buy?\n\n';
text+='| Consumable | Finished | Previous check | Materials incl. vials | Saving before alchemist fee | Advice |\n|---|---:|---:|---:|---:|---|\n';
for(const item of catalog.items){const r=compare(item,latest,catalog);text+=`| ${item.name} | ${money(r.finished)} | ${money(quote(previous,item.id)?.min??null)} | ${item.recipe?money(r.cost):'N/A'} | ${r.saving===null?'N/A':money(r.saving)+(r.percent===null?'':` (${r.percent.toFixed(1)}%)`)} | ${r.advice}${!r.feeKnown&&r.headroom>0?' · fee below '+money(r.headroom):''} |\n`;}
text+='\nAlchemist fee is unknown; displayed savings are before that fee. Vials and spring water use base vendor prices before reputation discounts: Crystal Vial 5s, Leaded Vial 40c, Empty Vial 4c, water 5c each. Food and oil use your own professions. Confirm minimum-price depth before buying. [Full per-check history](https://jurajkrajcigit.github.io/wow/).\n';
if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,text);else console.log(text);
