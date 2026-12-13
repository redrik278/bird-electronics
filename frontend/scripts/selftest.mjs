// Pure, offline unit smoke tests. Requires project's installed TypeScript package.
import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);const ts=require('typescript');
const root=process.cwd();let parsed=0;
function walk(dir){for(const d of fs.readdirSync(dir,{withFileTypes:true})){const fp=path.join(dir,d.name);if(d.isDirectory())walk(fp);else if(/\.tsx?$/.test(fp)){parsed++;const file=ts.createSourceFile(fp,fs.readFileSync(fp,'utf8'),ts.ScriptTarget.Latest,true,fp.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);assert.equal(file.parseDiagnostics.length,0,`Invalid TypeScript syntax: ${fp}`);}}}
walk(path.join(root,'src'));
function load(name,requireFn){const fp=path.join(root,'src','lib',name+'.ts');const js=ts.transpileModule(fs.readFileSync(fp,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,resolveJsonModule:true}}).outputText;const exports={};vm.runInNewContext(js,{exports,require:requireFn||createRequire(fp),console,process:{env:{},cwd:()=>root},Intl,Date,Set,Buffer},{filename:fp});return exports;}
const shared=load('catalog-shared');
const catalog=load('catalog',name=>name==='./db'
 ? {databaseEnabled:()=>false,db:()=>{throw Error('Database should not be used for demo tests')}}
 : name==='./catalog-shared' ? shared : require(name));
const store=load('store');
const admin=load('admin',name=>name==='./auth'?{sessionFor:async()=>null}:name==='./catalog-shared'?shared:require(name));
assert.ok(shared.demoProducts.length>=100,'Expected 100+ researched appliance SKUs');
assert.ok(shared.categories.length>=30);
assert.ok(shared.demoProducts.every(p=>p.catalogStatus==='research'&&p.stock===0&&p.price===0&&p.sourceUrl),'Research products must be inactive for sales and sourced');
assert.ok(shared.demoProducts.filter(p=>p.image).length>=100,'Expected product photography for 100+ entries');
assert.equal(shared.taka(25000),'৳25,000');
// Ensure the database implementation is not reachable from Client Components.
for(const filename of fs.readdirSync(path.join(root,'src','components'))){
 if(!filename.endsWith('.tsx')) continue;
 const source=fs.readFileSync(path.join(root,'src','components',filename),'utf8');
 assert.ok(!/from ['"]@\/lib\/(?:catalog|db)['"]/.test(source),`Server-only module imported by Client Component: ${filename}`);
}

const products=await catalog.listProducts({limit:500});assert.equal(products.length,shared.demoProducts.length);
// Independently test a 3,000-item harvested index; do NOT write synthetic SKUs to production data.
const synthetic=Array.from({length:3000},(_,i)=>({id:'market-test-'+i,slug:'synthetic-ac-model-'+i,title:'Haier AC TEST'+i,
 brand:'Haier',model:'TEST'+i,modelKey:'haier:test'+i,category:'air-conditioners',price:0,
 stock:0,referencePrice:30000+i,catalogStatus:'research',specs:{Model:'TEST'+i},short:'Test fixture',emoji:'🏠',accent:'#e8f0f3',featured:false,sourceUrl:'https://example.com/product/'+i}));
const fakeFs={statSync:()=>({mtimeMs:123}),readFileSync:()=>JSON.stringify(synthetic)};
const bulk=load('catalog',name=>name==='./db'?{databaseEnabled:()=>false,db:()=>{throw Error('DB not expected')}}:
 name==='./catalog-shared'?shared:name==='node:fs'?fakeFs:require(name));
const page=await bulk.listProducts({category:'air-conditioners',brand:'Haier',limit:24,offset:48});
assert.equal(page.length,24,'Bulk research index must paginate 24 models');
assert.ok(page.every(p=>p.price===0&&p.stock===0&&p.catalogStatus==='research'),'Bulk candidates must not be sellable');
assert.ok(bulk.getResearchBrands('air-conditioners').includes('Haier'),'Dynamic brand list missing');
const cheap=await catalog.listProducts({category:'blenders',maxPrice:7000});assert.ok(cheap.length>0&&cheap.every(x=>x.category==='blenders'&&x.referencePrice<=7000));
const sorted=await catalog.listProducts({sort:'price-asc'});const known=sorted.filter(x=>x.price||x.referencePrice);assert.ok(known.every((x,i)=>i===0||(x.price||x.referencePrice||0)>=(known[i-1].price||known[i-1].referencePrice||0)));
assert.throws(()=>admin.validateProduct({title:'Test TV',slug:'test-tv',brand:'Test',category:'televisions',price:0,stock:0,active:true}),/greater than zero/);
assert.equal(store.validCart([{id:'sample',quantity:2}]),true);assert.equal(store.validCart([{id:'same',quantity:1},{id:'same',quantity:1}]),false);
assert.equal(store.validDelivery({name:'Test Customer',email:'test@example.com',phone:'01712345678',address:'Dhaka example street address',area:'dhaka'}),true);
const applianceCss=fs.readFileSync(path.join(root,'src','app','appliances.css'),'utf8');
assert.ok(applianceCss.includes('.appliance-hero'),'Appliance styling missing');
const typography=fs.readFileSync(path.join(root,'src','app','typography.css'),'utf8');
const layout=fs.readFileSync(path.join(root,'src','app','layout.tsx'),'utf8');
assert.ok(layout.includes("import './typography.css'"),'Missing typography stylesheet import');
assert.ok(layout.includes("import './appliances.css'"),'Missing appliance stylesheet import');
for(const required of ['Cambria','font-size: 1rem','max-width: 400px','prefers-reduced-motion'])
  assert.ok(typography.includes(required),`Missing typography rule: ${required}`);
// Guard against the two integration regressions that blocked v7 installation.
const categoryPage=fs.readFileSync(path.join(root,'src','app','category','[slug]','page.tsx'),'utf8');
assert.match(categoryPage,/CategoryPage\(\{\s*params\s*,\s*searchParams\s*\}/,'Category page must destructure searchParams');
assert.ok(!/specs:\s*r\.specs\s+as Record<string,string>/.test(fs.readFileSync(path.join(root,'src','lib','catalog-shared.ts'),'utf8')),'Specs must be normalized to defined string values');
assert.ok(shared.demoProducts.every(p=>Object.values(p.specs).every(v=>typeof v==='string')),'Every specification must be a string');

// Official brand v9 safety and bilingual accessibility assertions.
const seed=JSON.parse(fs.readFileSync(path.join(root,'src','data','researched-products.json'),'utf8'));
const mandatory=['ES30H-CK3(BD)','ES30V-C2UG(BD)','ES30V-ZenGlow','ES30V-Tigris','ES35H-Tigris','ES40H-CK3(BD)','ES45H-Tigris','ES50H-CK3(BD)','ES15V-SPA(U)','H32S80GFX','H75P7UX','75P7 PRO','H75M80FUX','H75M80GUX','H85M80GUX','H100S90FUX','H43S80GFX','H43S80GUX','H43S80EUX','H43S85GUX','H43P7UX','43P7 PRO','H50P7UX','50P7 PRO','H55S85GUX','H55P7UX','55P7 PRO','H55M80FUX','H55M80GUX'];
for(const model of mandatory)assert.ok(seed.some(p=>p.brand==='Haier'&&p.model===model),`Missing mandatory model ${model}`);
assert.ok(seed.every(p=>!/^\s*(singer|rangs)(?:\s|$)/i.test(p.brand)), 'Forbidden brand in seed');
assert.ok(shared.demoProducts.every(p=>shared.brandAllowed(p.brand)),'Forbidden brand leaked into storefront');
const i18n=fs.readFileSync(path.join(root,'src','lib','i18n.ts'),'utf8');
assert.match(i18n,/export function formatBDT/);assert.match(i18n,/Bangla|বাংলা/);
assert.ok(layout.includes('PreferenceProvider')&&layout.includes('appearance-v9.css'),'Theme/language provider not configured');
const appcss=fs.readFileSync(path.join(root,'src','app','appearance-v9.css'),'utf8');
assert.match(appcss,/data-theme=\"dark\"/);assert.match(appcss,/preference-switches/);

console.log(`PASS: ${parsed} TypeScript files parsed; ${shared.demoProducts.length} starting research models + 3,000 simulated candidates; pagination, client/server separation, validation and typography checks passed.`);
