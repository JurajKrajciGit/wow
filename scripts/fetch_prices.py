"""Append one validated EU PvP Horde price check using wow.gg's public page feed."""
import json
import math
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

REPO = Path(__file__).resolve().parents[1]
MARKET = 'forever.pvp.horde.eu'
# Observed as the data origin used by the public wow.gg auction page on 22 Dec 2026.
# No authentication, session cookies, API keys or personal tokens are sent.
FEED = 'https://72.56.65.170.sslip.io/api/forever/ah/prices'
SOURCE = 'https://wow.gg/auction-house/forever?region=eu&ruleset=pvp&faction=horde'


def parse_time(value):
    parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if parsed.tzinfo is None:
        raise ValueError('Scan timestamp has no timezone')
    return parsed.astimezone(timezone.utc)


def number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) and 0 <= value <= 10**12


def build_check(payload, catalog, prior, now):
    if not isinstance(payload, dict) or payload.get('market') != MARKET:
        raise ValueError('Price feed returned the wrong market or invalid payload')
    captured = payload.get('capturedAt')
    scan = parse_time(captured)
    if scan > now + timedelta(minutes=5):
        raise ValueError('Price feed scan timestamp is in the future')
    allowed = {str(i['id']) for i in catalog['items'] + catalog['materials']}
    items = payload.get('items')
    if not isinstance(items, dict):
        raise ValueError('Price feed items must be an object')
    quotes = {}
    for id, item in items.items():
        if id not in allowed:
            continue
        if not isinstance(item, dict) or not number(item.get('minBuyout')):
            raise ValueError(f'Invalid minimum price for selected item {id}')
        if int(item['minBuyout']) != item['minBuyout']:
            raise ValueError('Prices must be whole copper')
        q = {'min': int(item['minBuyout'])}
        for src, dst in [('median', 'median'), ('quantity', 'quantity'), ('unitsAtMin', 'unitsAtMin')]:
            v = item.get(src)
            if v is not None and not number(v):
                raise ValueError(f'Invalid {src} for item {id}')
            q[dst] = v
        quotes[id] = q
    if not quotes:
        raise ValueError('Price feed returned no selected items; history was not changed')
    return {
        'observedAt': now.isoformat(timespec='seconds').replace('+00:00', 'Z'),
        'scanAt': captured,
        'scanLabel': None,
        'source': SOURCE,
        'recheck': any(c.get('scanAt') and parse_time(c['scanAt']) == scan for c in prior),
        'stale': now - scan > timedelta(hours=6),
        'collector': 'GitHub Actions' if os.environ.get('GITHUB_ACTIONS') else 'Manual collector',
        'quotes': quotes,
    }


def main():
    catalog = json.loads((REPO/'site/data/catalog.json').read_text(encoding='utf-8-sig'))
    history_path = REPO/'site/data/history.json'
    history = json.loads(history_path.read_text(encoding='utf-8-sig'))
    ids = sorted({i['id'] for i in catalog['items'] + catalog['materials']})
    endpoint = FEED + '?' + urlencode({'market': MARKET, 'ids': ','.join(map(str, ids))})
    request = Request(endpoint, headers={'User-Agent': 'RaidDesk/1.0 (+https://github.com/JurajKrajciGit/wow)', 'Accept': 'application/json'})
    with urlopen(request, timeout=45) as response:
        body = response.read(2_000_001)
        if len(body) > 2_000_000:
            raise ValueError('Unexpectedly large price-feed response')
        payload = json.loads(body)
    now = datetime.now(timezone.utc)
    check = build_check(payload, catalog, history['checks'], now)
    # Build and validate everything before replacing the file. Earlier checks stay intact.
    history['checks'].append(check)
    encoded = json.dumps(history, ensure_ascii=False, indent=2) + '\n'
    temp = history_path.with_suffix('.json.tmp')
    temp.write_text(encoded, encoding='utf-8')
    temp.replace(history_path)
    print(f"Saved {len(check['quotes'])} prices; scan {check['scanAt']}; repeated={check['recheck']}")
    if check['stale']:
        print('::warning::Auction source scan is older than six hours. Quotes are marked stale.')
    summary = os.environ.get('GITHUB_STEP_SUMMARY')
    if summary:
        with open(summary, 'a', encoding='utf-8') as f:
            f.write(f"## Price check saved\n\n- Market: **WoW Forever / EU / PvP / Horde**\n- Checked: {check['observedAt']}\n- Auction scan: {check['scanAt']}\n- Priced items: {len(check['quotes'])}\n- Same-scan recheck: {check['recheck']}\n- [Open dashboard](https://jurajkrajcigit.github.io/wow/)\n")


if __name__ == '__main__':
    main()
