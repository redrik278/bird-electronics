/** Bird v36: validation for COMPLETE verified-catalog edits.
 * Pure, deterministic, never writes a DB. Research identity remains immutable. */
const ID = /^[a-f0-9]{32}$/i;
const LOCAL_IMAGE = /^\/uploads\/bird-products\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(?:jpe?g|png|webp)$/i;
const CATEGORY = new Set(['televisions','air-conditioners','washing-machines','refrigerators','water-heaters','rice-cookers','blenders','microwave-ovens','air-fryers','induction-cookers','electric-kettles','dishwashers','water-purifiers','freezers','fans','vacuum-cleaners','air-purifiers','dehumidifiers','electric-irons','food-processors','juicers','sandwich-makers','toasters','coffee-makers','gas-stoves','kitchen-hoods','pressure-cookers','electric-ovens','infrared-cookers','water-dispensers','air-coolers','room-heaters','hair-dryers','garment-steamers','other-home-electronics']);
const FIELDS = ['expectedVersion','title','brand','model','category','priceBdt','compareAtBdt','availableStock','shortDescription','fullDescription','specifications','imageUrl','galleryImages','badge','featured','seoTitle','seoDescription','warrantyDetails','deliveryNotes','supplierVerified','warrantyVerified','imageRightsVerified','active','acknowledged','rightsConfirmed'];
export const V36_FIELD_KEYS = Object.freeze(FIELDS);
export function validProductId(id){return ID.test(String(id||''));}
function txt(x,field,max,{min=0,multiline=false}={}){
 if(typeof x!=='string')throw Error(`${field} must be text.`);
 const v=x.trim();
 if(v.length<min||v.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(v)||(!multiline&&/[\r\n]/.test(v)))throw Error(`${field} must be ${min}–${max} characters of safe text.`);
 return v;
}
function amount(n,name,max){if(!Number.isSafeInteger(n)||n<0||n>max)throw Error(`${name} must be a nonnegative whole number up to ${max}.`);return n;}
export function validImageUrl(value,allowEmpty=true){
 const v=txt(value,'Image URL',1200);
 if(v===''&&allowEmpty)return true;
 if(LOCAL_IMAGE.test(v))return true;
 try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname.includes('.')&&!u.hostname.endsWith('.local')&&!/^(?:localhost|127\.|0\.|10\.|192\.168\.|169\.254\.)/.test(u.hostname);}catch{return false;}
}
function optionalImage(value,label){if(typeof value!=='string'||!validImageUrl(value))throw Error(`${label} must be a public HTTPS URL or uploaded product photo.`);return value.trim();}
export function validateV36Product(input,current){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid product edit.');
 if(Object.keys(input).some(k=>!FIELDS.includes(k)))throw Error('Unknown product field.');
 const expectedVersion=txt(input.expectedVersion,'Product version',80,{min:10});
 const title=txt(input.title,'Title',350,{min:3});
 const brand=txt(input.brand,'Brand',100,{min:2});
 const model=txt(input.model,'Model',150,{min:1});
 const category=txt(input.category,'Category',80,{min:3});
 if(!CATEGORY.has(category)&&category!==current.category)throw Error('Choose an existing Bird category.');
 const priceBdt=amount(input.priceBdt,'Selling price',10_000_000);
 const compareAtBdt=input.compareAtBdt==null||input.compareAtBdt===''?null:amount(input.compareAtBdt,'Original price',10_000_000);
 const availableStock=amount(input.availableStock,'Stock',100_000);
 const shortDescription=txt(input.shortDescription,'Short description',1000,{multiline:true});
 const fullDescription=txt(input.fullDescription,'Full description',10000,{multiline:true});
 const badge=txt(input.badge,'Badge',80);
 const seoTitle=txt(input.seoTitle,'SEO title',140);
 const seoDescription=txt(input.seoDescription,'SEO description',350,{multiline:true});
 const warrantyDetails=txt(input.warrantyDetails,'Warranty details',1500,{multiline:true});
 const deliveryNotes=txt(input.deliveryNotes,'Delivery notes',1500,{multiline:true});
 if(!input.specifications||typeof input.specifications!=='object'||Array.isArray(input.specifications))throw Error('Specifications must be a JSON object.');
 const specs=Object.entries(input.specifications);
 if(specs.length>50)throw Error('Maximum 50 specifications.');
 const specifications={};
 for(const [name,value] of specs){const key=txt(name,'Specification name',90,{min:1});if(typeof value!=='string')throw Error('Specification values must be text.');specifications[key]=txt(value,'Specification value',300);}
 const imageUrl=optionalImage(input.imageUrl,'Main image');
 if(!Array.isArray(input.galleryImages)||input.galleryImages.length>8)throw Error('Use at most 8 gallery images.');
 const galleryImages=input.galleryImages.map((x,i)=>{if(typeof x!=='string')throw Error('Invalid gallery image.');const url=optionalImage(x,`Gallery image ${i+1}`);if(!url)throw Error('Gallery images must not be blank.');return url;});
 if(new Set(galleryImages).size!==galleryImages.length)throw Error('Duplicate gallery photos are not allowed.');
 for(const key of ['featured','supplierVerified','warrantyVerified','imageRightsVerified','active','acknowledged','rightsConfirmed'])if(typeof input[key]!=='boolean')throw Error(`${key} must be checked or unchecked.`);
 const imageChanged=imageUrl!==String(current.image_url||'')||JSON.stringify(galleryImages)!==JSON.stringify(current.gallery_images||[]);
 if(imageChanged&&(imageUrl||galleryImages.length)&&input.rightsConfirmed!==true)throw Error('Confirm you have rights to every newly selected image.');
 if(imageChanged&&!imageUrl&&!galleryImages.length&&input.imageRightsVerified)throw Error('An empty image gallery cannot be marked image-rights verified.');
 if(input.active){
  if(!priceBdt||!availableStock||!input.supplierVerified||!input.warrantyVerified||!input.imageRightsVerified)throw Error('Publishing requires a real selling price, stock, and verified supplier, warranty and image rights.');
  if(!model||model.toLowerCase()==='not stated')throw Error('Provide an identifiable model before publishing.');
  if(/^(singer|rangs)(?:\s|$)/i.test(brand))throw Error('This brand is excluded from the published catalog.');
  if(input.acknowledged!==true)throw Error('Confirm that the publishing evidence is genuine and current.');
 }
 return {expectedVersion,title,brand,model,category,priceBdt,compareAtBdt,availableStock,shortDescription,fullDescription,specifications,galleryImages,imageUrl,badge,featured:input.featured,seoTitle,seoDescription,warrantyDetails,deliveryNotes,supplierVerified:input.supplierVerified,warrantyVerified:input.warrantyVerified,imageRightsVerified:input.imageRightsVerified,active:input.active,imageChanged};
}
