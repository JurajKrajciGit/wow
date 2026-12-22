# Personal raid dashboard

This repository publishes only the user's selected Fire mage consumables and their saved auction-price observations. Keep the market fixed to WoW Forever EU PvP Horde.

- The parent workspace's `fire-mage-consumables.md` is the authoritative selection and recipe reference. Do not copy optional consumables from other reports into this dashboard.
- Run `python scripts/sync_workspace.py` to export the source observations; do not fabricate historical prices. The exporter only reads the parent workspace and writes the two public JSON files under `site/data/`.
- Run `npm test` after changing calculations or regenerating data. There are no npm dependencies to install.
- Deployment is GitHub Pages from `site/` through the Actions workflow. Keep credentials and unrelated local reports out of the repository.
- Preserve source scan time separately from observation time; label repeated scans and missing prices. An unknown crafter fee is not zero. All material costs include vials. Account for intermediate recipe output and the five-charge Wizard Oil bottle.
- Available auction sources: https://wow.gg/auction-house/forever?region=eu&ruleset=pvp&faction=horde and https://wow-forever.gg/auction-house/browse/all/?region=eu&type=pvp&faction=horde as an alternate. Prefer fresh, verifiable data and explain discrepancies.
