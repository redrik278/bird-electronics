#!/usr/bin/env python3
"""Research Star Tech Bangladesh appliance listing *cards*, not general site URLs.

The index stores external research references only. It does NOT establish stock,
a Bird Electronics offer, reseller authorization, price accuracy or photo licenses.
Respect robots.txt; do not bypass login, rate controls, or site access restrictions.
"""
from __future__ import annotations
import argparse
import collections
from datetime import datetime, timezone
from html import unescape
from html.parser import HTMLParser
import json
import hashlib
import os
from pathlib import Path
import re
from urllib.parse import urljoin, urlparse, urlencode

from catalog_harvest import (ROOT, DATA, UA, ThrottledFetcher, atomic_json,
    brand_of, model_of, category_of, normalize_url, safe_price, same_site,
    EXCLUDED_BRANDS)

SITE = 'www.startech.com.bd'
BASE = 'https://' + SITE
# Explicitly verified category listing paths. Never fetch a sitewide sitemap here.
CATEGORIES = {
    'televisions': 'television-startech',
    'air-conditioners': 'air-conditioner',
    'washing-machines': 'washing-machine',
    'refrigerators': 'refrigerator',
    'water-heaters': 'geyser-water-heater',
    'blenders': 'blender',
    'air-fryers': 'air-fryer',
    'microwave-ovens': 'oven',
    'rice-cookers': 'rice-cooker',
    'electric-kettles': 'electric-kettle',
    'induction-cookers': 'induction-cooker',
    'dishwashers': 'dishwasher',
}
CARD_START = re.compile(r'<div\s+class=["\']p-item["\'][^>]*>', re.I)
PAGELINK = re.compile(r'href=["\']([^"\']*[?&]page=\d+[^"\']*)["\']',re.I)


def tidy(value):
    return re.sub(r'\s+', ' ', unescape(value or '')).strip()


class Card(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title_parts=[]; self.title_link=''; self.price_parts=[]
        self.image=''; self.image_alt=''; self._title_depth=0;self._price_depth=0
        self._stack=[]

    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        cls=(a.get('class') or '').split()
        inside_title=bool(self._title_depth)
        if tag=='h4' and 'p-item-name' in cls:
            self._title_depth=1
        elif self._title_depth:self._title_depth+=1
        if tag in ('span','div') and 'price-new' in cls:
            self._price_depth=1
        elif self._price_depth:self._price_depth+=1
        if tag=='a' and (inside_title or self._title_depth) and a.get('href') and not self.title_link:
            self.title_link=a['href']
        if tag=='img' and (a.get('itemprop')=='image' or 'p-item' in (a.get('class') or '')):
            if not self.image:
                self.image=a.get('src') or a.get('data-src') or ''
                self.image_alt=a.get('alt') or ''
        self._stack.append(tag)

    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs)
        self.handle_endtag(tag)

    def handle_endtag(self,tag):
        if self._title_depth:self._title_depth-=1
        if self._price_depth:self._price_depth-=1
        if self._stack:self._stack.pop()

    def handle_data(self,data):
        if self._title_depth:self.title_parts.append(data)
        if self._price_depth:self.price_parts.append(data)


def cards(html):
    points=[m.start() for m in CARD_START.finditer(html)]
    for i,p in enumerate(points):
        chunk=html[p:points[i+1] if i+1<len(points) else p+18_000]
        card=Card()
        try:card.feed(chunk)
        except (ValueError,AssertionError):continue
        if card.title_link and card.title_parts:
            yield {'title':tidy(''.join(card.title_parts)),'url':card.title_link,
                'image':card.image,'image_alt':tidy(card.image_alt),
                'price':tidy(''.join(card.price_parts))}


def listing_pages(html, category_url, max_page):
    discovered={1}
    for href in PAGELINK.findall(html):
        absolute=normalize_url(urljoin(category_url, unescape(href)))
        if urlparse(absolute).path.rstrip('/')!=urlparse(category_url).path.rstrip('/'):
            continue
        match=re.search(r'[?&]page=(\d+)',absolute)
        if match:
            n=int(match.group(1))
            if 1<=n<=max_page:discovered.add(n)
    # Some category pagers omit distant pages; explicit bound from public listing info.
    m=re.search(r'\((\d+)\s+Pages\)',html,re.I)
    if m:
        count=min(int(m.group(1)),max_page)
        discovered.update(range(1,count+1))
    return sorted(discovered)


def make_product(raw,category,base=BASE):
    title=raw['title'];brand=brand_of(title)
    if not brand or brand.strip().lower() in EXCLUDED_BRANDS:return None
    model=model_of(title)
    if not model:return None  # this collector requires model identity
    link=normalize_url(urljoin(base,raw['url']))
    if not link or not same_site(link,SITE):return None
    # Reject any product card whose model photo does not match the product title.
    image=normalize_url(urljoin(base,raw['image'])) if raw.get('image') else ''
    k=lambda s:re.sub('[^a-z0-9]','',s.lower())
    if image and (not same_site(image,SITE) or k(model) not in k(raw.get('image_alt',''))):
        image=''
    key=re.sub('[^a-z0-9]','',brand.lower())+':'+re.sub('[^a-z0-9]','',model.lower())
    digest=hashlib.sha256(key.encode('utf-8')).hexdigest()[:14]
    slug=(re.sub('[^a-z0-9]+','-',(brand+'-'+model).lower()).strip('-')[:90]+'-'+digest[:7])
    today=datetime.now(timezone.utc).date().isoformat()
    return dict(id='market-'+digest,slug=slug,title=title,brand=brand,model=model,modelVerified=True,
      category=category,price=0,oldPrice=None,stock=0,referencePrice=safe_price(raw.get('price')),
      referenceCheckedAt=today,featured=False,badge='Research only',
      short='Market reference only; confirm model, price and supply directly before sale.',
      emoji='📺' if category=='televisions' else '🏠',accent='#e8f0f3',specs={'Model':model},
      image=image or None,sourceUrl=link,sourceUrls=[link],imageRights='unverified-third-party',
      catalogStatus='research',discoverySource='Star Tech category listing',discoveredAt=today,modelKey=key)


def merge(found,candidate):
    key=candidate['modelKey'];old=found.get(key)
    if old is None:
        found[key]=candidate;return True
    urls=old.get('sourceUrls')
    if not isinstance(urls,list):urls=[old.get('sourceUrl')] if old.get('sourceUrl') else []
    if candidate['sourceUrl'] not in urls and len(urls)<12:urls.append(candidate['sourceUrl'])
    old['sourceUrls']=urls
    if not old.get('image') and candidate.get('image'):old['image']=candidate['image']
    if not old.get('referencePrice') and candidate.get('referencePrice'):
        old['referencePrice']=candidate['referencePrice'];old['referenceCheckedAt']=candidate['referenceCheckedAt']
    return False


def process_category(category, fetcher, args, found, state, counters):
    path=CATEGORIES[category];base=f'{BASE}/{path}'
    done=state.setdefault('pagesCompleted',{}).setdefault(category,[])
    completed=set(int(x) for x in done)
    # Fetch page 1 to discover the actual pagination range; even if resuming.
    first=fetcher.fetch(base,maxbytes=5_000_000)
    counters['fetched']+=int(bool(first))
    if first is None:
        counters['failed']+=1;return {'category':category,'status':'fetch_failed','pages':0,'new':0}
    options=listing_pages(first,base,args.max_pages_per_category)
    all_pages=options
    newly=0;scanned=0;rows=0;failures=0
    for page in all_pages:
        if counters['fetched']>=args.max_pages and not(page==1 and 1 not in completed):break
        if args.resume and page in completed:continue
        if page==1:html=first
        else:
            html=fetcher.fetch(base+'?'+urlencode({'page':page}),maxbytes=5_000_000)
            counters['fetched']+=int(bool(html))
        if html is None:
            failures+=1;counters['failed']+=1;continue
        scanned+=1
        product_cards=list(cards(html))
        if not product_cards:failures+=1;continue
        rows+=len(product_cards)
        for card in product_cards:
            item=make_product(card,category)
            if item and merge(found,item):newly+=1
        completed.add(page)
        state['pagesCompleted'][category]=sorted(completed)
    return {'category':category,'status':'ok' if not failures else 'partial','pages':scanned,
            'cards':rows,'new':newly,'errors':failures,'discoveredPages':len(all_pages)}


def run(args):
    DATA.mkdir(parents=True,exist_ok=True)
    catalog=DATA/'discovered-products.json';state_path=DATA/'focused-sync-state.json'
    existing=[]
    if catalog.exists():
        existing=json.loads(catalog.read_text(encoding='utf-8'))
        if not isinstance(existing,list):raise ValueError('Catalog must be a JSON array; refusing to overwrite.')
    found={str(p.get('modelKey') or p.get('id')):p for p in existing if isinstance(p,dict)}
    # Normalize keys so an existing item cannot be silently replaced by a new source.
    for old in existing:
        if isinstance(old,dict) and old.get('modelKey'):
            found[old['modelKey']]=old
    state={'pagesCompleted':{}}
    if args.resume and state_path.exists():
        state=json.loads(state_path.read_text(encoding='utf-8'))
    targets=[k for k in args.categories.split(',') if k] if args.categories else list(CATEGORIES)
    if any(k not in CATEGORIES for k in targets):raise ValueError('Unknown categories: '+str(targets))
    fetcher=ThrottledFetcher(args.delay)
    counters=collections.Counter()
    report=[]
    for category in targets:
        if counters['fetched']>=args.max_pages:break
        result=process_category(category,fetcher,args,found,state,counters)
        report.append(result)
        # Atomic checkpoint after every category to preserve work on interruption.
        atomic_json(catalog,list(found.values()))
        atomic_json(state_path,state)
        print('CATEGORY '+json.dumps(result,ensure_ascii=False),flush=True)
    summary={'indexedTotal':len(found),'newThisRun':len(found)-len(existing),
        'successfulPages':counters['fetched'],'failedRequests':counters['failed'],
        'categories':report,'fetchErrors':dict(fetcher.errors),
        'remainingCategoryCount':len(targets)-len(report),
        'researchOnly':True,'imageRights':'unverified-third-party',
        'note':'Only public retailer listing references, not Bird Electronics inventory or authorization.'}
    atomic_json(DATA/'focused-sync-report.json',summary)
    print('FOCUSED SYNC '+json.dumps(summary,ensure_ascii=False),flush=True)
    return 0 if any(r.get('pages',0)>0 for r in report) else 2


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--categories',default='',help='Comma separated categories, or all default known categories')
    ap.add_argument('--max-pages',type=int,default=300)
    ap.add_argument('--max-pages-per-category',type=int,default=35)
    ap.add_argument('--delay',type=float,default=1.5)
    ap.add_argument('--resume',action='store_true')
    a=ap.parse_args()
    if a.max_pages<1 or a.max_pages_per_category<1 or a.delay<1:
        ap.error('max pages and delay must be >=1')
    raise SystemExit(run(a))
