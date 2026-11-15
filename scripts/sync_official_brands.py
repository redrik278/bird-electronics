#!/usr/bin/env python3
"""Respectful source-linked public manufacturer catalog research for Bird Electronics.

Uses public manufacturer pages only, honors robots.txt, rate limits requests, and
NEVER creates saleable products. Does not download/copy third-party image files.
Verified fields are source observations, not Bird price, stock, or image licenses.
"""
from __future__ import annotations
import argparse
from collections import Counter
from datetime import datetime,timezone
from html import unescape
from html.parser import HTMLParser
import json, re, os, time, sys, csv
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.robotparser import RobotFileParser
from urllib.parse import urljoin,urlparse,parse_qs
from urllib.error import HTTPError,URLError
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'research'/'catalog'/'discovered-products.json'
REPORT=ROOT/'research'/'catalog'/'official-sync-report.json'
CHECKPOINT=ROOT/'research'/'catalog'/'official-sync-state.json'
SEED=ROOT/'research'/'OFFICIAL_BRANDS_V9_SEED.csv'
UA='BirdElectronicsResearchBot/1.0 (public catalog indexing; contact site owners for removal)'
ALLOWED={'vision.com.bd','waltonbd.com','www.haier.com','hisense.com.bd'}
BLOCKED={'singer','rangs'}
CLASSIFY=[('freezers',r'freezer|chest'),('refrigerators',r'refrigerator|fridge|refrigeration'),('televisions',r'\btv\b|television|qled|\b(google tv|smart led)\b'),('air-conditioners',r'air conditioner|\bac\b|cooling capacity|ton inverter'),('washing-machines',r'washing machine|washer|laundry'),('water-heaters',r'geyser|water heater'),('blenders',r'blender|mixer|grinder'),('rice-cookers',r'rice cooker|electric cooker|multi cooker'),('electric-kettles',r'kettle'),('microwave-ovens',r'microwave|grill oven'),('air-fryers',r'air fryer'),('fans',r'fan'),('induction-cookers',r'induction'),('infrared-cookers',r'infrared cooker'),('electric-irons',r'iron'),('water-purifiers',r'water purifier')]
class Meta(HTMLParser):
 def __init__(self):super().__init__();self.meta={};self.h1=[];self._h=False;self.links=[]
 def handle_starttag(self,tag,attrs):
  d=dict(attrs)
  if tag=='meta':self.meta[(d.get('property') or d.get('name') or '').lower()]=d.get('content','')
  if tag=='a' and d.get('href'):self.links.append(d['href'])
  if tag=='h1':self._h=True
 def handle_endtag(self,tag):
  if tag=='h1':self._h=False
 def handle_data(self,v):
  if self._h:self.h1.append(v)

def slug(s):return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')[:100]
def utc():return datetime.now(timezone.utc).isoformat()
def category(text,path=''):
 raw=(text+' '+path).lower()
 for k,rx in CLASSIFY:
  if re.search(rx,raw,re.I):return k
 return ''
def price(v):
 s=re.sub(r'[^0-9]','',str(v or ''))
 n=int(s) if s else 0
 return n if 100<=n<=50000000 else None

def candidate(brand,title,model,cat,reference,source,image=None,key=None):
 brand=brand.strip();model=str(model or '').strip();title=unescape(re.sub(r'\s+',' ',str(title or '')).strip())
 if not brand or brand.lower() in BLOCKED or not cat or not title or not source.startswith('https://'):return None
 if not model and len(title)<10:return None
 mkey=brand.lower()+':'+slug(model or title)
 return dict(id='official-'+slug(brand)+'-'+slug(model or title),modelKey=mkey,model=model,
   slug=slug(brand+' '+(model or title)),title=title,brand=brand,category=cat,
   price=0,stock=0,featured=False,referencePrice=reference,referenceCheckedAt=datetime.now(timezone.utc).date().isoformat(),
   referencePriceSource=brand+' official Bangladesh catalog',short='Official manufacturer catalog listing; selling price and Bird stock not confirmed',
   emoji={'televisions':'📺','refrigerators':'🧊','freezers':'🧊','water-heaters':'🚿','air-conditioners':'❄️','washing-machines':'🧺'}.get(cat,'🏠'),
   accent='#e7f0f4',specs={'Brand':brand,**({'Model':model} if model else {})},
   image=image,sourceUrl=source,imageRights='Manufacturer link for research reference only; commercial image rights must be obtained',catalogStatus='research')

def parse_haier(html,url):
 m=Meta();m.feed(html)
 model=(re.search(r'"modelno"\s*:\s*"([^"]+)',html) or [None,None])[1]
 name=(re.search(r'"pname"\s*:\s*"([^"]+)',html) or [None,None])[1]
 ref=(re.search(r'"mop_price"\s*:\s*"(\d+)',html) or [None,None])[1]
 if not model:return []
 label=unescape(name or ' '.join(m.h1) or '')
 cat=category(label,url)
 if '/tvs/' in url:cat='televisions'
 if '/water-heaters/' in url:cat='water-heaters'
 if '/refrigerators/' in url:cat='refrigerators'
 if '/freezers/' in url:cat='freezers'
 if '/washing-machines/' in url:cat='washing-machines'
 if '/air-conditioners/' in url:cat='air-conditioners'
 title='Haier '+model+' '+label
 img=m.meta.get('og:image')
 obj=candidate('Haier',title,model,cat,price(ref),url,img)
 return [obj] if obj else []

def parse_walton(html,url,cat):
 results=[]
 for part in re.split(r'<div\s+class=["\']single-prodcut["\']\s*>',html,flags=re.I)[1:]:
  h6=re.search(r'<h6\b[^>]*>\s*<a\s+[^>]*href=["\']([^"\']+)["\'][^>]*>(.*?)</a>',part,re.I|re.S)
  if not h6:continue
  model=unescape(re.sub('<[^>]+>',' ',h6.group(2))).strip();model=re.sub(r'\s*\(INVERTER\)\s*','',model,flags=re.I)
  if not re.match(r'^[A-Z]{2,5}[-/][A-Z0-9-]{5,80}$',model,re.I):continue
  source=unescape(h6.group(1)).split('?')[0]
  pic=re.search(r'<div\s+class=["\']image["\'][^>]*>.*?<img\s+[^>]*src=["\']([^"\']+)',part[:1700],re.I|re.S)
  price_tag=re.search(r'class=["\']price-style["\'][^>]*>\s*(?:Tk\.|৳)\s*([0-9,]+)',part[:2400],re.I|re.S)
  pval=price(price_tag.group(1)) if price_tag else None
  obj=candidate('Walton','Walton '+('Deep Freezer ' if cat=='freezers' else 'Refrigerator ')+model,model,cat,pval,source,unescape(pic.group(1)) if pic else None)
  if obj:results.append(obj)
 return results

def parse_vision(html,url):
 # Official Next.js pages embed a JSON-escaped server-rendered product object.
 # Decode embedded React flight quotes, then use JSONDecoder to read each full product object.
 h=html.replace('\\"','"')
 out=[];decoder=json.JSONDecoder();seen=set()
 for match in re.finditer(r'"product"\s*:\s*\{',h):
  try:
   d,_=decoder.raw_decode(h[match.end()-1:])
   if not isinstance(d,dict) or not d.get('title') or d.get('id') in seen:continue
   seen.add(d.get('id'))
   title='VISION '+d['title'] if not str(d['title']).lower().startswith('vision') else d['title']
   c=category(str(d.get('category','')),str(d.get('categorySlug',''))+' '+title)
   vision_category=str(d.get('categorySlug','')).lower()
   standard={'televisions','air-conditioners','washing-machines','refrigerators','water-heaters','rice-cookers','blenders','microwave-ovens','air-fryers','induction-cookers','electric-kettles','dishwashers','water-purifiers','freezers','fans','vacuum-cleaners','air-purifiers','dehumidifiers','electric-irons','food-processors','juicers','sandwich-makers','toasters','coffee-makers','gas-stoves','kitchen-hoods','pressure-cookers','electric-ovens','infrared-cookers','water-dispensers','air-coolers','room-heaters','hair-dryers','garment-steamers'}
   if vision_category in standard:c=vision_category
   if vision_category in ('chest-freezers','deep-freezers'):c='freezers'
   if not c:c='other-home-electronics'  # VISION official catalog may include household/lifestyle goods outside appliance families
   source='https://vision.com.bd/products/'+str(d.get('slug',''))
   img=d.get('image')
   model=str(d.get('model') or d.get('sku') or '')
   obj=candidate('VISION',title,model,c,price(d.get('price')),source,img)
   if obj:out.append(obj)
  except (ValueError,TypeError,KeyError):continue
 return out

def parse_hisense(html,url,cat):
 results=[]
 for part in re.split(r'<li\s+class=["\'][^"\']*product-item[^"\']*["\']',html,flags=re.I)[1:]:
  href=re.search(r'<a\s+href=["\'](https://hisense\.com\.bd/[^"\']+)["\']',part[:900],re.I)
  image=re.search(r'<img\b[^>]*(?:data-src|src)=["\']([^"\']+)["\']',part[:1500],re.I)
  name=re.search(r'<a\s+[^>]*class=["\'][^"\']*product-item-link[^"\']*["\'][^>]*>(.*?)</a>',part[:5000],re.I|re.S)
  pr=re.search(r'data-price-amount=["\'](\d+)["\']',part[:6000],re.I)
  if not href or not name:continue
  title=unescape(re.sub(r'<[^>]+>',' ',name.group(1))).strip()
  if not title.lower().startswith('hisense'):title='Hisense '+title
  model=''
  code=re.findall(r'\b(?=[A-Za-z0-9-]{5,32}\b)(?=[A-Za-z0-9-]*\d)[A-Za-z]{1,6}[A-Za-z0-9-]{3,25}\b',title)
  if code:model=code[-1]
  obj=candidate('Hisense',title,model,cat,price(pr.group(1)) if pr else None,href.group(1),image.group(1) if image else None)
  if obj:results.append(obj)
 return results

class Throttled:
 """Respect robots rules, and distinguish genuine disallows from fetch errors.

 Fetch robots.txt using exactly the same disclosed user agent as product requests.
 A 404/410 robots file has no published policy (standard allow). A 401/403,
 429, 5xx, timeout, invalid response, or unreachable robots policy is a
 conservative stop, not a signal to impersonate another client.
 """
 def __init__(self,delay):
  self.delay=delay;self.last={};self.robots={};self.robots_status={};self.errors=[];self.denied_once=set()
 def _load_robots(self,host):
  if host in self.robots:return
  url=f'https://{host}/robots.txt'
  policy=RobotFileParser();policy.set_url(url)
  policy_name='';detail=''
  try:
   req=Request(url,headers={'User-Agent':UA,'Accept':'text/plain,*/*;q=0.5'})
   with urlopen(req,timeout=18) as resp:
    final=resp.geturl() if hasattr(resp,'geturl') else getattr(resp,'url',url)
    if urlparse(final).netloc.lower()!=host:raise ValueError('robots redirected outside original host')
    status=getattr(resp,'status',200)
    raw=resp.read(512001)
    if status!=200:raise ValueError(f'robots unexpected HTTP {status}')
    if len(raw)>512000:raise ValueError('robots file exceeds 500KB')
    body=raw.decode('utf-8-sig','replace')
    if re.search(r'<\s*(?:!doctype|html|head|body)\b',body[:500],re.I):
     raise ValueError('robots returned HTML instead of rules')
    # An empty plain-text robots file is valid and means no restrictions.
    if body.strip() and not re.search(r'^\s*(?:user-agent|allow|disallow|sitemap|crawl-delay)\s*:',body,re.I|re.M):
     raise ValueError('robots body is not a valid robots directives file')
    policy.parse(body.splitlines());policy_name='fetched';detail='HTTP 200 rules parsed'
  except HTTPError as exc:
   if exc.code in (404,410):
    policy.allow_all=True;policy_name='not_found';detail=f'HTTP {exc.code}: no robots file published'
   else:
    policy=None;policy_name='unavailable';detail=f'HTTP {exc.code}: robots access not confirmed'
  except (URLError,TimeoutError,OSError,ValueError) as exc:
   policy=None;policy_name='unavailable';detail=f'{type(exc).__name__}: {str(exc)[:180]}'
  self.robots[host]=policy
  self.robots_status[host]={'status':policy_name,'detail':detail,'robotsUrl':url}
  print('ROBOTS '+host+' '+policy_name+' — '+detail,flush=True)
  if policy is None:self.errors.append('ROBOTS UNAVAILABLE '+host+': '+detail+'; denied conservatively')
 def allowed(self,url):
  p=urlparse(url);host=p.netloc.lower()
  if p.scheme!='https' or host not in ALLOWED:return False
  self._load_robots(host)
  policy=self.robots[host]
  if policy is None:return False
  return bool(policy.can_fetch(UA,url))
 def get(self,url,maxbytes=6_000_000):
  host=urlparse(url).netloc.lower()
  if not self.allowed(url):
   if host not in self.denied_once:
    reason=self.robots_status.get(host,{}).get('detail','forbidden host or scheme')
    self.errors.append('SKIPPED access policy '+host+': '+reason)
    self.denied_once.add(host)
   return ''
  pause=self.delay-(time.monotonic()-self.last.get(host,-1e9))
  if pause>0:time.sleep(pause)
  self.last[host]=time.monotonic()
  try:
   with urlopen(Request(url,headers={'User-Agent':UA,'Accept':'text/html,application/xml;q=.9'}),timeout=20) as resp:
    final=resp.geturl() if hasattr(resp,'geturl') else getattr(resp,'url',url)
    if final and urlparse(final).netloc.lower() not in ALLOWED:
     self.errors.append('REDIRECT BLOCKED '+url+' -> '+str(final));return ''
    raw=resp.read(maxbytes+1)
    if len(raw)>maxbytes:self.errors.append('PAGE TOO LARGE '+url);return ''
    return raw.decode('utf-8','replace')
  except HTTPError as e:
   self.errors.append(f'PAGE HTTP {e.code} {url}');return ''
  except (URLError,TimeoutError,OSError) as e:
   self.errors.append(f'PAGE NETWORK {url}: {type(e).__name__}: {str(e)[:160]}');return ''

def diagnose():
 """Lightweight readable connectivity probe, without crawling lists."""
 known={
  'walton':'https://waltonbd.com/refrigerator-freezer/no-frost-refrigerator',
  'haier':'https://www.haier.com/bd/tvs/h75p7ux.shtml',
  'hisense':'https://hisense.com.bd/refrigerator.html',
  'vision':'https://vision.com.bd/products',
 }
 client=Throttled(1.25)
 results=[]
 for brand,url in known.items():
  permitted=client.allowed(url)
  body=client.get(url) if permitted else ''
  results.append({'brand':brand,'permittedByRobots':permitted,'pageFetched':bool(body),'bytes':len(body.encode('utf-8')),'robots':client.robots_status.get(urlparse(url).netloc.lower()),'url':url})
 print('NETWORK DIAGNOSTICS '+json.dumps({'sources':results,'errors':client.errors},indent=2),flush=True)
 return 0

def atomic(path,obj):
 path.parent.mkdir(parents=True,exist_ok=True)
 temp=path.with_suffix(path.suffix+'.new')
 temp.write_text(json.dumps(obj,indent=2,ensure_ascii=False)+'\n',encoding='utf-8');os.replace(temp,path)

def modelkey(item):return item.get('modelKey') or (str(item.get('brand','')).lower()+':'+slug(item.get('model') or item.get('title','')))

def seed_official_urls(brands):
 """Use already-attributed official URLs as a discovery fallback, never as new facts.
 The product page must be fetched successfully to create a new record.
 """
 rows=[]
 if not SEED.is_file():return rows
 with SEED.open(encoding='utf-8-sig',newline='') as f:
  for item in csv.DictReader(f):
   brand=str(item.get('brand','')).strip().lower()
   url=str(item.get('sourceUrl','')).strip()
   host=urlparse(url).netloc.lower()
   allowed={'haier':'www.haier.com','walton':'waltonbd.com','vision':'vision.com.bd','hisense':'hisense.com.bd'}
   if brand not in brands or host!=allowed.get(brand):continue
   # Only exact manufacturer product pages for the Haier fallback.
   if brand=='haier' and not url.endswith('.shtml'):continue
   if brand=='haier':rows.append(('haier',url,''))
 return rows

def sitemap_locs(xml):
 """Parse namespaced XML sitemaps with a conservative URL-list fallback."""
 if not xml:return []
 try:
  root=ET.fromstring(xml)
  return [x.text.strip() for x in root.iter() if x.tag.split('}')[-1]=='loc' and x.text]
 except ET.ParseError:
  return [unescape(x.strip()) for x in re.findall(r'<loc\b[^>]*>([^<]+)</loc>',xml,re.I)]

def build_queue(client,brands):
 urls=[];discoveries={b:0 for b in brands}
 if 'haier' in brands:
  base='https://www.haier.com/bd/'
  cats=['refrigerators/','freezers/','washing-machines/','air-conditioners/','tvs/','water-heaters/']
  for sitemap in ('https://www.haier.com/bd/sitemap.xml',):
   contents=client.get(sitemap,10_000_000)
   for link in sitemap_locs(contents):
    if link.startswith(base) and link.endswith('.shtml') and any('/bd/'+cat in link for cat in cats):
     urls.append(('haier',link,''))
  if not any(b=='haier' for b,_,_ in urls):
   client.errors.append('HAIER DISCOVERY WARNING: official sitemap returned no product URLs; trying category navigation and known official seed URLs')
  for cat in cats:
   listing=base+cat
   html=client.get(listing)
   for rel in set(re.findall(r'(?:href|content)=["\']([^"\']+\.shtml)["\']',html,re.I)):
    full=urljoin(listing,unescape(rel))
    if full.startswith(listing):urls.append(('haier',full,''))
  urls.extend(seed_official_urls(brands))
 if 'vision' in brands:
  base='https://vision.com.bd'
  paths=['/products','/tv-av/televisions','/air-conditioning-refrigeration/refrigerators','/air-conditioning-refrigeration/all','/home-appliances/washing-machines','/home-appliances/all','/kitchen-appliances/all','/kitchen-appliances/blenders','/kitchen-appliances/rice-cookers','/kitchen-appliances/kettles','/kitchen-appliances/ovens','/kitchen-appliances/air-fryers','/kitchen-appliances/induction-cookers']
  for path in paths:
   for page in range(1,22):urls.append(('vision',base+path+('' if page==1 else f'?page={page}'),''))
 if 'walton' in brands:
  base='https://waltonbd.com/'
  paths=[('refrigerator-freezer/direct-cool-refrigerator','refrigerators'),('refrigerator-freezer/no-frost-refrigerator','refrigerators'),('freezer','freezers')]
  for path,cat in paths:
   for page in range(1,21):urls.append(('walton',base+path+f'?page={page}&limit=100',cat))
 if 'hisense' in brands:
  for path,cat in [('tv.html','televisions'),('refrigerator.html','refrigerators'),('air-conditioner.html','air-conditioners'),('washing-machine.html','washing-machines')]:
   for page in range(1,15):urls.append(('hisense','https://hisense.com.bd/'+path+('' if page==1 else '?p='+str(page)),cat))
 ordered=[];seen=set()
 for entry in urls:
  if entry[1] not in seen:
   ordered.append(entry);seen.add(entry[1]);discoveries[entry[0]]+=1
 return ordered,discoveries

def run(args):
 brands=[x.strip().lower() for x in args.brands.split(',') if x.strip()]
 if not brands or any(x not in {'vision','walton','haier','hisense'} for x in brands):raise SystemExit('Only first-party VISION, Walton, Haier and Hisense sources are supported.')
 existing=json.loads(OUT.read_text(encoding='utf-8')) if OUT.exists() else []
 if not isinstance(existing,list):raise SystemExit('Existing index is invalid; not overwriting.')
 found={modelkey(x):x for x in existing if isinstance(x,dict) and str(x.get('brand','')).lower() not in BLOCKED}
 state=json.loads(CHECKPOINT.read_text(encoding='utf-8')) if args.resume and CHECKPOINT.exists() else {'visited':[]}
 visited=set(state.get('visited',[]));stats=Counter();client=Throttled(args.delay)
 planned,discovered=build_queue(client,brands)
 metrics={b:{'plannedUrls':discovered.get(b,0),'attempted':0,'pagesRead':0,'parsedRows':0,'merged':0,'failed':0} for b in brands}
 print('DISCOVERY '+json.dumps(discovered,sort_keys=True),flush=True)
 for source,url,cat in planned:
  if url in visited:continue
  if stats['pages']>=args.max_pages or len(found)>=args.max_models:break
  stats['attempted']+=1;metrics[source]['attempted']+=1
  h=client.get(url)
  if not h:
   metrics[source]['failed']+=1
   continue # A failed request is NOT visited. A future --resume may retry it.
  visited.add(url);stats['pages']+=1;metrics[source]['pagesRead']+=1
  try:
   if source=='vision':rows=parse_vision(h,url)
   elif source=='walton':rows=parse_walton(h,url,cat)
   elif source=='hisense':rows=parse_hisense(h,url,cat)
   else:rows=parse_haier(h,url)
  except Exception as e:
   client.errors.append(f'PARSER ERROR {source} {url}: {type(e).__name__}: {e}');metrics[source]['failed']+=1;continue
  metrics[source]['parsedRows']+=len(rows)
  for item in rows:
   key=modelkey(item);old=found.get(key)
   if not old or (item.get('image') and not old.get('image')) or (item.get('referencePrice') is not None and old.get('referencePrice') is None):
    found[key]=item;metrics[source]['merged']+=1;stats['merged']+=1
  if stats['attempted']%20==0:
   atomic(OUT,list(found.values()));atomic(CHECKPOINT,{'visited':sorted(visited),'updatedAt':utc()})
   print(f'PROGRESS attempted={stats["attempted"]} pages={stats["pages"]} indexed={len(found)}',flush=True)
 atomic(OUT,list(found.values()));atomic(CHECKPOINT,{'visited':sorted(visited),'updatedAt':utc()})
 for brand in brands:
  metrics[brand]['indexedNow']=sum(str(x.get('brand','')).lower()==brand for x in found.values())
 missing=[b for b in brands if metrics[b]['parsedRows']==0]
 remaining=sum(url not in visited for _,url,_ in planned)
 report={'date':utc(),'requestedBrands':brands,'pagesRead':stats['pages'],'attempted':stats['attempted'],'newOrUpdated':stats['merged'],'totalIndex':len(found),'byBrand':dict(Counter(str(x.get('brand')) for x in found.values())),'bySource':metrics,'missingBrandDataThisRun':missing,'remainingUrls':remaining,'errors':client.errors[-400:],'robotsStatus':getattr(client,'robots_status',{}),'complete':not missing and remaining==0,'runFinished':True,'note':'Complete refers only to this bounded sync, never all products in Bangladesh. Research records are not saleable.'}
 atomic(REPORT,report)
 print(json.dumps({k:report[k] for k in ('pagesRead','attempted','newOrUpdated','totalIndex','byBrand','bySource','missingBrandDataThisRun','remainingUrls','complete')},indent=2),flush=True)
 if client.errors:
  print('FIRST ERRORS:',flush=True)
  for e in client.errors[:12]:print(' - '+str(e)[:260],flush=True)
 if missing:
  print('WARNING: Some requested official sources returned no parsed products. See official-sync-report.json errors; successful existing data was kept.',flush=True)
 return 0

if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('--brands',default='walton,vision,haier,hisense');a.add_argument('--max-pages',type=int,default=1200);a.add_argument('--max-models',type=int,default=30000);a.add_argument('--delay',type=float,default=1.25);a.add_argument('--resume',action='store_true');a.add_argument('--diagnose',action='store_true')
 opts=a.parse_args()
 if opts.max_pages<1 or opts.max_models<1 or opts.delay<1:raise SystemExit('Invalid limits; minimum delay is 1 second')
 sys.exit(diagnose() if opts.diagnose else run(opts))
