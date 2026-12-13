/* bird-v40 localized customer interface */
import { listProducts } from '@/lib/catalog';import {SavedList} from '@/components/saved-list';
import {Translate} from '@/components/presentation-preferences';
export const dynamic='force-dynamic';
export default async function Wishlist(){return <div className="container inner-page"><div className="page-eyebrow"><Translate k={"MY FAVORITES"}/></div><h1><Translate k={"Your wishlist"}/></h1><p className="page-intro"><Translate k={"All the tech you're considering, together."}/></p><SavedList kind="wishlist" products={await listProducts({limit:500})}/></div>}
