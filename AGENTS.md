# Personal raid dashboard

This repository publishes the user's selected Fire mage consumables, saved auction-price observations, and a separately researched raid-gear reference. Keep the auction market fixed to WoW Forever EU PvP Horde.

- The parent workspace's `fire-mage-consumables.md` is the authoritative selection and recipe reference. Do not copy optional consumables from other reports into this dashboard.
- Run `python scripts/sync_workspace.py` to export the source observations; do not fabricate historical prices. The exporter only reads the parent workspace and writes the two public JSON files under `site/data/`.
- Run `npm test` after changing calculations or regenerating data. There are no npm dependencies to install.
- Deployment is GitHub Pages from `site/` through the Actions workflow. Keep credentials and unrelated local reports out of the repository.
- Price collection now runs in GitHub Actions at 08:00/20:00 Europe/Prague. Do not re-enable the duplicate local-agent publisher. Cloud checks are stored in `site/data/history.json`; pull before local edits and preserve every existing check when importing local history.
- Preserve source scan time separately from observation time; label repeated scans and missing prices. An unknown crafter fee is not zero. All material costs include vials. Account for intermediate recipe output and the five-charge Wizard Oil bottle.
- Available auction sources: https://wow.gg/auction-house/forever?region=eu&ruleset=pvp&faction=horde and https://wow-forever.gg/auction-house/browse/all/?region=eu&type=pvp&faction=horde as an alternate. Prefer fresh, verifiable data and explain discrepancies.
- Raid research lives in `site/data/raids.json`, not the consumable catalog. Preserve evidence URLs, research dates, source/faction/spec/sample labels, and uncertainty. Indexed Archon statistics are not a live WCL report inspection or proof of BiS. Do not activate inferred room biomes as confirmed bonuses. The price workflow does not refresh raid research.
