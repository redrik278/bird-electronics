/** Browser-safe catalog definitions. Research listings are not Bird Electronics inventory. */
import researchProducts from '../data/researched-products.json';
export const blockedBrands = ['singer','rangs'] as const;
export function brandAllowed(name:string){return !/^(singer|rangs)(?:\s|$)/i.test(name.trim());}
export type CategorySlug = 'televisions' | 'air-conditioners' | 'washing-machines' | 'refrigerators' | 'water-heaters' | 'rice-cookers' | 'blenders' | 'microwave-ovens' | 'air-fryers' | 'induction-cookers' | 'electric-kettles' | 'dishwashers' | 'water-purifiers' | 'freezers' | 'fans' | 'vacuum-cleaners' | 'air-purifiers' | 'dehumidifiers' | 'electric-irons' | 'food-processors' | 'juicers' | 'sandwich-makers' | 'toasters' | 'coffee-makers' | 'gas-stoves' | 'kitchen-hoods' | 'pressure-cookers' | 'electric-ovens' | 'infrared-cookers' | 'water-dispensers' | 'air-coolers' | 'room-heaters' | 'hair-dryers' | 'garment-steamers' | 'other-home-electronics';
export type Product = {
 id:string;slug:string;title:string;brand:string;category:CategorySlug;
 price:number;oldPrice?:number;referencePrice?:number;referenceCheckedAt?:string;referencePriceSource?:string;model?:string;
 stock:number;featured:boolean;badge?:string;short:string;emoji:string;accent:string;
 specs:Record<string,string>;image?:string;sourceUrl?:string;imageRights?:string;
 gallery?:string[];fullDescription?:string;warrantyDetails?:string;deliveryNotes?:string;seoTitle?:string;seoDescription?:string;
 catalogStatus?:'research'|'store';
};
export const categories:{slug:CategorySlug;title:string;emoji:string;caption:string}[] = [
 {slug:'televisions',title:"Televisions",emoji:"📺",caption:"4K, QLED & Google TV"},
 {slug:'air-conditioners',title:"Air Conditioners",emoji:"❄️",caption:"Inverter & split AC"},
 {slug:'washing-machines',title:"Washing Machines",emoji:"🧺",caption:"Front & top load"},
 {slug:'refrigerators',title:"Refrigerators & Freezers",emoji:"🧊",caption:"Cooling for every home"},
 {slug:'water-heaters',title:"Geysers & Water Heaters",emoji:"🚿",caption:"Reliable hot water"},
 {slug:'rice-cookers',title:"Rice & Electric Cookers",emoji:"🍚",caption:"Simple everyday cooking"},
 {slug:'blenders',title:"Blenders & Mixers",emoji:"🥤",caption:"Smoothies, grinding & prep"},
 {slug:'microwave-ovens',title:"Microwave Ovens",emoji:"🍲",caption:"Warm, grill & bake"},
 {slug:'air-fryers',title:"Air Fryers",emoji:"🍟",caption:"Crisp cooking"},
 {slug:'induction-cookers',title:"Induction Cookers",emoji:"🍳",caption:"Efficient electric cooking"},
 {slug:'electric-kettles',title:"Electric Kettles",emoji:"🫖",caption:"Boil in minutes"},
 {slug:'dishwashers',title:"Dishwashers",emoji:"🍽️",caption:"Effortless cleanup"},
 {slug:'water-purifiers',title:"Water Purifiers",emoji:"💧",caption:"Cleaner drinking water"},
 {slug:'freezers',title:'Deep Freezers',emoji:'🧊',caption:'Chest and upright freezers'},
 {slug:'fans',title:'Fans',emoji:'🌀',caption:'Ceiling, standing and rechargeable'},
 {slug:'vacuum-cleaners',title:'Vacuum Cleaners',emoji:'🧹',caption:'Robot and handheld cleaning'},
 {slug:'air-purifiers',title:'Air Purifiers',emoji:'🌬️',caption:'Indoor air comfort'},
 {slug:'dehumidifiers',title:'Dehumidifiers',emoji:'💨',caption:'Humidity control'},
 {slug:'electric-irons',title:'Electric Irons',emoji:'♨️',caption:'Steam and dry irons'},
 {slug:'food-processors',title:'Food Processors',emoji:'🥗',caption:'Chopping and food prep'},
 {slug:'juicers',title:'Juicers',emoji:'🍊',caption:'Fruit and juice extractors'},
 {slug:'sandwich-makers',title:'Sandwich Makers',emoji:'🥪',caption:'Sandwich and waffle makers'},
 {slug:'toasters',title:'Toasters',emoji:'🍞',caption:'Bread and breakfast'},
 {slug:'coffee-makers',title:'Coffee Makers',emoji:'☕',caption:'Espresso and brewing'},
 {slug:'gas-stoves',title:'Gas Stoves',emoji:'🔥',caption:'Cooktops and burners'},
 {slug:'kitchen-hoods',title:'Kitchen Hoods',emoji:'🍳',caption:'Ventilation and extraction'},
 {slug:'pressure-cookers',title:'Pressure Cookers',emoji:'🍲',caption:'Electric pressure cooking'},
 {slug:'electric-ovens',title:'Electric Ovens',emoji:'🥘',caption:'Baking and countertop ovens'},
 {slug:'infrared-cookers',title:'Infrared Cookers',emoji:'🔴',caption:'Ceramic cooking'},
 {slug:'water-dispensers',title:'Water Dispensers',emoji:'💧',caption:'Hot and cold water'},
 {slug:'air-coolers',title:'Air Coolers',emoji:'❄️',caption:'Evaporative cooling'},
 {slug:'room-heaters',title:'Room Heaters',emoji:'🌡️',caption:'Indoor winter comfort'},
 {slug:'hair-dryers',title:'Hair Dryers',emoji:'💇',caption:'Personal care styling'},
 {slug:'garment-steamers',title:'Garment Steamers',emoji:'👔',caption:'Care for clothing'},
 {slug:'other-home-electronics',title:'Other Home Electronics',emoji:'🔌',caption:'Additional household and lifestyle products'},
];
export const demoProducts:Product[] = researchProducts.filter(r=>brandAllowed(r.brand)).map(r=>({
 ...r,category:r.category as CategorySlug,
 specs:Object.fromEntries(Object.entries(r.specs ?? {}).filter((entry): entry is [string,string] => typeof entry[1] === 'string')),
 image:r.image||undefined, sourceUrl:r.sourceUrl||undefined,
 catalogStatus:'research' as const,
}));
export const taka=(value:number)=>'৳'+new Intl.NumberFormat('en-BD',{maximumFractionDigits:0}).format(value);
