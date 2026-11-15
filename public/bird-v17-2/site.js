/* Bird Electronics v17: reversible, runtime-only visual layer.
   No pricing, inventory, checkout, auth or payment logic is modified. */
(() => {
  'use strict';
  if (typeof window === 'undefined' || window.__birdV172Loaded) return;
  window.__birdV172Loaded = true;
  window.__birdV17Loaded = true;
  const dir = '/bird-v17/';
  const categoryIconDir = '/bird-v17-2/icons/';
  const address = '455 DIT Road, TV Center, West Rampura, Dhaka, Bangladesh';
  const mappedCategories = [
    ['televisions',['televisions','smart tv','tv models','television']],
    ['air-conditioners',['air conditioners','ac models','air conditioner']],
    ['washing-machines',['washing machines','washing machine']],
    ['refrigerators-freezers',['refrigerators & freezers','refrigerators','refrigerator','fridges']],
    ['geysers-water-heaters',['geysers & water heaters','water heaters','geysers']],
    ['rice-electric-cookers',['rice & electric cookers','rice cookers','electric cookers']],
    ['blenders-mixers',['blenders & mixers','blenders','mixers']],
    ['microwave-ovens',['microwave ovens','microwave']],
    ['air-fryers',['air fryers','air fryer']],
    ['induction-cookers',['induction cookers','induction cooker']],
    ['electric-kettles',['electric kettles','electric kettle']],
    ['dishwashers',['dishwashers','dishwasher']],
    ['water-purifiers',['water purifiers','water purifier']],
    ['deep-freezers',['deep freezers','deep freezer']],
    ['fans',['fans','fan']],
    ['vacuum-cleaners',['vacuum cleaners','vacuum cleaner']],
    ['air-purifiers',['air purifiers','air purifier']],
    ['dehumidifiers',['dehumidifiers','dehumidifier']],
    ['electric-irons',['electric irons','electric iron']],
    ['food-processors',['food processors','food processor']],
    ['juicers',['juicers','juicer']],
    ['sandwich-makers',['sandwich makers','sandwich maker']],
    ['toasters',['toasters','toaster']],
    ['coffee-makers',['coffee makers','coffee maker']],
    ['gas-stoves',['gas stoves','gas stove']],
    ['kitchen-hoods',['kitchen hoods','kitchen hood']],
    ['pressure-cookers',['pressure cookers','pressure cooker']],
    ['electric-ovens',['electric ovens','electric oven']],
    ['infrared-cookers',['infrared cookers','infrared cooker']],
    ['water-dispensers',['water dispensers','water dispenser']],
    ['air-coolers',['air coolers','air cooler']],
    ['room-heaters',['room heaters','room heater']],
    ['hair-dryers',['hair dryers','hair dryer']],
    ['garment-steamers',['garment steamers','garment steamer']],
    ['other-home-electronics',['other home electronics','home electronics']]
  ];
  const slugLabel = new Map(mappedCategories.map(([key,aliases]) => [key, aliases[0].replace(/\b\w/g, m => m.toUpperCase())]));
  const isCartoon = s => /[\p{Extended_Pictographic}\uFE0E\uFE0F]/u.test(s || '');
  const normalize = s => (s || '').toLowerCase().replace(/\s+/g,' ').trim();
  let sources = null;
  let config = {categoryOrder:['televisions','air-conditioners','washing-machines','refrigerators-freezers','blenders-mixers'],productIds:[],rotationSeconds:6,refreshMinutes:5};
  const imageForKey = (key, width=720) => {
    const row = sources && sources.photos.find(p=>p.key===key);
    if (!row) return null;
    const local = `${dir}photos/${key}.jpg`;
    const remote = `https://images.pexels.com/photos/${row.id}/pexels-photo-${row.id}.jpeg?auto=compress&cs=tinysrgb&w=${width}&q=84`;
    return {local, remote, row};
  };
  function createPhoto(key,width,label){
    const src = imageForKey(key,width);
    if(!src){const d=document.createElement('span');d.className='bird-v17-no-photo';d.textContent='Photo pending';d.setAttribute('aria-label',`${label || key} image pending approval`);return d;}
    const im=document.createElement('img');im.className='bird-v17-category-photo';im.alt=`Illustrative photo: ${label||src.row.label}; not a specific product model`;
    im.src=src.local;im.loading='lazy';im.decoding='async';im.width=width;im.height=width;
    im.addEventListener('error',()=>{if(im.dataset.birdRemote==='tried') {im.replaceWith(createPending(label)); return;} im.dataset.birdRemote='tried';im.src=src.remote;},{passive:true});
    return im;
  }
  function createPending(label){const el=document.createElement('span');el.className='bird-v17-no-photo';el.textContent='Photo pending';el.setAttribute('aria-label',`${label||'Product'} photo pending rights review`);return el;}
  function categoryFromContext(text){
    const t=normalize(text);
    if(!t)return null;
    for(const [key,aliases] of mappedCategories){if(aliases.some(alias=>t===alias||t.startsWith(`${alias} `)))return key;}
    for(const [key,aliases] of mappedCategories){if(aliases.some(alias=>new RegExp(`(^|[^a-z])${alias.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}([^a-z]|$)`,'i').test(t)))return key;}
    return null;
  }
  function closestCategory(leaf){
    let p=leaf.parentElement;
    for(let n=0;p && n<5;p=p.parentElement,n++){
      if(p.closest('#bird-v17-hero-root, #bird-v17-contact-dock'))return null;
      const ownText=normalize(p.textContent).slice(0,240);
      if(ownText.length>150)break;
      const c=categoryFromContext(ownText);if(c)return c;
    }
    return null;
  }
  // v17.2: precise, idempotent, post-hydration category icon replacement.
  function exactCategory(text){
    const t=normalize(text);
    if(!t||t.length>70)return null;
    for(const [key,aliases] of mappedCategories){if(aliases.some(a=>t===normalize(a)))return key;}
    return null;
  }
  function visibleCategoryHeadingNodes(){
    const main=document.querySelector('main');
    if(!main)return [];
    // Names are exact, so unrelated product and brand headings are not touched.
    return [...main.querySelectorAll('h2,h3,h4,h5,strong')].filter(el=>{
      if(el.closest('#bird-v17-hero-root,#bird-v17-contact-dock'))return false;
      return !!exactCategory(el.textContent||'');
    });
  }
  function categoryCard(heading){
    let p=heading.parentElement;
    for(let n=0;p&&n<8;p=p.parentElement,n++){
      if(p.closest('#bird-v17-hero-root,#bird-v17-contact-dock'))return null;
      const r=p.getBoundingClientRect();
      if(r.width<150||r.width>470||r.height<112||r.height>400)continue;
      const labels=[...p.querySelectorAll('h2,h3,h4,h5,strong')].filter(el=>exactCategory(el.textContent||''));
      if(labels.length!==1)continue;
      // The small individual category card, not the complete section/grid.
      return p;
    }
    return null;
  }
  function iconSlot(card,heading){
    const headerTop=heading.getBoundingClientRect().top;
    const candidates=[...card.querySelectorAll('div,span,i,em,b')];
    let winner=null,score=-Infinity;
    for(const el of candidates){
      if(el===heading||el.contains(heading)||el.closest('#bird-v17-hero-root,#bird-v17-contact-dock'))continue;
      const r=el.getBoundingClientRect();
      if(r.width<43||r.width>120||r.height<43||r.height>120)continue;
      if(r.top>headerTop+6)continue;
      if(r.height<r.width*.63||r.height>r.width*1.56)continue;
      const t=(el.textContent||'').trim();
      const small=t.length<12;
      const hasGlyph=small&&isCartoon(t);
      const cls=String(el.className||'').toLowerCase();
      const existing=el.classList?.contains('bird-v17-photo-container');
      const s=(hasGlyph?140:0)+(existing?90:0)+(/icon|emoji|picture|media|illustration|image/.test(cls)?65:0)+Math.min(r.width,r.height)-Math.max(0,r.top-card.getBoundingClientRect().top);
      if(s>score){winner=el;score=s;}
    }
    return score>=35?winner:null;
  }
  function applyCategoryIcons(){
    let count=0;
    for(const heading of visibleCategoryHeadingNodes()){
      const key=exactCategory(heading.textContent||'');
      if(!key)continue;
      const card=categoryCard(heading);
      if(!card||card.dataset.birdV172Applied==='true')continue;
      const src=categoryIconDir+key+'.webp';
      let target=iconSlot(card,heading);
      if(!target){
        target=document.createElement('div');
        target.className='bird-v172-icon-slot bird-v172-icon-slot-inserted';
        const parent=heading.parentElement;
        if(!parent)continue;
        parent.insertBefore(target,heading);
      }
      target.classList.add('bird-v172-icon-slot');
      // Previous v17 photos or emoji remain behind this isolated overlay.
      // Never rewrite React-owned text or replace its children.
      if(!target.querySelector(':scope > .bird-v172-category-img')){
        const img=document.createElement('img');
        img.className='bird-v172-category-img';
        img.src=src; img.alt='Illustration of '+(slugLabel.get(key)||key);
        img.loading='lazy';img.decoding='async';img.width=1024;img.height=1024;
        img.onerror=()=>{img.style.display='none';target.classList.add('bird-v172-no-asset');};
        target.appendChild(img);
      }
      card.dataset.birdV172Applied='true';
      count++;
    }
    return count;
  }
  function isHome(){return location.pathname==='/'||location.pathname==='';}
  function findHero(){
    if(!isHome())return null;
    const headings=[...document.querySelectorAll('main h1, main h2')];
    const heading=headings.find(el=>/everything your home deserves/i.test(el.textContent||''));
    if(!heading)return null;
    let p=heading.parentElement; const picks=[];
    for(let n=0;p && n<9;p=p.parentElement,n++){
      const r=p.getBoundingClientRect();
      const style=getComputedStyle(p);
      const text=p.textContent||'';
      if(r.width<360||r.height<200||r.height>850)continue;
      if(text.includes('Smart TVs for every space')||text.includes('Feel the difference'))continue;
      const decorated=style.backgroundImage!=='none'||style.backgroundColor!=='rgba(0, 0, 0, 0)';
      picks.push({p,r,decorated});
    }
    // Prefer decorated element closest to the left hero heading and not spanning right-side promos.
    const pick=picks.find(x=>x.decorated&&x.r.width>420)||picks.find(x=>x.r.width>420);
    return pick?.p || null;
  }
  function clean(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function safeLink(text){return /^\/[-a-z0-9/?=&_.]*$/i.test(text)?text:'/shop';}
  let hero = null;
  let approved=[];let current=0;let pause=false;
  function getSlides(){
    const products=approved.filter(p=>p&&String(p.id).length<150&&p.title&&Number.isInteger(Number(p.price_bdt))&&Number(p.price_bdt)>0);
    if(products.length){
      const ordered=[];
      for(const id of config.productIds||[]){const match=products.find(p=>String(p.id)===String(id));if(match&&!ordered.includes(match))ordered.push(match);}
      for(const p of products){if(!ordered.includes(p))ordered.push(p);if(ordered.length>=5)break;}
      return ordered.slice(0,5).map(p=>({label:p.title,eyebrow:'Approved store inventory',desc:`${p.brand||'Bird Electronics'}${p.model?' · '+p.model:''}`,href:'/v15-checkout',image:typeof p.image_url==='string'&&/^https:\/\//i.test(p.image_url)?p.image_url:null,key:String(p.category||'').trim()||null,kind:'product'}));
    }
    return (config.categoryOrder||[]).slice(0,5).map(key=>({key,label:slugLabel.get(key)||key,eyebrow:'Explore our collections',desc:'Browse the category. Product prices and availability are confirmed by our team.',href:'/category/'+key,image:null,kind:'category'}));
  }
  function drawSlide(){
    if(!hero)return;
    const slides=getSlides();if(!slides.length)return;
    current=((current%slides.length)+slides.length)%slides.length;
    const slide=slides[current];
    const fallbackKey = String(slide.key || '').trim();
    const keyAliases = {refrigerators:'refrigerators-freezers',blenders:'blenders-mixers','water-heaters':'geysers-water-heaters','rice-cookers':'rice-electric-cookers',freezers:'deep-freezers'};
    const candidateKey = keyAliases[fallbackKey] || fallbackKey;
    const heroArt = mappedCategories.some(([key])=>key===candidateKey) ? candidateKey : 'other-home-electronics';
    const localFallback = '/bird-v30/icons/' + heroArt + '.webp';
    const photo = slide.image || (slide.kind==='category' && imageForKey(fallbackKey,1600)?.local) || localFallback;
    const backup = slide.kind==='category' ? imageForKey(fallbackKey,1600)?.remote || '' : '';
    const main=hero.querySelector('.bird-v17-hero-card');if(!main)return;
    const href=safeLink(slide.href);
    const headline=slide.kind==='product'?(slide.image?'Featured product image':'Illustrative appliance image'):'Featured appliance collection';
    main.innerHTML=`<div class="bird-v17-hero-copy"><span class="bird-v17-eyebrow">${clean(slide.eyebrow)}</span><h2>${clean(slide.label)}</h2><p>${clean(slide.desc)}</p><div class="bird-v17-hero-actions"><a href="${clean(href)}">${slide.kind==='product'?'Explore approved products':'Explore collection'} &rarr;</a></div></div><div class="bird-v17-hero-image">${photo?`<img src="${clean(photo)}" alt="${clean(slide.image?'Product image: '+slide.label:'Illustrative appliance image')}" data-bird-remote="${clean(backup)}" loading="eager" decoding="async">`: '<span class="bird-v17-no-photo">Product photograph awaiting license verification</span>'}<span class="bird-v17-photo-label">${clean(headline)}</span></div><div class="bird-v17-hero-controls"><div class="bird-v17-hero-pills">${slides.map((s,i)=>`<button type="button" data-bird-slide="${i}" aria-current="${i===current?'true':'false'}" aria-label="View feature ${i+1}: ${clean(s.label)}">${String(i+1).padStart(2,'0')}</button>`).join('')}</div><button type="button" class="bird-v17-pause" aria-label="${pause?'Resume':'Pause'} rotation" aria-pressed="${pause?'true':'false'}">${pause?'Resume':'Pause'} rotation</button></div>`;
    const im=main.querySelector('.bird-v17-hero-image img');if(im){im.onerror=()=>{const remote=im.getAttribute('data-bird-remote');if(remote&&!im.dataset.birdBackup){im.dataset.birdBackup='1';im.src=remote;}else{im.onerror=null;im.src=localFallback;}};}
    for(const b of main.querySelectorAll('[data-bird-slide]'))b.onclick=()=>{current=Number(b.dataset.birdSlide);drawSlide();};
    const p=main.querySelector('.bird-v17-pause');p.onclick=()=>{pause=!pause;drawSlide();};
  }
  function setupHero(){
    if(hero){if(!document.contains(hero)){hero=null;}else return;}
    const target=findHero();if(!target)return;
    const r=target.getBoundingClientRect();if(r.height<220)return;
    // Overlay only the left feature card. Do not rewrite the React-owned original nodes.
    target.style.position='relative';target.style.isolation='isolate';
    target.style.overflow='hidden';
    const root=document.createElement('section');root.id='bird-v17-hero-root';root.setAttribute('aria-label','Automatically rotating featured Bird Electronics collection');root.setAttribute('aria-roledescription','carousel');
    const panel=document.createElement('div');panel.className='bird-v17-hero-card';root.appendChild(panel);target.appendChild(root);
    hero=root;drawSlide();
  }
  async function updateCatalog(){
    if(!isHome())return;
    try{const response=await fetch('/api/v15/products?page=1',{cache:'no-store'});if(response.ok){const json=await response.json();approved=Array.isArray(json.products)?json.products:[];}}
    catch{}drawSlide();
  }
  function showContactButtons(){
    if(document.getElementById('bird-v17-contact-dock'))return;
    const dock=document.createElement('aside');dock.id='bird-v17-contact-dock';dock.setAttribute('aria-label','Contact Bird Electronics');
    dock.innerHTML=`<div class="bird-v17-contact-panel" id="bird-v17-contact-panel" aria-hidden="true"><strong>Contact Bird Electronics</strong><p id="bird-v17-contact-desc">Choose a contact option</p><div id="bird-v17-contact-links"></div><p class="bird-v17-address-tag">${clean(address)}<br><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}" target="_blank" rel="noopener noreferrer">View shop on map</a></p></div><button type="button" class="bird-v17-floating-action" data-service="whatsapp" aria-controls="bird-v17-contact-panel" aria-expanded="false" aria-label="WhatsApp" title="WhatsApp"><span class="bird-v17-contact-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor" focusable="false"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></span></button><button type="button" class="bird-v17-floating-action bird-v17-imo-action" data-service="imo" aria-controls="bird-v17-contact-panel" aria-expanded="false" aria-label="imo" title="imo"><span class="bird-v17-contact-icon bird-v17-imo-monogram" aria-hidden="true">imo</span></button>`;
    (document.getElementById('bird-v17-2-runtime') || document.body).appendChild(dock);
    const panel=dock.querySelector('#bird-v17-contact-panel'),links=dock.querySelector('#bird-v17-contact-links');
    const setOpen=(type)=>{
      const opening=panel.getAttribute('aria-hidden')==='true'||dock.dataset.type!==type;
      panel.setAttribute('aria-hidden',opening?'false':'true');dock.dataset.type=type;
      for(const b of dock.querySelectorAll('[data-service]'))b.setAttribute('aria-expanded',String(opening&&b.dataset.service===type));
      if(!opening)return;
      links.textContent='';
      dock.querySelector('#bird-v17-contact-desc').textContent=type==='whatsapp'?'Start a WhatsApp chat with our team:':'Copy our number and find us in the imo app:';
      for(const number of ['01909-361422','01409-844306']){
        if(type==='whatsapp'){
          const a=document.createElement('a');a.textContent=`WhatsApp ${number} ↗`;
          a.href=`https://wa.me/880${number.replace(/[^\d]/g,'').replace(/^0/,'')}`;
          a.target='_blank';a.rel='noopener noreferrer';links.appendChild(a);
        }else{
          const b=document.createElement('button');b.type='button';b.textContent=`Copy imo number: ${number}`;
          b.onclick=async()=>{try{await navigator.clipboard.writeText(number);b.textContent=`Copied ${number}`;}catch{b.textContent=`Number: ${number} (select to copy)`;}};links.appendChild(b);
        }
      }
      if(type==='imo'){
        const existing=window.BIRD_IMO_PROFILE_URL;
        if(typeof existing==='string'&&/^https:\/\/imo\.im\//i.test(existing)){
          const a=document.createElement('a');a.textContent='Open verified imo profile ↗';a.href=existing;a.target='_blank';a.rel='noopener noreferrer';links.prepend(a);
        }
        const info=document.createElement('p');info.textContent='A direct imo chat link requires the actual profile link or QR shared by this account; a phone number alone cannot be converted reliably.';links.appendChild(info);
      }
    };
    for(const b of dock.querySelectorAll('[data-service]'))b.onclick=()=>setOpen(b.dataset.service);
    document.addEventListener('keydown',ev=>{if(ev.key==='Escape')panel.setAttribute('aria-hidden','true');});
  }
  // The address is now rendered by the server/client React layout itself.
  // Never append an <address> inside React-owned <footer> elements.
  let scanScheduled=false;
  function scan(){if(scanScheduled)return;scanScheduled=true;requestAnimationFrame(()=>{
    scanScheduled=false;
    showContactButtons();
  });}
  async function init(){
    if(window.__birdV41ChatInitStarted)return;
    window.__birdV41ChatInitStarted=true;
    showContactButtons();applyCategoryIcons();scan();
    // Every page keeps its contact configuration. Only the homepage downloads
    // the hero photos and rotation data used by its visual layer.
    try{
      const home=isHome();
      const [res,cfg,contact]=home
        ? await Promise.all([fetch(dir+'photo-sources.json'),fetch(dir+'featured.json'),fetch(dir+'contact.json')])
        : [null,null,await fetch(dir+'contact.json')];
      if(res?.ok)sources=await res.json();
      if(cfg?.ok)config={...config,...await cfg.json()};
      if(contact.ok){const c=await contact.json();if(c.imoOfficialProfileUrl&&/^https:\/\/imo\.im\//i.test(c.imoOfficialProfileUrl))window.BIRD_IMO_PROFILE_URL=c.imoOfficialProfileUrl;}
    }catch{}
    showContactButtons();scan();
    // React controls the page DOM. Scanning the entire document after every mutation
    // (and again after every click) can block interactions on large product lists.
    // Re-scan only when a new category grid is actually mounted after navigation.
    const main = document.querySelector('main');
    if(main && isHome()){
      const observer = new MutationObserver(records => {
        const mounted = records.some(record => Array.from(record.addedNodes).some(node =>
          node.nodeType===1 && (node.matches?.('.appliance-category-grid, .category-grid, .hero-grid') ||
          node.querySelector?.('.appliance-category-grid, .category-grid, .hero-grid'))));
        if(mounted) scan();
      });
      observer.observe(main,{childList:true,subtree:true});
    }
    window.addEventListener('popstate',scan);
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(!reduce && isHome())setInterval(()=>{if(hero&&!pause){current++;drawSlide();}},Math.max(4,Math.min(20,Number(config.rotationSeconds)||6))*1000);
    if(isHome()){

    }
  }
  const boot=()=>window.setTimeout(init,80);
  if(document.readyState==='complete')boot();else window.addEventListener('load',boot,{once:true});
  /* bird-v41.3: eager idempotent contact boot; no React hero overlay */
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();