/* bird-v40 localized customer interface */
import { listProducts } from '@/lib/catalog';import { CartView } from '@/components/cart-view';
import {Translate} from '@/components/presentation-preferences';
export const dynamic='force-dynamic';
export default async function Cart(){return <div className="container inner-page"><div className="page-eyebrow"><Translate k={"YOUR SHOPPING BAG"}/></div><h1><Translate k={"Shopping cart"}/></h1><p className="page-intro"><Translate k={"Review your products before checkout."}/></p><CartView products={await listProducts({limit:500})}/></div>}
