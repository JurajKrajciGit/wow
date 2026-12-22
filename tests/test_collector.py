import copy
import importlib.util
import unittest
from datetime import datetime, timezone
from pathlib import Path

spec=importlib.util.spec_from_file_location('fetch_prices',Path(__file__).resolve().parents[1]/'scripts/fetch_prices.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)

class CollectorTests(unittest.TestCase):
    def setUp(self):
        self.now=datetime(2026,12,22,8,0,tzinfo=timezone.utc)
        self.catalog={'items':[{'id':13512}], 'materials':[{'id':13463}]}
        self.payload={'market':module.MARKET,'capturedAt':'2026-12-22T07:02:29Z','items':{'13512':{'minBuyout':178200,'quantity':29},'13463':{'minBuyout':4369},'999':{'minBuyout':1}}}
    def build(self,payload=None,prior=None):
        return module.build_check(payload or self.payload,self.catalog,prior or [],self.now)
    def test_scoped_quotes_and_timestamp(self):
        before=copy.deepcopy(self.payload);check=self.build()
        self.assertEqual(set(check['quotes']),{'13512','13463'})
        self.assertEqual(check['scanAt'],self.payload['capturedAt'])
        self.assertEqual(before,self.payload)
    def test_wrong_market_rejected(self):
        self.payload['market']='forever.pvp.alliance.eu'
        with self.assertRaises(ValueError):self.build()
    def test_negative_or_nonfinite_price_rejected(self):
        for price in (-1,float('nan'),True,3.5):
            self.payload['items']['13512']['minBuyout']=price
            with self.assertRaises(ValueError):self.build()
    def test_empty_quotes_rejected(self):
        self.payload['items']={}
        with self.assertRaises(ValueError):self.build()
    def test_missing_item_is_not_carried_forward(self):
        del self.payload['items']['13512']
        result=self.build(prior=[{'scanAt':'2026-12-22T06:02:29Z','quotes':{'13512':{'min':10}}}])
        self.assertNotIn('13512',result['quotes'])
    def test_repeat_scan_is_labelled(self):
        self.assertTrue(self.build(prior=[{'scanAt':self.payload['capturedAt']}])['recheck'])
    def test_future_or_timezone_naive_scan_rejected(self):
        for value in ('2026-12-23T00:00:00Z','2026-12-22T07:00:00'):
            self.payload['capturedAt']=value
            with self.assertRaises(ValueError):self.build()
    def test_old_scan_is_preserved_and_flagged(self):
        self.payload['capturedAt']='2026-12-21T07:02:29Z'
        self.assertTrue(self.build()['stale'])

if __name__=='__main__':unittest.main()
