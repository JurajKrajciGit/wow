"""Export only the selected supplies and saved market observations; no network calls."""
import argparse
import json
import re
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
DEFINITIONS = [
 (13512, 'Flask of Supreme Power', 'Flask', 'Alchemy', [(13463,20),(13465,6),(13468,1),(8925,1)]),
 (13454, 'Greater Arcane Elixir', 'Spell power', 'Alchemy', [(13463,2),(13465,1),(8925,1)]),
 (13452, 'Elixir of the Mongoose', 'Critical strike', 'Alchemy', [(13465,2),(13466,2),(8925,1)]),
 (6373, 'Elixir of Fire Power', 'Fire power', 'Alchemy', [(6371,2),(3356,1),(3372,1)]),
 (250341, 'Greater Mageblood Elixir', 'Mana regeneration', 'Alchemy', [(8839,2),(8836,1),(8925,1)]),
 (250329, 'Elixir of the Phalanx', 'Optional survival', 'Alchemy', [(13464,2),(8838,2),(8925,1)]),
 (13933, 'Lobster Stew', 'Food', 'Cooking', [(13888,1),(159,1)]),
 (20750, 'Wizard Oil', 'Weapon oil', 'Enchanting', [(16204,3),(4625,2),(8925,1)]),
 (277500, 'Scroll of Imbue Greater Flame', 'Staff imbue', None, None),
 (277493, 'Scroll of Cat Familiar', 'Familiar', None, None),
 (21151, 'Rumsey Rum Black Label', 'Stamina', None, None),
 (13444, 'Major Mana Potion', 'Mana potion', 'Alchemy', [(13463,2),(13467,1),(8925,1)]),
 (250937, 'Major Spellblasting Potion', 'Burst potion', 'Alchemy', [(13463,2),(13465,1),(8925,1)]),
 (250954, 'Potion of Elemental Purging', 'Elemental targets', 'Alchemy', [(4625,2),(3819,2),(8925,1)]),
]
MATERIALS = {
13463:('Dreamfoil','Herb'),13465:('Mountain Silversage','Herb'),13468:('Black Lotus','Herb'),
13466:('Plaguebloom','Herb'),3356:('Kingsblood','Herb'),8839:('Blindweed','Herb'),8836:("Arthas' Tears",'Herb'),
13464:('Golden Sansam','Herb'),8838:('Sungrass','Herb'),13467:('Icecap','Herb'),4625:('Firebloom','Herb'),3819:('Wintersbite','Herb'),
6371:('Fire Oil','Intermediate'),6359:('Firefin Snapper','Fish'),3371:('Empty Vial','Vendor supply'),3372:('Leaded Vial','Vendor supply'),
8925:('Crystal Vial','Vendor supply'),13888:('Darkclaw Lobster','Fish'),159:('Refreshing Spring Water','Vendor supply'),16204:('Illusion Dust','Enchanting material')}

def export(workspace):
    master=(workspace/'fire-mage-consumables.md').read_text(encoding='utf-8-sig')
    section=master.split('## My 14 consumables',1)[1].split('### Use together',1)[0]
    selected=[int(x) for x in re.findall(r'\]\(https://www.wowhead.com/forever/item=(\d+)\)',section)]
    known={x[0]:x for x in DEFINITIONS}
    if len(selected)!=len(set(selected)) or set(selected)!=set(known):
        raise ValueError('Master selection changed: review the catalog recipes before publishing.')
    raw=json.loads((workspace/'consumable-price-history.json').read_text(encoding='utf-8-sig'))
    allowed=set(selected)|set(MATERIALS)
    checks=[]
    for snap in raw.get('snapshots',[]):
        prices={}
        for id, q in snap.get('items',{}).items():
            if int(id) in allowed and isinstance(q.get('minBuyout'),(int,float)):
                prices[id]={'min':q['minBuyout'],'median':q.get('median'),'quantity':q.get('quantity'),'unitsAtMin':q.get('unitsAtMin')}
        for key in ('herbs','finished_consumables'):
            for q in snap.get(key,[]):
                id=int(q['id']); price=q.get('min_copper',q.get('min'))
                if id in allowed and isinstance(price,(int,float)):
                    prices[str(id)]={'min':price,'median':q.get('median_copper',q.get('median')),'quantity':q.get('total_listed',q.get('qty')),'unitsAtMin':q.get('unitsAtMin')}
        checks.append({'observedAt':snap['observed_at'],'scanAt':snap.get('captured_at'),'scanLabel':snap.get('source_scan_label'),'source':snap.get('source'),'recheck':'same underlying scan' in snap.get('note','').lower(),'quotes':prices})
    checks.sort(key=lambda c:c['observedAt'])
    if not checks: raise ValueError('No saved checks found')
    items=[]
    for id in selected:
        _,name,category,profession,inputs=known[id]
        items.append({'id':id,'name':name,'category':category,'profession':profession,'symbol':'✦' if id==13512 else '⌁' if profession=='Alchemy' else '✧','recipe':{'inputs':inputs,'output':1} if inputs else None,**({'charges':5} if id==20750 else {})})
    materials=[{'id':id,'name':name,'category':cat,**({'recipe':{'inputs':[(6359,2),(3371,1)],'output':2}} if id==6371 else {})} for id,(name,cat) in MATERIALS.items()]
    baseline={str(q['id']):{'min':q['screenshot_min_copper'],'date':raw['baseline']['date'],'source':'User Auctionator screenshot; capture time unknown'} for q in raw.get('baseline',{}).get('herbs',[]) if q['id'] in allowed}
    target=REPO/'site'/'data';target.mkdir(parents=True,exist_ok=True)
    # Cloud collection can add checks that do not exist in the old local source.
    # Keep every saved observation immutable when importing a local history.
    published=target/'history.json'
    if published.exists():
        existing=json.loads(published.read_text(encoding='utf-8-sig'))
        by_time={c['observedAt']:c for c in existing.get('checks',[])}
        for check in checks:
            by_time.setdefault(check['observedAt'],check)
        checks=sorted(by_time.values(),key=lambda c:c['observedAt'])
    for name,obj in [('catalog.json',{'market':'WoW Forever / EU / PvP / Horde','recipeCheckedAt':'2026-12-21','items':items,'materials':materials}),('history.json',{'schemaVersion':1,'baseline':baseline,'checks':checks})]:
        (target/name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(f'Exported {len(items)} selected consumables, {len(materials)} materials and {len(checks)} checks.')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workspace',type=Path,default=REPO.parent)
    args=parser.parse_args();export(args.workspace.resolve())
