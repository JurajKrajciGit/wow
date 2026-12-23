# Raid Desk — my Fire mage consumables

**[Open the dashboard](https://jurajkrajcigit.github.io/wow/)** · WoW Forever / EU / PvP / Horde

A personal, static dashboard inspired by [Raid Consumable Demand](https://kompicka.github.io/raid-consumable-demand/). It uses my own selected 14 consumables, checked recipe inputs and actual saved price observations. It does not copy the other dashboard's demand assumptions or claim live prices.

- Consumables: finished price, previous check, complete reagent cost, savings and buy/commission advice.
- Price history: one dated column per saved check, including repeated scans and missing observations.
- Materials: only the herbs, fish, vials and dust required for my selected items.
- Raid gear: 23 Phase 1 encounters, overlapping biomes, creature types, conditional mage swaps and boss-specific indexed usage evidence.
- Sources: observation time and underlying auction scan time, displayed in Europe/Prague.
- Cost settings: optional alchemist fee and vendor reagent prices, stored only in your browser.

## Raid gear research

The **Raid gear** tab reads [raids.json](./site/data/raids.json), separately from the price collector and consumable selection. It covers Hyjal Summit, The Barrow Deeps (including optional Umbrinoth) and Onyxia. Search by boss, biome, creature type or item; filter by raid. Item links point to Wowhead Forever Live.

Area flags come from [Forever Sync's published client-file datamine](https://foreversync.app/raids/biome-gear); they have not been independently validated in game. Solid tags are published area mappings. Dashed tags are inferred boss-room matches and only appear in the collapsed conditional shortlist, never as confirmed activation. Creature type and biome are separate; Snowy does not erase Forest, and Onyxia's room is not labelled Volcanic from its appearance.

Mage usage is sourced from [Archon / Warcraft Logs](https://www.archon.gg/wow-forever/articles/news/wow-forever-phase-1-raids-on-warcraft-logs). Direct live access required human verification during research, so the table explicitly uses **public search-index snapshots**, not inspected live reports. Each available boss row includes its source URL, spec/faction, cohort, 14-day window, parse count when available, and index crawl label as seen on 22 Dec 2026. Mixed factions/specs and tiny samples are labelled. Missing evidence is not zero usage; popularity is not simulated BiS. The shortlist is not exhaustive and does not replace comparing hit, crit, set bonuses or proc uptime against your actual set.

This dataset is **manual research dated 22 Dec 2026**. The twice-daily workflow refreshes auction prices only. Update the research separately after hotfixes or new evidence. No private combat logs, account information or player identifiers are published.

## Prices and arithmetic

Prices are integer copper per item. Vials and spring water default to standard vendor prices **before reputation discounts**: [Crystal Vial](https://www.wowhead.com/forever/item=8925) **5s**, [Leaded Vial](https://www.wowhead.com/forever/item=3372) **40c**, [Empty Vial](https://www.wowhead.com/forever/item=3371) **4c**, and [Refreshing Spring Water](https://www.wowhead.com/forever/npc=3186/kwaii) **5c**. These are unit prices; five-item packs cost 25s, 2s, 20c and 25c respectively. Custom prices can reflect your actual reputation discount. Existing pre-default vial overrides are reset once when loading this update, while the alchemist fee is preserved. Clearing an override or resetting settings restores the vendor price. AH observations remain unchanged in history.

An unknown alchemist fee stays unknown: the table shows pre-fee savings and the maximum fee before break-even. Food and Wizard Oil use the player's Cooking/Enchanting; verify skill and recipe before planning a self-craft. No resale profit is implied. Wizard Oil is one five-charge bottle. Fire Oil yields two per craft; choose the cheaper fully priced raw or ready-made intermediate route, with any alchemist fee covering all steps. The same calculation engine powers the website and scheduled workflow summary, so both use the same vendor defaults.

Sources: [wow.gg](https://wow.gg/auction-house/forever?region=eu&ruleset=pvp&faction=horde), with [wow-forever.gg](https://wow-forever.gg/auction-house/browse/all/?region=eu&type=pvp&faction=horde) as an alternate. Total quantity is not the amount at the lowest price. Historical observations remain immutable. No secrets, login details, private files or purchase receipts are published.

## Local preview and tests

No package installation or build dependencies are required. With Node and Python installed:

```sh
npm test
npm run preview
```

Open http://localhost:8765. The served directory is [site/](./site/).

## Automatic sync — no local approval clicks

GitHub Actions collects prices and publishes this site at **08:00 and 20:00 Europe/Prague**, including daylight-saving changes. GitHub may delay scheduled runs during high load. It runs on GitHub's runner, so the computer and local agent do not need to be on. A single repository-scoped `GITHUB_TOKEN` saves the new price check and deploys Pages. No personal token, browser cookies, API key or third-party secret is used.

The collector uses the same public JSON price origin observed in wow.gg's page, requests only the 34 selected supplies/materials, validates the market/timestamps/prices, and appends a check without modifying prior observations. This feed is a website implementation detail and may change; a feed failure fails the workflow and leaves the existing site/history intact. Do not silently substitute prices from another market. The alternate site remains available for manual cross-checks.

To sync immediately: **Actions → Publish raid dashboard → Run workflow**. Routine scheduled runs require no approval clicks. Check failures in the Actions run log. All fetched prices remain timestamped and the dashboard warns when they are stale. A data commit and the Pages deployment happen in the same workflow because `GITHUB_TOKEN` pushes do not trigger another workflow.

### Scan on demand from the dashboard

Click **Scan now** beside the latest check. It opens this repository's workflow in a new GitHub tab. Choose **Run workflow**, leave **main** selected, then confirm **Run workflow** (sign in to GitHub if asked). Back on the dashboard, the status panel watches public run status and published history every 30 seconds for up to 20 minutes, automatically updating all price tables when a newer saved check appears. **Check result** checks immediately; **Stop watching** stops polling, not the GitHub job.

Opening the workflow does not itself dispatch a scan. GitHub requires repository write access for a manual run. The auction origin does not allow browser requests from this GitHub Pages origin, so collection stays in the existing authenticated GitHub Actions workflow. No GitHub token is embedded, requested or stored by the dashboard; no local agent or local approval prompts are needed. Public API rate limits fall back to checking published history. A refresh checks the latest available source snapshot; it cannot force Blizzard or the source to perform a newer in-game auction scan. Repeated source scans remain labelled and prior cloud observations are preserved.

## Import from the local source of truth

The original workspace (one folder above this checkout) contains `fire-mage-consumables.md` and `consumable-price-history.json`. The export is deliberately limited to selected consumables, their ingredients and price checks:

```sh
python scripts/sync_workspace.py
npm test
git add site/data/catalog.json site/data/history.json
git commit -m "Update saved consumable price checks"
git push origin main
```

Use `--workspace PATH` for a different source folder. The export validates that the master list still matches the reviewed catalog and fails rather than silently publishing wrong recipes. If recipes change, update [scripts/sync_workspace.py](./scripts/sync_workspace.py) after checking the authoritative recipe source. The exporter merges checks by observation time so cloud observations are not lost. The raw local observations are never modified by export. Pull the repository first before importing local observations.

GitHub Pages deploys [site/](./site/) on pushes to `main` and after scheduled/manual collection through [the deployment workflow](./.github/workflows/pages.yml). The former duplicate local-agent sync is disabled after a successful cloud test.
