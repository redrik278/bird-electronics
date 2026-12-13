#!/usr/bin/env python3
"""Offline fixture tests: no internet, no live price assertions."""
import importlib.util
from pathlib import Path
from types import SimpleNamespace
from tempfile import TemporaryDirectory
import json
from unittest.mock import patch

HERE=Path(__file__).resolve().parent
s=importlib.util.spec_from_file_location('focused_appliance_sync',HERE/'focused_appliance_sync.py')
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)

def card(name,url,image,price):
    return f'''<div class="p-item" itemprop="itemListElement"><div class="p-item-inner">
    <div class="p-item-img"><a href="{url}"><img itemprop="image" src="{image}" alt="{name}"></a></div>
    <div class="p-item-details"><h4 class="p-item-name"><a href="{url}" itemprop="url"><span itemprop="name">{name}</span></a></h4>
    <div class="p-item-price"><span class="price-new">{price}৳</span></div></div></div></div>'''

page='''<html><body>'''+card('TCL 43S5K 43 inch FHD QLED Google TV','https://www.startech.com.bd/tcl-43s5k-qled-google-tv','https://www.startech.com.bd/img/tcl-43s5k.webp','36,993')+card('Hisense 43A4S 43 inch Smart LED TV','https://www.startech.com.bd/hisense-43a4s','https://www.startech.com.bd/img/hisense43a4s.webp','35,900')+card('Singer SLE32GP6100TV 32 inch Google TV','https://www.startech.com.bd/singer-sle32gp6100tv','https://www.startech.com.bd/img/sle32gp6100tv.webp','26,800')+'''<a href="https://www.startech.com.bd/television-startech?page=2">2</a>
<div>Showing 1 to 3 of 3 (2 Pages)</div></body></html>'''
rows=list(m.cards(page))
assert len(rows)==3,rows
items=[m.make_product(row,'televisions') for row in rows]
assert len([x for x in items if x])==2,items
assert items[0]['model']=='43S5K',items[0]
assert items[0]['referencePrice']==36993,items[0]
assert items[0]['price']==0 and items[0]['stock']==0 and items[0]['catalogStatus']=='research'
assert items[0]['sourceUrl'].endswith('tcl-43s5k-qled-google-tv')
assert items[0]['image'].endswith('tcl-43s5k.webp')
assert m.listing_pages(page,'https://www.startech.com.bd/television-startech',25)==[1,2]
assert m.listing_pages(page,'https://www.startech.com.bd/air-conditioner',25)==[1,2]  # generated page count
assert m.make_product({'title':'TCL 43S5K 43 inch TV','url':'https://another-site.com/43s5k','image':'','image_alt':'','price':'100'},'televisions') is None
assert m.make_product({'title':'TCL 43S5K 43 inch TV','url':'https://www.startech.com.bd/43s5k','image':'https://elsewhere.com/samsung.png','image_alt':'Samsung other','price':'100'},'televisions')['image'] is None
for item in items:
    if item:
        found={}
        assert m.merge(found,item)
        assert not m.merge(found,item)
        assert len(found)==1

class Fetch:
    def __init__(self,pages):self.pages=pages;self.errors={}
    def fetch(self,u,**kwargs):return self.pages.get(u)

base='https://www.startech.com.bd/television-startech'
pages={base:page,base+'?page=2':page.replace('(2 Pages)','(2 Pages)')}
args=SimpleNamespace(max_pages=10,max_pages_per_category=10,resume=False)
found={};state={'pagesCompleted':{}};counts={'fetched':0,'failed':0}
from collections import Counter
counts=Counter()
a=m.process_category('televisions',Fetch(pages),args,found,state,counts)
assert a['pages']==2 and a['new']==2 and counts['fetched']==2,a
assert len(found)==2
args.resume=True
b=m.process_category('televisions',Fetch(pages),args,found,state,counts)
assert b['pages']==0 and b['new']==0
assert len(state['pagesCompleted']['televisions'])==2

# Existing index is preserved and merged without converting research to stock.
with TemporaryDirectory() as d:
    root=Path(d)
    with patch.object(m,'DATA',root):
        (root/'discovered-products.json').write_text(json.dumps([items[0]]),encoding='utf-8')
        args=SimpleNamespace(categories='televisions',max_pages=3,max_pages_per_category=2,delay=1.0,resume=False)
        with patch.object(m,'ThrottledFetcher',lambda delay:Fetch(pages)):
            assert m.run(args)==0
        result=json.loads((root/'discovered-products.json').read_text(encoding='utf-8'))
        assert len(result)==2
        assert all(p['price']==0 and p['stock']==0 for p in result)
        assert (root/'focused-sync-report.json').is_file()
print('PASS focused importer: model-matched cards, BDT prices, 2-page pagination, brand blocking, image guard, resume and atomic preservation')
