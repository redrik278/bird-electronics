#!/usr/bin/env python3
"""Import a supplier-provided CSV into the NON-SELLABLE Bird market research index.

Expected columns: brand,title,category,model,source_url,reference_price_bdt,image_url
model and image_url and reference_price_bdt are optional. Every record must have
an attributable source URL, a valid category and a brand, to avoid invented SKUs.
"""
import argparse
import csv
from datetime import datetime,timezone
import hashlib
import json
import os
from pathlib import Path
import re
from urllib.parse import urlparse

ROOT=Path(__file__).resolve().parent.parent
CAT=ROOT/'research'/'catalog'
ALLOWED={
 'televisions','air-conditioners','washing-machines','refrigerators','water-heaters',
 'rice-cookers','blenders','microwave-ovens','air-fryers','induction-cookers',
 'electric-kettles','dishwashers','water-purifiers','fans','vacuum-cleaners',
 'air-purifiers','dehumidifiers','electric-irons','food-processors','juicers',
 'sandwich-makers','toasters','coffee-makers','gas-stoves','kitchen-hoods',
 'pressure-cookers','electric-ovens','infrared-cookers','water-dispensers',
 'air-coolers','room-heaters','hair-dryers','garment-steamers','freezers'}

def https_url(s):
 try:
  p=urlparse(s)
  return p.scheme=='https' and bool(p.hostname)
 except ValueError:return False

def run(args):
 path=Path(args.file)
 if not path.is_file():raise SystemExit('Supplier CSV file missing: '+str(path))
 target=CAT/'discovered-products.json'
 CAT.mkdir(parents=True,exist_ok=True)
 try:data=json.loads(target.read_text('utf-8'))
 except FileNotFoundError:data=[]
 if not isinstance(data,list):raise SystemExit('Research index invalid; not modifying')
 bykey={p.get('modelKey'):p for p in data if isinstance(p,dict) and p.get('modelKey')}
 added=0;skipped=0
 with path.open('r',encoding='utf-8-sig',newline='') as f:
  reader=csv.DictReader(f)
  if not {'brand','title','category','source_url'}.issubset(reader.fieldnames or []):
   raise SystemExit('Required CSV columns: brand,title,category,source_url')
  for row in reader:
   brand=(row.get('brand') or '').strip()[:80]
   title=(row.get('title') or '').strip()[:240]
   category=(row.get('category') or '').strip()
   model=(row.get('model') or '').strip()[:100]
   source=(row.get('source_url') or '').strip()
   if len(brand)<2 or len(title)<12 or category not in ALLOWED or not https_url(source):
    skipped+=1;continue
   key=re.sub(r'[^a-z0-9]','',brand.lower())+':'+(re.sub(r'[^a-z0-9]','',model.lower()) if model else 'title'+hashlib.sha256(re.sub(r'[^a-z0-9]','',title.lower()).encode()).hexdigest()[:20])
   if key in bykey:
    refs=bykey[key].setdefault('sourceUrls',[bykey[key]['sourceUrl']])
    if source not in refs and len(refs)<12:refs.append(source)
    continue
   ident=hashlib.sha256(key.encode()).hexdigest()[:14]
   slug=re.sub(r'[^a-z0-9]+','-',(brand+'-'+(model or title)).lower()).strip('-')[:90]+'-'+ident[:7]
   price=None
   try:
    x=float((row.get('reference_price_bdt') or '').replace(',',''))
    if 1<=x<=50_000_000:price=int(x)
   except ValueError:pass
   image=(row.get('image_url') or '').strip()
   if not https_url(image):image=None
   day=datetime.now(timezone.utc).date().isoformat()
   p={'id':'market-'+ident,'slug':slug,'title':title,'brand':brand,'model':model or 'Not stated',
     'modelVerified':bool(model),'modelKey':key,'category':category,'price':0,'stock':0,
     'referencePrice':price,'referenceCheckedAt':day,'featured':False,'badge':'Research only',
     'short':'Supplier-provided candidate model; verify sale price, availability, and authorization before publication.',
     'emoji':'📺' if category=='televisions' else '🏠','accent':'#e8f0f3','specs':{'Model':model} if model else {},
     'image':image,'sourceUrl':source,'sourceUrls':[source], 'imageRights':'supplier-image-rights-unverified',
     'catalogStatus':'research','discoverySource':args.supplier,'discoveredAt':day}
   data.append(p);bykey[key]=p;added+=1
 temp=target.with_suffix('.json.new')
 temp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n','utf-8');os.replace(temp,target)
 print(f'RESEARCH FEED IMPORTED: {added} new candidate models; {skipped} invalid rows skipped; {len(data)} total discovered records. All stock=0, Bird price=0.')

if __name__=='__main__':
 a=argparse.ArgumentParser(description=__doc__);a.add_argument('file');a.add_argument('--supplier',required=True)
 run(a.parse_args())
