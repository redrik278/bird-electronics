/* bird-v40 localized customer interface */
import { listProducts } from '@/lib/catalog';import {SavedList} from '@/components/saved-list';
import {Translate} from '@/components/presentation-preferences';
export const dynamic='force-dynamic';
export default async function Compare(){return <div className="container inner-page"><div className="page-eyebrow"><Translate k={"MAKE A SMART CHOICE"}/></div><h1><Translate k={"Compare products"}/></h1><p className="page-intro"><Translate k={"Compare up to four products side by side."}/></p><SavedList kind="compare" products={await listProducts({limit:500})}/></div>}
