'use client';
import Link from 'next/link';
import {useEffect} from 'react';
export default function ProductError({error,reset}:{error:Error & {digest?:string};reset:()=>void}){
 useEffect(()=>{console.error('Product page rendering failed',error.name,error.digest||'');},[error]);
 return <div className="container inner-page" role="alert">
  <h1>Product details temporarily unavailable</h1>
  <p>We could not load this product right now. Your cart has not been changed.</p>
  <button type="button" className="btn btn-dark" onClick={()=>reset()}>Try again</button>{' '}
  <Link href="/shop">Browse appliances</Link>
 </div>;
}
