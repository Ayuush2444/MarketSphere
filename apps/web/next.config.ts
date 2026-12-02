import type { NextConfig } from 'next';
const config:NextConfig={
  async rewrites(){
    const target=process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4100';
    return [{source:'/gateway/:path*',destination:target+'/api/v1/:path*'}];
  },
  devIndicators:false
};
export default config;
