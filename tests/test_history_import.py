import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

spec=importlib.util.spec_from_file_location('sync_workspace',Path(__file__).resolve().parents[1]/'scripts/sync_workspace.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)

class HistoryImportTests(unittest.TestCase):
    def test_local_import_preserves_cloud_checks_and_existing_values(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);workspace=root/'workspace';workspace.mkdir();repo=root/'repo';data=repo/'site/data';data.mkdir(parents=True)
            master='## My 14 consumables\n'+'\n'.join(f'[{name}](https://www.wowhead.com/forever/item={id})' for id,name,*_ in module.DEFINITIONS)+'\n### Use together\n'
            (workspace/'fire-mage-consumables.md').write_text(master,encoding='utf-8')
            local={'baseline':{'date':'2026-12-21','herbs':[]},'snapshots':[{'observed_at':'2026-12-21T12:00:00Z','source':'https://wow.gg','items':{'13512':{'minBuyout':100}}}]}
            (workspace/'consumable-price-history.json').write_text(json.dumps(local),encoding='utf-8')
            previous=[{'observedAt':'2026-12-21T12:00:00Z','quotes':{'13512':{'min':99}}},{'observedAt':'2026-12-22T07:00:00Z','quotes':{'13512':{'min':200}}}]
            (data/'history.json').write_text(json.dumps({'checks':previous}),encoding='utf-8')
            original=module.REPO
            try:module.REPO=repo;module.export(workspace)
            finally:module.REPO=original
            result=json.loads((data/'history.json').read_text(encoding='utf-8'))
            self.assertEqual(result['checks'],previous)

if __name__=='__main__':unittest.main()
