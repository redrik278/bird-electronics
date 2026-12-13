#!/usr/bin/env python3
"""Recover missing air-conditioner models from permitted product detail pages.

Strictly research-only. Does not set Bird Electronics prices, stock or warranties.
Will not infer manufacturer model numbers from generic product titles.
"""
from __future__ import annotations
import argparse
from datetime import datetime, timezone
from html import unescape
from html.parser import HTMLParser
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlparse, urlencode

from catalog_harvest import DATA, ROOT, ThrottledFetcher, atomic_json, brand_of, model_of, normalize_url, same_site, EXCLUDED_BRANDS
from focused_appliance_sync import BASE, SITE, cards, listing_pages, make_product, merge

CATEGORY='air-conditioners'
BASE_PAGE=BASE+'/air-conditioner'

class ListItems(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth=0;self.parts=[];self.items=[]
    def handle_starttag(self,tag,attrs):
        if tag=='li':
            if self.depth==0:self.parts=[]
            self.depth+=1
        elif self.depth:self.depth+=1
    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs);self.handle_endtag(tag)
    def handle_endtag(self,tag):
        if self.depth:
            self.depth-=1
            if self.depth==0:
                self.items.append(' '.join(''.join(self.parts).split()))
    def handle_data(self,data):
        if self.depth:self.parts.append(data)

CODE_START=re.compile(r'^[A-Z]{1,9}(?:[-_/]?[A-Z0-9]{0,8})?[-_/][A-Z0-9]{2,}', re.I)
# Reject generic words that masquerade as a model name.
GENERIC=re.compile(r'^(?:1\s*ton|2\s*ton|non.?inverter|inverter|split|air\s*conditioner)$',re.I)

def get_model(html):
    parser=ListItems();parser.feed(html)
    for item in parser.items:
        m=re.match(r'^(?:model|model\s*no\.?|model\s*number)\s*:\s*(.{4,125})$',item,re.I)
        if not m:continue
        raw=' '.join(unescape(m.group(1)).split()).strip(' .;:')
        # Some listings give two indoor/outdoor model codes separated with slash.
        first=re.split(r'\s*/\s*(?=[A-Za-z]{2,}[-_])',raw,maxsplit=1)[0].strip()
        if len(first)<5 or len(first)>90 or not re.search('[A-Za-z]',first) or not re.search(r'\d',first):continue
        if GENERIC.match(first):continue
        if not CODE_START.match(first) and not model_of(first):continue
        return first,raw
    return None,None


def attrs(tag):
    return {key.lower():unescape(v) for key,v in re.findall(r'([\w:-]+)\s*=\s*["\']([^"\']*)["\']',tag)}


def detail_image(html, title):
    title_key=re.sub('[^a-z0-9]','',title.lower())
    # Star Tech main image has a product-specific title/alt on its product page.
    for tag in re.findall(r'<img\s+[^>]*>',html,re.I):
        a=attrs(tag)
        if 'main-img' not in (a.get('class','').split()):continue
        alt=re.sub('[^a-z0-9]','',(a.get('alt') or a.get('title') or '').lower())
        url=normalize_url(urljoin(BASE,a.get('src') or a.get('data-src') or ''))
        if alt and title_key and (alt in title_key or title_key in alt) and url and same_site(url,SITE):
            return url
    return None


def build_candidate(raw,detail_html):
    title=raw.get('title',''); brand=brand_of(title)
    if not brand or brand.lower() in EXCLUDED_BRANDS:return None,'excluded-brand'
    model,listed=get_model(detail_html)
    if not model:return None,'no-verifiable-model'
    # Use the existing, tested source-link, price and canonical product builder.
    enriched=dict(raw); enriched['title']=title+' '+model; enriched['image']=''
    item=make_product(enriched,CATEGORY)
    if item is None:return None,'not-valid'
    key=re.sub('[^a-z0-9]','',brand.lower())+':'+re.sub('[^a-z0-9]','',model.lower())
    digest=hashlib.sha256(key.encode('utf-8')).hexdigest()[:14]
    item['id']='market-'+digest
    item['slug']=(re.sub('[^a-z0-9]+','-',(brand+'-'+model).lower()).strip('-')[:90]+'-'+digest[:7])
    item['title']=title
    item['model']=model
    item['modelKey']=key
    item['modelVerified']=True
    item['specs']={'Model':model,'Model as listed':listed}
    item['image']=detail_image(detail_html,title)
    item['discoverySource']='Star Tech AC listing + model from product detail'
    return item,None


def run(args):
    DATA.mkdir(parents=True,exist_ok=True)
    index=DATA/'discovered-products.json';state_file=DATA/'ac-recovery-state.json'
    existing=json.loads(index.read_text(encoding='utf-8')) if index.exists() else []
    if not isinstance(existing,list):raise ValueError('Research index not a JSON array: refusing to modify')
    found={str(p.get('modelKey') or p.get('id')):p for p in existing if isinstance(p,dict)}
    state=json.loads(state_file.read_text(encoding='utf-8')) if state_file.exists() else {}
    checked=set(state.get('checkedUrls',[]))
    fetcher=ThrottledFetcher(args.delay)
    pages=0;fetched_details=0;new=0;missing=0;errors=0;already=0;cards_seen=0
    listing=fetcher.fetch(BASE_PAGE,maxbytes=5_000_000)
    if not listing:
        print('ERROR: AC category inaccessible. Existing catalog unchanged.');return 2
    page_numbers=listing_pages(listing,BASE_PAGE,args.max_pages)
    for page in page_numbers:
        html=listing if page==1 else fetcher.fetch(BASE_PAGE+'?'+urlencode({'page':page}),maxbytes=5_000_000)
        if not html:
            errors+=1;continue
        pages+=1
        for card in cards(html):
            cards_seen+=1
            # Already represented by the v10 model-level card importer.
            if make_product(card,CATEGORY) is not None:continue
            url=normalize_url(urljoin(BASE,card['url']))
            if not url or not same_site(url,SITE):continue
            if url in checked:already+=1;continue
            if fetched_details>=args.max_details:break
            detail=fetcher.fetch(url,maxbytes=5_000_000)
            if not detail:
                errors+=1;continue
            fetched_details+=1
            candidate,reason=build_candidate(card,detail)
            if candidate:
                if merge(found,candidate):new+=1
            elif reason=='no-verifiable-model':missing+=1
            checked.add(url)
            # Atomic checkpoints allow safe interruption and restarts.
            if fetched_details%10==0:
                atomic_json(index,list(found.values()))
                atomic_json(state_file,{'checkedUrls':sorted(checked)})
        atomic_json(index,list(found.values()))
        atomic_json(state_file,{'checkedUrls':sorted(checked)})
        print('AC_PROGRESS '+json.dumps({'page':page,'cards':cards_seen,'details':fetched_details,'new':new,'missingModel':missing,'errors':errors}),flush=True)
        if fetched_details>=args.max_details:break
    summary={'previousIndex':len(existing),'currentIndex':len(found),'newAcModels':new,'listingPagesRead':pages,'cardsSeen':cards_seen,'detailsFetched':fetched_details,'alreadyInspected':already,'noVerifiableModel':missing,'errors':errors,'source':'Star Tech Bangladesh AC pages','researchOnly':True,'priceAndImageRights':'market-reference-unverified','complete':bool(fetched_details<args.max_details and errors==0)}
    atomic_json(DATA/'ac-recovery-report.json',summary)
    print('AC_RECOVERY '+json.dumps(summary,ensure_ascii=False),flush=True)
    return 0 if pages else 2

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--max-pages',type=int,default=15)
    ap.add_argument('--max-details',type=int,default=250)
    ap.add_argument('--delay',type=float,default=1.5)
    a=ap.parse_args()
    if a.max_pages<1 or a.max_details<1 or a.delay<1:
        ap.error('All limits must be positive and delay at least 1 second')
    raise SystemExit(run(a))
