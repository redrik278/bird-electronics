/* Bird Electronics v17: reversible, runtime-only visual layer.
   No pricing, inventory, checkout, auth or payment logic is modified. */
(() => {
  'use strict';
  if (typeof window === 'undefined' || window.__birdV17Loaded) return;
  window.__birdV17Loaded = true;
  const dir = '/bird-v17/';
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
  function replaceEmojiIcons(){
    const main=document.querySelector('main'); if(!main||!sources)return;
    let modified=0;
    for(const node of main.querySelectorAll('span,div,i,b,em')){
      if(node.dataset.birdV17Icon||node.children.length||node.closest('#bird-v17-hero-root,#bird-v17-contact-dock'))continue;
      const text=(node.textContent||'').trim();
      if(!text||text.length>8||!isCartoon(text))continue;
      const key=closestCategory(node);
      // Only replace category/hero icons, never rewrite unrelated customer-provided content.
      if(!key)continue;
      const shell=node.parentElement;
      if(!shell||shell.dataset.birdV17Photo||shell.children.length>4)continue;
      const dims=shell.getBoundingClientRect();
      if(dims.width<24||dims.width>230||dims.height<20||dims.height>230)continue;
      shell.dataset.birdV17Photo='true'; shell.classList.add('bird-v17-photo-container');
      node.style.cssText+=';opacity:0!important;font-size:0!important;line-height:0!important;';
      shell.appendChild(createPhoto(key,560,slugLabel.get(key)));
      modified++;
    }
    return modified;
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
      return ordered.slice(0,5).map(p=>({label:p.title,eyebrow:'Approved store inventory',desc:`${p.brand||'Bird Electronics'}${p.model?' · '+p.model:''}`,href:'/v15-checkout',image:typeof p.image_url==='string'&&/^https:\/\//i.test(p.image_url)?p.image_url:null,key:null,kind:'product'}));
    }
    return (config.categoryOrder||[]).slice(0,5).map(key=>({key,label:slugLabel.get(key)||key,eyebrow:'Explore our collections',desc:'Browse the category. Product prices and availability are confirmed by our team.',href:'/category/'+key,image:null,kind:'category'}));
  }
  function drawSlide(){
    if(!hero)return;
    const slides=getSlides();if(!slides.length)return;
    current=((current%slides.length)+slides.length)%slides.length;
    const slide=slides[current];
    const photo=slide.image||imageForKey(slide.key,1600)?.local||'';
    const backup=imageForKey(slide.key,1600)?.remote||'';
    const main=hero.querySelector('.bird-v17-hero-card');if(!main)return;
    const href=safeLink(slide.href);
    const headline=slide.kind==='product'?'Featured product':'Featured appliance collection';
    main.innerHTML=`<div class="bird-v17-hero-copy"><span class="bird-v17-eyebrow">${clean(slide.eyebrow)}</span><h2>${clean(slide.label)}</h2><p>${clean(slide.desc)}</p><div class="bird-v17-hero-actions"><a href="${clean(href)}">${slide.kind==='product'?'Explore approved products':'Explore collection'} &rarr;</a></div></div><div class="bird-v17-hero-image">${photo?`<img src="${clean(photo)}" alt="${clean('Illustrative photograph: '+slide.label)}" data-bird-remote="${clean(backup)}" loading="eager" decoding="async">`: '<span class="bird-v17-no-photo">Product photograph awaiting license verification</span>'}<span class="bird-v17-photo-label">${clean(headline)}</span></div><div class="bird-v17-hero-controls"><div class="bird-v17-hero-pills">${slides.map((s,i)=>`<button type="button" data-bird-slide="${i}" aria-current="${i===current?'true':'false'}" aria-label="View feature ${i+1}: ${clean(s.label)}">${String(i+1).padStart(2,'0')}</button>`).join('')}</div><button type="button" class="bird-v17-pause" aria-label="${pause?'Resume':'Pause'} rotation" aria-pressed="${pause?'true':'false'}">${pause?'Resume':'Pause'} rotation</button></div>`;
    const im=main.querySelector('.bird-v17-hero-image img');if(im){im.onerror=()=>{const remote=im.getAttribute('data-bird-remote');if(remote&&!im.dataset.birdBackup){im.dataset.birdBackup='1';im.src=remote;}else{im.replaceWith(createPending(slide.label));}};}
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
    dock.innerHTML=`<div class="bird-v17-contact-panel" id="bird-v17-contact-panel" aria-hidden="true"><strong>Contact Bird Electronics</strong><p id="bird-v17-contact-desc">Choose a contact option</p><div id="bird-v17-contact-links"></div><p class="bird-v17-address-tag">${clean(address)}<br><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}" target="_blank" rel="noopener noreferrer">View shop on map</a></p></div><button type="button" class="bird-v17-floating-action" data-service="whatsapp" aria-controls="bird-v17-contact-panel" aria-expanded="false"><span class="bird-v17-contact-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor" focusable="false"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></span> WhatsApp</button><button type="button" class="bird-v17-floating-action bird-v17-imo-action" data-service="imo" aria-controls="bird-v17-contact-panel" aria-expanded="false"><span class="bird-v17-contact-icon bird-v17-imo-monogram" aria-hidden="true">imo</span> imo</button>`;
    document.body.appendChild(dock);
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
  function updateAddress(){
    const footer=document.querySelector('footer');
    if(footer&&!document.getElementById('bird-v17-footer-address')){
      const p=document.createElement('address');p.id='bird-v17-footer-address';p.style.cssText='font:normal 13px/1.7 Arial,sans-serif;color:inherit;max-width:100%;margin:14px auto;';p.textContent='Bird Electronics — '+address;footer.appendChild(p);
    }
    if(location.pathname==='/stores'&&!document.getElementById('bird-v17-store-address')){
      const main=document.querySelector('main');if(!main)return;
      const p=document.createElement('section');p.id='bird-v17-store-address';p.className='bird-v17-location-section';
      p.innerHTML=`<strong>Bird Electronics — Dhaka Store</strong><p>${clean(address)}</p><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}" target="_blank" rel="noopener noreferrer">Find us on Google Maps</a>`;
      const first=main.querySelector('h1,h2');if(first)first.insertAdjacentElement('afterend',p);else main.prepend(p);
    }
  }
  let scanScheduled=false;
  function scan(){if(scanScheduled)return;scanScheduled=true;requestAnimationFrame(()=>{
    scanScheduled=false;
    if(isHome())setupHero();replaceEmojiIcons();updateAddress();showContactButtons();
  });}
  async function init(){
    try{const [res, cfg,contact]=await Promise.all([fetch(dir+'photo-sources.json'),fetch(dir+'featured.json'),fetch(dir+'contact.json')]);
      if(res.ok)sources=await res.json();if(cfg.ok)config={...config,...await cfg.json()};
      if(contact.ok){const c=await contact.json();if(c.imoOfficialProfileUrl&&/^https:\/\/imo\.im\//i.test(c.imoOfficialProfileUrl))window.BIRD_IMO_PROFILE_URL=c.imoOfficialProfileUrl;}
    }catch{}
    showContactButtons();scan();
    new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});
    window.addEventListener('popstate',scan);document.addEventListener('click',()=>setTimeout(scan,130));
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(!reduce)setInterval(()=>{if(hero&&!pause){current++;drawSlide();}},Math.max(4,Math.min(20,Number(config.rotationSeconds)||6))*1000);
    setInterval(async()=>{try{const cfg=await fetch(dir+'featured.json',{cache:'no-store'});if(cfg.ok)config={...config,...await cfg.json()};}catch{}await updateCatalog();},Math.max(1,Number(config.refreshMinutes)||5)*60*1000);
    updateCatalog();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
