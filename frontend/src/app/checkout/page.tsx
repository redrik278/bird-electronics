import {CheckoutForm} from '@/components/checkout-form';
import {backendApiUrl} from '@/lib/api-base';
import {listProducts} from '@/lib/catalog';

export const dynamic='force-dynamic';
export default async function Checkout(){
 if(!backendApiUrl()) return <div className="container inner-page"><h1>Checkout</h1><p>Set NEXT_PUBLIC_API_URL to the FastAPI origin before placing an order.</p></div>;
 const products=await listProducts({limit:60});
 return <div className="container inner-page"><div className="page-eyebrow">Checkout</div><h1>Delivery and payment</h1><CheckoutForm products={products} demo={false}/></div>;
}
