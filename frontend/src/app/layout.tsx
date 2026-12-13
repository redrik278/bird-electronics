import './bird-v19.css';
import BirdProductActions from '../components/bird-v19-product-actions';
import BirdFooterEnhancements from '../components/bird-v18-2-footer';
import './bird-v18-2.css';
import Script from 'next/script';
import type {Metadata,Viewport} from 'next';
import './globals.css';
import './typography.css';
import './appliances.css';
import './appearance-v9.css';
import './experience-v12.css';
import './brand-atelier-v13.css';
import './brand-atelier-v13-6.css';
import './brand-atelier-v14.css';
import './brand-atelier-v14_2.css';
import './bird-v17.css';
import './bird-v17-2.css';
import './bird-v41-instant.css';
import {StoreProvider} from '@/components/store-provider';
import {PreferenceProvider} from '@/components/presentation-preferences';
import {SiteHeader,SiteFooter} from '@/components/site-header';
export const metadata:Metadata={title:{default:'Bird Electronics — Appliances for Better Living',template:'%s | Bird Electronics'},description:'Explore televisions, air conditioners, washing machines, geysers, refrigerators and kitchen appliances researched for Bangladesh.',metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL||'http://localhost:3000'),openGraph:{title:'Bird Electronics',type:'website'},robots:{index:process.env.NODE_ENV==='production'&&Boolean(process.env.NEXT_PUBLIC_SITE_URL)&&Boolean(process.env.DATABASE_URL),follow:true}};
export const viewport:Viewport={width:'device-width',initialScale:1,themeColor:'#10243a'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><body><PreferenceProvider><StoreProvider><SiteHeader/><main id="main-content">{children}</main><SiteFooter/></StoreProvider></PreferenceProvider>        
        <div id="bird-v17-2-runtime" />
        <Script src="/bird-v17-2/site.js" strategy="afterInteractive" />
      <BirdFooterEnhancements />
      <BirdProductActions />
      </body></html>}
