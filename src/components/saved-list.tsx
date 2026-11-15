/* bird-v40 localized customer interface */
'use client';
import {useStore} from './store-provider';
import {Translate} from './presentation-preferences';
import type {Product} from '@/lib/catalog-shared';
import {ProductCard} from './product-card';
import Link from 'next/link';
import {taka} from '@/lib/catalog-shared';
export function SavedList({products,kind}:{products:Product[];kind:'wishlist'|'compare'}){const {wishlist,compare}=useStore();const ids=kind==='wishlist'?wishlist:compare;const saved=products.filter(p=>ids.includes(p.id));if(!saved.length)return <div className="empty-state"><h2><Translate k={"Nothing here yet"}/></h2><p><Translate k={"Save interesting products as you browse."}/></p><Link href="/shop" className="btn btn-dark"><Translate k={"Browse products"}/></Link></div>;
 if(kind==='wishlist')return <div className="product-grid">{saved.map(p=><ProductCard product={p} key={p.id}/>)}</div>;
 const fields=Array.from(new Set(saved.flatMap(p=>Object.keys(p.specs))));return <div className="comparison-scroll"><table className="comparison-table"><thead><tr><th><Translate k={"Feature"}/></th>{saved.map(p=><th key={p.id}><Link href={'/product/'+p.slug}>{p.title}</Link></th>)}</tr></thead><tbody><tr><th><Translate k={"Price"}/></th>{saved.map(p=><td key={p.id}>{(p.catalogStatus==='research'?(p.referencePrice?taka(p.referencePrice)+' (market ref)':'Price on request'):(p.price?taka(p.price):'Price on request'))}</td>)}</tr>{fields.map(f=><tr key={f}><th><Translate k={f}/></th>{saved.map(p=><td key={p.id}>{p.specs[f]||'—'}</td>)}</tr>)}</tbody></table></div>}
