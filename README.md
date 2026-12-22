# Raid Desk — my Fire mage consumables

**[Open the dashboard](https://jurajkrajcigit.github.io/wow/)** · WoW Forever / EU / PvP / Horde

A personal, static dashboard inspired by [Raid Consumable Demand](https://kompicka.github.io/raid-consumable-demand/). It uses my own selected 14 consumables, checked recipe inputs and actual saved price observations. It does not copy the other dashboard's demand assumptions or claim live prices.

- Consumables: finished price, previous check, complete reagent cost, savings and buy/commission advice.
- Price history: one dated column per saved check, including repeated scans and missing observations.
- Materials: only the herbs, fish, vials and dust required for my selected items.
- Sources: observation time and underlying auction scan time, displayed in Europe/Prague.
- Cost settings: optional alchemist fee and vendor reagent prices, stored only in your browser.

## Prices and arithmetic

Prices are integer copper per item. Full ingredient costs include vials at the observed AH minimum unless a user-entered vendor quote overrides them. An unknown alchemist fee stays unknown: the table shows pre-fee savings and the maximum fee before break-even. Food and Wizard Oil use the player's Cooking/Enchanting; verify skill and recipe before planning a self-craft. No resale profit is implied. Wizard Oil is one five-charge bottle. Fire Oil yields two per craft; choose the cheaper fully priced raw or ready-made intermediate route, with any alchemist fee covering all steps.

Sources: [wow.gg](https://wow.gg/auction-house/forever?region=eu&ruleset=pvp&faction=horde), with [wow-forever.gg](https://wow-forever.gg/auction-house/browse/all/?region=eu&type=pvp&faction=horde) as an alternate. Total quantity is not the amount at the lowest price. Historical observations remain immutable. No secrets, login details, private files or purchase receipts are published.

## Local preview and tests

No package installation or build dependencies are required. With Node and Python installed:

```sh
npm test
npm run preview
```

Open http://localhost:8765. The served directory is [site/](./site/).

## Update from the local source of truth

The original workspace (one folder above this checkout) contains `fire-mage-consumables.md` and `consumable-price-history.json`. The export is deliberately limited to selected consumables, their ingredients and price checks:

```sh
python scripts/sync_workspace.py
npm test
git add site/data/catalog.json site/data/history.json
git commit -m "Update saved consumable price checks"
git push origin main
```

Use `--workspace PATH` for a different source folder. The export validates that the master list still matches the reviewed catalog and fails rather than silently publishing wrong recipes. If recipes change, update [scripts/sync_workspace.py](./scripts/sync_workspace.py) after checking the authoritative recipe source. The raw local observations are never modified by export.

GitHub Pages deploys [site/](./site/) on pushes to `main` through [the deployment workflow](./.github/workflows/pages.yml). Local scheduled price checks can run the export and publish updated data after completing a check. This repository does not introduce another background schedule.
