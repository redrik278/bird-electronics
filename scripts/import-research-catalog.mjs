/** Optional one-time import into an existing Bird Electronics PostgreSQL database.
 * Items remain inactive, out of stock, zero store price; no real sales or ownership claimed.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import postgres from 'postgres';
const url=process.env.DATABASE_URL;
if(!url){console.error('DATABASE_URL missing. Configure your own database first.');process.exit(1)}
const filename=path.resolve('src/data/researched-products.json');
const catalog=JSON.parse(await fs.readFile(filename,'utf8'));
const sql=postgres(url,{max:2,connect_timeout:10});
try{
 let inserted=0;
 await sql.begin(async tx=>{
   for(const p of catalog){
     if(/^(singer|rangs)(?:\s|$)/i.test(p.brand))continue;
     const titleMap={'televisions':'Televisions','air-conditioners':'Air Conditioners','washing-machines':'Washing Machines','refrigerators':'Refrigerators & Freezers','water-heaters':'Geysers & Water Heaters','rice-cookers':'Rice & Electric Cookers','blenders':'Blenders & Mixers','microwave-ovens':'Microwave Ovens','air-fryers':'Air Fryers','induction-cookers':'Induction Cookers','electric-kettles':'Electric Kettles','dishwashers':'Dishwashers','water-purifiers':'Water Purifiers','other-home-electronics':'Other Home Electronics'};
     await tx`INSERT INTO categories(slug,title,active) VALUES(${p.category},${titleMap[p.category]},true) ON CONFLICT(slug) DO NOTHING`;
     const spec={...p.specs,'Research source':p.sourceUrl,'Observed market price (not Bird)':String(p.referencePrice||''),'Photo rights':'Third-party reference; replace with licensed photo before publishing'};
     const rows=await tx`INSERT INTO products(slug,title,brand,category_slug,price_bdt,stock,featured,badge,short_description,emoji,accent,specifications,image_url,active)
       VALUES(${p.slug},${p.title},${p.brand},${p.category},0,0,false,'Research',${p.short},${p.emoji},${p.accent},${JSON.stringify(spec)}::jsonb,${p.image||null},false)
       ON CONFLICT(slug) DO NOTHING RETURNING id`;
     inserted+=rows.length;
   }
 });
 console.log(`Research product import completed: ${inserted} new unpublished products from ${catalog.length} researched listings.`);
 console.log('All new entries are INACTIVE, stock 0, selling price 0; review, price, license images, and activate individually in admin.');
}catch(error){console.error('Import failed:',error?.message||String(error));process.exitCode=1;}finally{await sql.end()}
