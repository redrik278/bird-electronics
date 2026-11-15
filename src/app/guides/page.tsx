/* bird-v40 localized customer interface */
import Link from 'next/link';
import {Translate} from '@/components/presentation-preferences';
const guides=[
 {label:'TELEVISIONS',title:'Choose the right TV',copy:'Begin with screen size, viewing distance, display technology (LED, QLED, Mini-LED), resolution and smart platform. Compare local warranty terms.',href:'/category/televisions'},
 {label:'AIR CONDITIONERS',title:'Which AC capacity fits your room?',copy:'Cooling depends on room size, sun exposure, occupancy and insulation. An inverter can help regulate power consumption; installation quality matters.',href:'/category/air-conditioners'},
 {label:'WASHING MACHINES',title:'Top load or front load?',copy:'Compare drum capacity, water use, footprint, wash cycles, motor technology and service availability before choosing.',href:'/category/washing-machines'},
 {label:'KITCHEN ESSENTIALS',title:'Choose kitchen appliances thoughtfully',copy:'For cookers, kettles, ovens and blenders, check capacity, power rating, safety certifications and replaceable parts.',href:'/category/rice-cookers'},
 {label:'GEYSERS',title:'Water heater sizing & safety',copy:'Consider household size, heating time, installation orientation, earth leakage protection and installer qualifications.',href:'/category/water-heaters'},
 {label:'CHINESE TV BRANDS',title:'Explore Chinese TV brands in Bangladesh',copy:'Compare TCL, Hisense, Xiaomi, Konka, Haier and ROWA by panel, software support, warranty and official distribution channel.',href:'/category/televisions'},
];
export default function Guides(){return <div className="container inner-page content-page"><div className="page-eyebrow"><Translate k={"YOUR HOME APPLIANCE HANDBOOK"}/></div><h1><Translate k={"Buying guides for real homes."}/></h1><p className="page-intro"><Translate k={"Practical considerations to help compare locally listed appliances. Always confirm installation requirements and seller warranty."}/></p><div className="guide-grid">{guides.map(x=><article className="content-card" key={x.label}><div className="eyebrow"><Translate k={x.label}/></div><h2><Translate k={x.title}/></h2><p><Translate k={x.copy}/></p><Link href={x.href} className="text-link"><Translate k={"Browse models →"}/></Link></article>)}</div></div>}
