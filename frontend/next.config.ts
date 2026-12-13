import type { NextConfig } from 'next';
const nextConfig:NextConfig={
  // Traditional ISR is used for this package. Review multi-instance caching
  // before activating Cache Components in a future distributed deployment.
  cacheComponents:false,
  poweredByHeader:false,
  images:{remotePatterns:[{protocol:'https',hostname:'br-odd-sun-aocr62y5.storage.c-2.ap-southeast-1.aws.neon.tech',pathname:'/assets/**'}]},
  async rewrites(){
    const api=(process.env.API_URL||process.env.NEXT_PUBLIC_API_URL||'').replace(/\/$/,'');
    if(!api)return [];
    return [{source:'/api/:path*',destination:`${api}/api/:path*`}];
  },
  async headers(){return [{source:'/(.*)',headers:[
    {key:'X-Content-Type-Options',value:'nosniff'},
    {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
    {key:'X-Frame-Options',value:'DENY'},
    {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'}
  ]}];}
};
export default nextConfig;
