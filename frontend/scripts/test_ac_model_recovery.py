#!/usr/bin/env python3
import unittest
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import patch
import ac_model_recovery as mod
from ac_model_recovery import get_model,build_candidate,detail_image

HTML='''<html><meta property="og:image" content="https://www.startech.com.bd/image/foo.webp"/>
<div class="product-images"><img class="main-img" src="https://www.startech.com.bd/image/cache/catalog/air-conditioner/haier/hsu-12turboaqua-fix-pro-500x500.webp" alt="Haier 1 Ton TurboAqua FIX Pro Non-Inverter AC"></div>
<ul><li>Model: HSU-12TurboAqua(FIX)(Pro)</li><li>Cooling Capacity: 12000 BTU</li></ul></html>'''
RAW={'title':'Haier 1 Ton TurboAqua FIX Pro Non-Inverter AC','url':'https://www.startech.com.bd/haier-1-ton-turboaqua-fix-pro-ac','price':'41,900৳','image':'','image_alt':'Haier 1 Ton TurboAqua FIX Pro Non-Inverter AC'}
class Tests(unittest.TestCase):
    def test_model(self):self.assertEqual(get_model(HTML)[0],'HSU-12TurboAqua(FIX)(Pro)')
    def test_no_model(self):self.assertEqual(get_model('<ul><li>Capacity: 12,000 BTU</li></ul>'),(None,None))
    def test_reject_generic(self):self.assertEqual(get_model('<li>Model: 1 Ton</li>'),(None,None))
    def test_slash(self):self.assertEqual(get_model('<li>Model: MSI-12CRN8EEA/ MSI-12CRDN8-AG1</li>')[0],'MSI-12CRN8EEA')
    def test_image(self):self.assertIn('hsu-12turboaqua',detail_image(HTML,RAW['title']))
    def test_model_card(self):
        item,problem=build_candidate(RAW,HTML)
        self.assertIsNone(problem)
        self.assertEqual(item['model'],'HSU-12TurboAqua(FIX)(Pro)')
        self.assertEqual(item['category'],'air-conditioners')
        self.assertEqual(item['referencePrice'],41900)
        self.assertEqual(item['price'],0)
        self.assertEqual(item['stock'],0)
        self.assertEqual(item['catalogStatus'],'research')
    def test_no_model_card(self):
        item,problem=build_candidate(RAW,'<li>Cooling Capacity: 12000 BTU</li>')
        self.assertIsNone(item);self.assertEqual(problem,'no-verifiable-model')
    def test_bad_image(self):
        h='''<img class="main-img" src="https://www.startech.com.bd/image/other.webp" alt="Wrong TV" />'''
        self.assertIsNone(detail_image(h,RAW['title']))
    def test_integration_backup_safe_and_resume(self):
        page='<div class="p-item"><div class="p-item-inner"><div class="p-item-img"><a href="https://www.startech.com.bd/haier-1-ton-turboaqua-fix-pro-ac"><img itemprop="image" src="https://www.startech.com.bd/image/demo.webp" alt="Haier 1 Ton TurboAqua FIX Pro Non-Inverter AC"></a></div><div class="p-item-details"><h4 class="p-item-name"><a href="https://www.startech.com.bd/haier-1-ton-turboaqua-fix-pro-ac"><span itemprop="name">Haier 1 Ton TurboAqua FIX Pro Non-Inverter AC</span></a></h4><div class="p-item-price"><span class="price-new">41,900৳</span></div></div></div></div>'
        class Fetch:
            def __init__(self):self.errors={}
            def fetch(self,url,**kwargs):
                return page if url==mod.BASE_PAGE else (HTML if url==RAW['url'] else None)
        args=SimpleNamespace(delay=1.5,max_pages=1,max_details=10)
        with TemporaryDirectory() as d:
            root=Path(d)
            (root/'discovered-products.json').write_text('[]',encoding='utf8')
            with patch.object(mod,'DATA',root),patch.object(mod,'ThrottledFetcher',lambda delay:Fetch()):
                self.assertEqual(mod.run(args),0)
                products=json.loads((root/'discovered-products.json').read_text(encoding='utf8'))
                self.assertEqual(len(products),1)
                self.assertEqual(products[0]['stock'],0)
                self.assertEqual(mod.run(args),0)
                again=json.loads((root/'discovered-products.json').read_text(encoding='utf8'))
                self.assertEqual(len(again),1)
                report=json.loads((root/'ac-recovery-report.json').read_text(encoding='utf8'))
                self.assertEqual(report['newAcModels'],0)
                self.assertEqual(report['alreadyInspected'],1)

    def test_singer_excluded(self):
        r={**RAW,'title':'Singer 1 Ton AC'}
        item,problem=build_candidate(r,HTML)
        self.assertIsNone(item);self.assertEqual(problem,'excluded-brand')
if __name__=='__main__':unittest.main()
