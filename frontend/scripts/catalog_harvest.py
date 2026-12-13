#!/usr/bin/env python3
"""Bird Electronics public-product research indexer (stdlib only).

Not a supply/stock importer. This gathers *candidate* product models from publicly
accessible pages and structured product metadata. It respects robots.txt and
rate limits, never logs in or circumvents access controls, and writes to
research/catalog/ only. Product images remain unlicensed references.
"""
from __future__ import annotations
import argparse
import collections
import csv
from datetime import datetime, timezone
import gzip
from html.parser import HTMLParser
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlparse, urlunparse, parse_qs
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'research' / 'catalog'
UA = 'BirdElectronicsResearchBot/1.0 (public product catalog research; respectful crawler)'
VALID = ('televisions','air-conditioners','washing-machines','refrigerators','water-heaters',
'rice-cookers','blenders','microwave-ovens','air-fryers','induction-cookers',
'electric-kettles','dishwashers','water-purifiers','fans','vacuum-cleaners',
'air-purifiers','dehumidifiers','electric-irons','food-processors','juicers',
'sandwich-makers','toasters','coffee-makers','gas-stoves','kitchen-hoods',
'pressure-cookers','electric-ovens','infrared-cookers','water-dispensers',
'air-coolers','room-heaters','hair-dryers','garment-steamers','freezers')
CATEGORIES = [
 ('televisions', r'\b(tv|television|qled|oled|mini.?led|android tv|google tv|led tv|smart tv)\b'),
 ('air-conditioners',r'\b(air conditioner|air conditioning|inverter ac|non.?inverter ac|split ac|portable ac|cassette ac)\b'),
 ('washing-machines',r'\b(washing machine|front.?load washer|top.?load washer|laundry machine|washer dryer)\b'),
 ('refrigerators',r'\b(refrigerator|fridge|refrigeration|ice maker)\b'),
 ('freezers',r'\b(deep freezer|chest freezer|upright freezer)\b'),
 ('water-heaters',r'\b(geyser|water heater|instant heater|hot water heater)\b'),
 ('rice-cookers',r'\b(rice cooker|multi.?cooker|electric cooker|cookmate|multipot)\b'),
 ('blenders',r'\b(blender|mixer grinder|mixie|hand mixer|hand blender|grinder)\b'),
 ('microwave-ovens',r'\b(microwave|solo oven|convection oven|grill microwave)\b'),
 ('air-fryers',r'\b(air fryer|airfryer|nutrifry)\b'),
 ('induction-cookers',r'\b(induction cooker|induction cooktop|induction hob)\b'),
 ('infrared-cookers',r'\b(infrared cooker|ceramic cooker)\b'),
 ('electric-kettles',r'\b(electric kettle|kettle)\b'),
 ('dishwashers',r'\b(dishwasher|dish washer)\b'),
 ('water-purifiers',r'\b(water purifier|ro purifier|water filter)\b'),
 ('fans',r'\b(ceiling fan|rechargeable fan|pedestal fan|table fan|exhaust fan|stand fan)\b'),
 ('air-coolers',r'\b(air cooler|cooling fan)\b'),
 ('vacuum-cleaners',r'\b(vacuum cleaner|vacuum robot|robot vacuum)\b'),
 ('air-purifiers',r'\b(air purifier|air cleaner|hepa purifier)\b'),
 ('dehumidifiers',r'\b(dehumidifier)\b'),
 ('electric-irons',r'\b(steam iron|electric iron|dry iron|iron box)\b'),
 ('garment-steamers',r'\b(garment steamer|steam press)\b'),
 ('food-processors',r'\b(food processor|chopper|food chopper)\b'),
 ('juicers',r'\b(juicer|juice extractor|cold press juicer)\b'),
 ('sandwich-makers',r'\b(sandwich maker|sandwich toaster|waffle maker)\b'),
 ('toasters',r'\b(pop.?up toaster|bread toaster)\b'),
 ('coffee-makers',r'\b(coffee maker|coffee machine|espresso machine|coffee grinder)\b'),
 ('gas-stoves',r'\b(gas stove|gas burner|gas hob|cooktop gas)\b'),
 ('kitchen-hoods',r'\b(kitchen hood|range hood|chimney hood)\b'),
 ('pressure-cookers',r'\b(pressure cooker|electric pressure cooker)\b'),
 ('electric-ovens',r'\b(electric oven|otg oven|baking oven)\b'),
 ('water-dispensers',r'\b(water dispenser|hot cold dispenser)\b'),
 ('room-heaters',r'\b(room heater|space heater|electric heater)\b'),
 ('hair-dryers',r'\b(hair dryer|hair straightener)\b')]
CATEGORY_REGEX = [(k,re.compile(v,re.I)) for k,v in CATEGORIES]
CATEGORY_URL_HINT = {
 'television':'televisions','tv':'televisions','air-conditioner':'air-conditioners',
 'washing-machine':'washing-machines','refrigerator':'refrigerators','freezer':'freezers',
 'geyser':'water-heaters','water-heater':'water-heaters','rice-cooker':'rice-cookers',
 'electric-cooker':'rice-cookers','blender':'blenders','mixer-grinder':'blenders',
 'microwave':'microwave-ovens','oven':'microwave-ovens','air-fryer':'air-fryers',
 'induction-cooker':'induction-cookers','kettle':'electric-kettles','dishwasher':'dishwashers',
 'water-purifier':'water-purifiers','electric-iron':'electric-irons',
 'air-purifier':'air-purifiers','fan':'fans','food-processor':'food-processors',
 'gas-stove':'gas-stoves','kitchen-hood':'kitchen-hoods','juicer':'juicers'}
BRANDS = [
 'Samsung','LG','Sony','TCL','Hisense','Xiaomi','Konka','Haier','Walton','Gree',
 'Midea','Panasonic','Philips','Hitachi','Whirlpool','Sharp','Toshiba','Bosch','Minister',
 'Vision','Marcel','Myone','ROWА','ROWA','Smart','Oraimo','TESY','Kenwood',
 'Delonghi','DeLonghi','Pigeon','Tefal','Beko','Kiam','Electra','Kelvinator','Fujita',
 'Miyako','Kemei','Honor','Havells','Pureit','General','Gazi','Click','CHIGO',
 'Unimax','Viomi','Aiwa','EcoStar','Jamuna','Electro Mart','Ariston','Black+Decker',
 'Zanussi','Electrolux','Nikai','Moulinex','Hindware','Vestel','Casper','Innova',
 'Daikin','Sanford','Transtec','Butterfly','GFC','Vision','ECO+','Kiam','AUX',
 'Electro Mart','Bajaj','Prestige','V-Guard','Livpure','AO Smith','Kent',
 'Black & Decker','Electra','Jamuna','Aiwa','JVCO','General','Impex',
 'Shameem Tropica','Saffron','Conion','MFLIX','Miyako']
EXCLUDED_BRANDS = {'singer','rangs'}
BRAND_REGEX = [(s,re.compile(r'(?<!\w)'+re.escape(s)+r'(?!\w)',re.I)) for s in BRANDS]
MODEL_PATTERN = re.compile(r'(?<![A-Za-z0-9])(?=[A-Za-z0-9_-]{5,32}\b)(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9]{2,16}(?:[-_/][A-Za-z0-9]{2,16}){0,3}(?![A-Za-z0-9])')
SKIP_PATH = re.compile(r'(?:/blog|/news|/login|/register|/account|/cart|/checkout|/contact|/policy|/about|/terms|/privacy|/compare|/support|/offers|/information/)',re.I)
EXCLUDE_EXT = re.compile(r'\.(?:jpg|jpeg|png|webp|svg|gif|css|js|pdf|zip|mp4|woff2?)(?:$|\?)',re.I)


def atomic_json(path: Path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + '.new')
    with open(temp, 'w', encoding='utf-8') as f:
        json.dump(value, f, ensure_ascii=False, indent=2)
        f.write('\n')
    os.replace(temp, path)


def read_json(path, fallback):
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except (FileNotFoundError, ValueError):
        return fallback


def normalize_url(u: str) -> str:
    try:
        p = urlparse(u)
        if p.scheme not in ('http','https') or not p.hostname:
            return ''
        # Drop tracking or pagination-sort query parameters; preserve listing pagination.
        q = ''
        qs=parse_qs(p.query)
        if 'page' in qs and qs['page'][0].isdigit():
            q='page='+qs['page'][0]
        return urlunparse(('https', p.netloc.lower(), p.path.rstrip('/') or '/', '', q, ''))
    except ValueError:
        return ''


def same_site(u, domain):
    host=(urlparse(u).hostname or '').lower()
    domain=domain.lower().removeprefix('www.')
    return host==domain or host=='www.'+domain


def category_of(text: str, url: str = '', fallback='') -> str:
    for category, rx in CATEGORY_REGEX:
        if rx.search(text):
            return category
    path=urlparse(url).path.lower()
    for token, cat in CATEGORY_URL_HINT.items():
        if token in path:
            return cat
    return fallback if fallback in VALID else ''


def brand_of(title: str, schema_brand=None):
    if isinstance(schema_brand, dict):
        schema_brand=schema_brand.get('name')
    if isinstance(schema_brand, str) and len(schema_brand.strip())>=2:
        return schema_brand.strip()[:80]
    for name,rx in BRAND_REGEX:
        if rx.search(title):
            return name
    return ''


def model_of(title: str, structured=None):
    if isinstance(structured, str):
        val=structured.strip()
        if val and len(val)<=70 and re.search(r'\d',val) and re.search(r'[A-Za-z]',val):
            return val
    for m in MODEL_PATTERN.finditer(title):
        value=m.group().strip('.,()')
        if (re.search('[A-Za-z]',value) and re.search(r'\d',value)
            and not re.fullmatch(r'\d+(?:INCH|IN|KG|L|LTR|W|BTU|HZ|CM|GB|TON)',value,re.I)
            and len(value)>=5):
            return value
    return ''


def safe_price(v, currency='BDT'):
    if isinstance(v,(int,float)):
        n=v
    elif isinstance(v,str):
        q=re.sub(r'[^\d.]','',v.replace(',',''))
        try:n=float(q)
        except ValueError:return None
    else:return None
    if currency and str(currency).upper() not in ('BDT','TK','৳'):
        return None
    return int(n) if 1<=n<=50000000 else None


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.meta={};self.structured=[];self.links=[];self.images=[];self.h1=[];self.title=[];self._tag='';self._depth=0;self._script=False;self._buffer=[]
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag=='meta':
            key=(a.get('property') or a.get('name') or '').lower()
            if key and 'content' in a:self.meta[key]=a['content']
        if tag=='a' and a.get('href'):self.links.append(a['href'])
        if tag=='img' and (a.get('src') or a.get('data-src')):
            self.images.append((a.get('src') or a.get('data-src'),a.get('alt','')))
        if tag=='script' and 'ld+json' in a.get('type','').lower():
            self._script=True;self._buffer=[]
        if tag in ('title','h1'):
            self._tag=tag;self._depth+=1
    def handle_endtag(self,tag):
        if tag=='script' and self._script:
            self._script=False
            try:self.structured.append(json.loads(''.join(self._buffer)))
            except (ValueError,TypeError):pass
        if tag in ('title','h1') and self._tag==tag:
            self._tag='';self._depth=max(0,self._depth-1)
    def handle_data(self,data):
        if self._script:self._buffer.append(data)
        if self._tag=='h1':self.h1.append(data)
        elif self._tag=='title':self.title.append(data)


def iter_products(obj):
    if isinstance(obj,dict):
        typ=obj.get('@type',[])
        if isinstance(typ,str):typ=[typ]
        if any(str(t).lower().endswith('product') for t in typ):yield obj
        for v in obj.values():yield from iter_products(v)
    elif isinstance(obj,list):
        for v in obj:yield from iter_products(v)


def best_image(raw,base=""):
    if isinstance(raw,list):raw=raw[0] if raw else None
    if isinstance(raw,dict):raw=raw.get('url') or raw.get('contentUrl')
    if isinstance(raw,str):
        url=urljoin(base,raw.strip())
        if url.startswith('https://') and not re.search(r'logo|banner|placeholder|favicon',url,re.I):return url
    return None


def parse_product_page(html:str, url:str, source:str, hint=''):
    p=Page();p.feed(html)
    matches=[v for obj in p.structured for v in iter_products(obj) if v.get('name')]
    # Multi-product structured ItemList pages are listings, not product pages.
    if len(matches)>1 and not is_productish(url):return None,p.links
    item=matches[0] if matches else None
    if not item:
        # Generic H1 only is too risky to import as a *product*;
        # require itemtype/Product structured fields or product price metadata.
        if not is_productish(url) and not any(k in p.meta for k in ('product:price:amount','og:price:amount')):
            return None,p.links
        item={}
    title=str(item.get('name') or ''.join(p.h1) or p.meta.get('og:title') or '').strip()
    title=re.sub(r'\s+',' ',title)[:240]
    brand=brand_of(title,item.get('brand'))
    # A product must have both a brand and a specific model signal.
    model=model_of(title,item.get('mpn') or item.get('model') or item.get('sku'))
    category=category_of(title,url,hint)
    if not (title and brand and category) or brand.strip().lower() in EXCLUDED_BRANDS or len(title)<12:
        return None,p.links
    img=best_image(item.get('image'),url) or best_image(p.meta.get('og:image'),url)
    if not img:
        # Only select a photograph if its alt text matches the actual model/title.
        def key(s):return re.sub(r'[^a-z0-9]','',str(s).lower())
        model_key=key(model)
        title_key=key(title)
        for candidate,alt in p.images:
            alt_key=key(alt)
            if not alt_key:continue
            if (model_key and len(model_key)>=5 and model_key in alt_key) or (title_key in alt_key or alt_key in title_key and len(alt_key)>=16):
                img=best_image(candidate,url)
                if img:break
    if img and not same_site(img,urlparse(url).hostname or ''):
        # Image CDNs can be legitimate but require manual link review.
        pass
    offer=item.get('offers') or {}
    if isinstance(offer,list):offer=offer[0] if offer else {}
    if not isinstance(offer,dict):offer={}
    price=safe_price(offer.get('price'),offer.get('priceCurrency','BDT'))
    if price is None:
        price=safe_price(p.meta.get('product:price:amount'))
    unique_key=re.sub(r'[^a-z0-9]','',brand.lower())+':'+(re.sub(r'[^a-z0-9]','',model.lower()) if model else 'title'+hashlib.sha256(re.sub(r'[^a-z0-9]','',title.lower()).encode('utf-8')).hexdigest()[:20])
    checksum=hashlib.sha256(unique_key.encode('utf-8')).hexdigest()[:14]
    slug=re.sub(r'[^a-z0-9]+','-',(brand+'-'+(model or title)).lower()).strip('-')[:90]+'-'+checksum[:7]
    checked=datetime.now(timezone.utc).date().isoformat()
    return dict(id='market-'+checksum,slug=slug,title=title,brand=brand,model=model or 'Not stated',modelVerified=bool(model),category=category,
        price=0,oldPrice=None,referencePrice=price,referenceCheckedAt=checked,stock=0,
        featured=False,badge='Research only',short='Model observed in public Bangladesh product listings. Verify specification and availability with a supplier.',
        emoji='📺' if category=='televisions' else '🏠',accent='#e8f0f3',
        specs=({'Model':model} if model else {}),image=img,sourceUrl=url,sourceUrls=[url],imageRights='unverified-third-party',
        catalogStatus='research',discoverySource=source,discoveredAt=checked,modelKey=unique_key),p.links


class ThrottledFetcher:
    def __init__(self,delay):
        self.delay=delay;self.last={};self.robots={};self.sitemaps={};self.errors=collections.Counter();self.robots_errors={};self.host_delay={}
    def fetch(self,u,robots_check=True,maxbytes=8_000_000):
        host=urlparse(u).hostname or ''
        if robots_check and not self.allowed(u):return None
        wait=self.host_delay.get(host,self.delay)-(time.monotonic()-self.last.get(host,0))
        if wait>0:time.sleep(wait)
        self.last[host]=time.monotonic()
        try:
            req=Request(u,headers={'User-Agent':UA,'Accept':'text/html,application/xml;q=0.9,*/*;q=0.5'})
            with urlopen(req,timeout=18) as r:
                if int(r.status)!=200:return None
                t=r.headers.get('Content-Type','').lower()
                if not any(x in t for x in ('text/','xml','html','json','application/octet-stream')):
                    return None
                raw=r.read(maxbytes+1)
                if len(raw)>maxbytes:raise ValueError('Response too large')
                if u.endswith('.gz') or r.headers.get('Content-Encoding')=='gzip':raw=gzip.decompress(raw)
                return raw.decode('utf-8','replace')
        except HTTPError as e:
            if u.endswith('/robots.txt'):self.robots_errors[host]=e.code
            self.errors[f'HTTP {e.code}']+=1
            if e.code==429:time.sleep(min(20,max(2,self.delay*3)))
        except (URLError,OSError,TimeoutError,ValueError) as e:
            self.errors[type(e).__name__]+=1
        return None
    def allowed(self,u):
        p=urlparse(u);host=p.hostname or ''
        if host not in self.robots:
            robot_url=urlunparse((p.scheme,p.netloc,'/robots.txt','','',''))
            raw=self.fetch(robot_url,robots_check=False,maxbytes=500_000)
            if raw is None:
                # Missing robots.txt means no declared crawl restrictions.
                # But network errors / 401 / 403 must not be treated as permission.
                last=self.robots_errors.get(host) if hasattr(self,'robots_errors') else None
                self.robots[host]=True if last in (404,410) else None
                return bool(self.robots[host])
            rp=RobotFileParser();rp.set_url(robot_url);rp.parse(raw.splitlines());
            self.robots[host]=rp
            self.host_delay[host]=max(self.delay,float(rp.crawl_delay(UA) or rp.crawl_delay('*') or 0))
            self.sitemaps[host]=re.findall(r'(?im)^\s*Sitemap:\s*(https?://\S+)',raw)
        rp=self.robots[host]
        return rp is True or bool(rp and rp.can_fetch(UA,u))


def xml_links(xml:str):
    try:
        root=ET.fromstring(xml)
        locs=[(node.text or '').strip() for node in root.iter() if node.tag.lower().endswith('}loc') or node.tag.lower()=='loc']
        return [u for u in locs if u.startswith('https://') or u.startswith('http://')]
    except ET.ParseError:
        return []


def is_productish(u:str):
    p=urlparse(u)
    if SKIP_PATH.search(p.path) or EXCLUDE_EXT.search(p.path):return False
    return bool(re.search(r'/product(?:s)?/|/p/|/[\w-]*(?:tv|television|ac|refrigerator|freezer|washer|washing|geyser|heater|oven|cooker|blender|air-fryer|kettle|dishwasher|purifier|grinder|juicer|toaster|microwave|induction|fan|fryer|coffee|mixer|whirlpool|haier|samsung|lg-|tcl|hisense|konka|walton|midea|philips|panasonic|sharp|singer|vision)[\w-]*$',p.path.lower()))


def site_seed_urls(src,fetcher,maximum=20000):
    host=src['domain'];urls=[]
    # Attempt robots first. If inaccessible, don't crawl that source.
    if not fetcher.allowed(src['url']):
        return [],'robots.txt unavailable or disallows crawler'
    seen=set();pending=collections.deque(fetcher.sitemaps.get(host,[]))
    pending.extend(urljoin(src['url'],x) for x in ('sitemap.xml','sitemap_index.xml','wp-sitemap.xml','product-sitemap.xml','sitemap_products_1.xml'))
    for u in src.get('category_urls',[]):urls.append((u,category_of('',u)))
    urls.append((src['url'],''))
    scanned=0
    while pending and scanned<32 and len(urls)<maximum:
        u=normalize_url(pending.popleft())
        if not u or u in seen or not same_site(u,host):continue
        seen.add(u);scanned+=1
        data=fetcher.fetch(u,maxbytes=12_000_000)
        if not data:continue
        locs=xml_links(data)
        for x in locs:
            if len(urls)>=maximum:break
            if not same_site(x,host):continue
            if re.search(r'(?:sitemap|\.xml(?:\.gz)?)$',urlparse(x).path,re.I):
                if len(seen)+len(pending)<160:pending.append(x)
            elif is_productish(x):
                urls.append((x,category_of('',x)))
    return urls,''


def run(args):
    DATA.mkdir(parents=True,exist_ok=True)
    sources=read_json(DATA/'SOURCES.json',[])
    if args.list_sources:
        for s in sources:print(s['id'],s['url'])
        return 0
    picks=set(args.sources.split(',')) if args.sources else {s['id'] for s in sources}
    unknown=picks-{s['id'] for s in sources}
    if unknown:raise SystemExit('Unknown source ids: '+', '.join(sorted(unknown)))
    sources=[s for s in sources if s['id'] in picks]
    if not sources:raise SystemExit('No sources selected')
    out=DATA/'discovered-products.json'
    existing=read_json(out,[])
    if not isinstance(existing,list):raise SystemExit('Existing discovered-products.json is malformed; not overwriting it.')
    found={p.get('modelKey') or p.get('id'):p for p in existing if isinstance(p,dict)}
    state=read_json(DATA/'crawl-state.json',{}) if args.resume else {}
    visited=set(state.get('visited',[]))
    pending=collections.deque(tuple(v) for v in state.get('pending',[]) if isinstance(v,list) and len(v)==3)
    per_source=collections.Counter(state.get('per_source',{}))
    fetched=0;added=0;discarded=0;fetcher=ThrottledFetcher(args.delay)
    def save():
        atomic_json(out,list(found.values()))
        atomic_json(DATA/'crawl-state.json',{'visited':sorted(visited),'pending':[list(v) for v in pending],
          'per_source':dict(per_source),'lastUpdated':datetime.now(timezone.utc).isoformat(),
          'limits':{'maxPages':args.max_pages,'maxProducts':args.max_products}})
    if not pending:
        buckets={}
        for src in sources:
            print(f'SOURCE PREPARATION {src["id"]}: checking robots.txt, public sitemaps and category links...',flush=True)
            urls,reason=site_seed_urls(src,fetcher)
            if reason:print(f'SKIP {src["id"]}: {reason}',flush=True)
            else:print(f'DISCOVER {src["id"]}: {len(urls)} candidate listing/product URLs',flush=True)
            bucket=collections.deque()
            for url,hint in urls:
                n=normalize_url(url)
                if n and n not in visited:bucket.append((src['id'],n,hint))
            buckets[src['id']]=bucket
        # Fair queue: large retailer sitemaps cannot monopolize the page budget.
        while any(buckets.values()):
            for src in sources:
                bucket=buckets[src['id']]
                if bucket:pending.append(bucket.popleft())
    byid={s['id']:s for s in sources}
    while pending and fetched<args.max_pages and len(found)<args.max_products:
        sid,url,hint=pending.popleft()
        if sid not in byid or url in visited:continue
        src=byid[sid]
        if not same_site(url,src['domain']) or SKIP_PATH.search(urlparse(url).path):continue
        visited.add(url)
        if per_source[sid]>=args.max_per_source:continue
        html=fetcher.fetch(url,maxbytes=3_500_000)
        if not html:continue
        fetched+=1;per_source[sid]+=1
        candidate,links=parse_product_page(html,url,src['name'],hint)
        if candidate:
            key=candidate['modelKey'];old=found.get(key)
            if old:
                ref=old.setdefault('sourceUrls',[old['sourceUrl']])
                if url not in ref and len(ref)<12:ref.append(url)
                if not old.get('image') and candidate.get('image'):old['image']=candidate['image']
            else:
                found[key]=candidate;added+=1
        else:discarded+=1
        # Follow same-site product links and category pagination. Avoid arbitrary spidering.
        if per_source[sid]<args.max_per_source:
            budget=0
            for href in links:
                if budget>=120:break
                nexturl=normalize_url(urljoin(url,href))
                if not nexturl or nexturl in visited or not same_site(nexturl,src['domain']):continue
                p=urlparse(nexturl)
                if SKIP_PATH.search(p.path) or EXCLUDE_EXT.search(p.path):continue
                is_pagination=bool(re.search(r'(?:/page/\d+|[?&]page=\d+)',nexturl,re.I))
                is_product=is_productish(nexturl)
                if is_pagination or is_product:
                    pending.append((sid,nexturl,hint or category_of('',url)));budget+=1
        if fetched%25==0:
            save()
            print(f'PROGRESS pages={fetched} new_models={added} total_research={len(found)} queued={len(pending)}',flush=True)
    save()
    summary={'scannedPagesThisRun':fetched,'newModelsThisRun':added,'discoveredUniqueModels':len(found),
        'unclassifiedPages':discarded,'visitedUrlsToDate':len(visited),
        'sourcePages':dict(per_source),'fetchErrors':dict(fetcher.errors),
        'remainingQueue':len(pending),'stoppedByLimit':bool(pending),
        'generatedAt':datetime.now(timezone.utc).isoformat(),
        'warning':'Research references only. Does not imply complete nationwide coverage, Bird stock, authorized distribution, verified price, warranty or image license.'}
    atomic_json(DATA/'catalog-report.json',summary)
    with open(DATA/'catalog-observations.csv','w',encoding='utf-8-sig',newline='') as fh:
        writer=csv.DictWriter(fh,fieldnames=['brand','model','title','category','sourceUrl','referencePrice','referenceCheckedAt','image','imageRights','catalogStatus'])
        writer.writeheader()
        for p in found.values():writer.writerow({k:p.get(k) for k in writer.fieldnames})
    print('FINISHED',json.dumps(summary,ensure_ascii=False),flush=True)
    return 0


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--sources',default='',help='Comma separated source ids; default all sources')
    ap.add_argument('--list-sources',action='store_true')
    ap.add_argument('--max-pages',type=int,default=5000,help='Maximum pages inspected this run (default 5000)')
    ap.add_argument('--max-per-source',type=int,default=1800)
    ap.add_argument('--max-products',type=int,default=25000)
    ap.add_argument('--delay',type=float,default=1.25,help='Minimum seconds between requests to a source (min 1)')
    ap.add_argument('--resume',action='store_true',help='Continue a saved crawl state')
    opts=ap.parse_args()
    if opts.max_pages<1 or opts.max_per_source<1 or opts.max_products<1 or opts.delay<1:
        ap.error('Limits must be positive and delay must be >=1 second.')
    raise SystemExit(run(opts))
