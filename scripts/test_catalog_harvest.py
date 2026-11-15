#!/usr/bin/env python3
import importlib.util
from pathlib import Path
import tempfile
import json

f=Path(__file__).resolve().parent/'catalog_harvest.py'
s=importlib.util.spec_from_file_location('catalog_harvest',f)
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
assert m.category_of('Samsung 43 inch 4K QLED Smart TV')=='televisions'
assert m.category_of('Gree 1.5 Ton Inverter AC')=='air-conditioners'
assert m.category_of('Philips HD4929 2100W Induction Cooker')=='induction-cookers'
assert m.category_of('Walton Chest Deep Freezer 300L')=='freezers'
assert m.normalize_url('https://example.com/televisions?page=2&utm_source=foo')=='https://example.com/televisions?page=2'
assert not m.same_site('https://lookalike-example.com/a','example.com')
assert not m.is_productish('https://example.com/login')
assert m.model_of('TCL 43S5K 43 FHD QLED Smart Google TV')=='43S5K'
assert m.model_of('Panasonic NN-ST34NB 25L Microwave Oven')=='NN-ST34NB'
html='''<html><head><script type="application/ld+json">{
 "@context":"https://schema.org","@type":"Product",
 "name":"TCL 43S5K 43 inch QLED Google TV","sku":"43S5K",
 "brand":{"@type":"Brand","name":"TCL"},
 "image":"https://cdn.example.com/43s5k.webp",
 "offers":{"@type":"Offer","price":"36993","priceCurrency":"BDT"}
 }</script></head><body><a href="/product/other">Other</a></body></html>'''
p,links=m.parse_product_page(html,'https://example.com/product/tcl-43s5k','Test Retailer')
assert p and p['catalogStatus']=='research' and p['price']==0 and p['stock']==0 and p['referencePrice']==36993
assert p['imageRights']=='unverified-third-party'
assert p['sourceUrl']=='https://example.com/product/tcl-43s5k'
assert '/product/other' in links
assert m.parse_product_page('<h1>TV Deals 4K</h1>','https://example.com/tv','Fake')[0] is None
# Retailer with server-rendered product H1 and image but no JSON-LD/price meta.
html_alt='<html><head><title>Walton Mixer Grinder WBL-VK01N - Bristi Electronics</title></head>\n<body><h1>Walton 3in1 SS Heavy Duty Mixer Grinder WBL-VK01N</h1>\n<img src="https://bristielectronics.com/media/wbl-vk01n.png" alt="Walton Mixer Grinder WBL-VK01N">\n</body></html>'
p2,_=m.parse_product_page(html_alt,'https://bristielectronics.com/products/walton-mixer-grinder-wbl-vk01n','Bristi Electronics')
assert p2 and p2['model']=='WBL-VK01N' and p2['category']=='blenders' and p2['referencePrice'] is None
assert p2['image']=='https://bristielectronics.com/media/wbl-vk01n.png'
assert m.safe_price('54,900','USD') is None
assert m.safe_price('54,900','BDT')==54900
print('PASS: crawler categorization, model detection, provenance, price, URL safety and research-only tests')
