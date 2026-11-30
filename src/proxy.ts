import { NextRequest, NextResponse } from 'next/server';
export function proxy(request:NextRequest){
 const nonce=Buffer.from(crypto.randomUUID()).toString('base64');
 const dev=process.env.NODE_ENV!=='production';
 const csp=["default-src 'self'",`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev?" 'unsafe-eval'":''}`,"style-src 'self' 'unsafe-inline'","img-src 'self' blob: data:","font-src 'self'",`connect-src 'self'${dev?' ws://127.0.0.1:3019 ws://localhost:3019':''}`,"frame-src 'self' blob:","object-src 'none'","base-uri 'none'","form-action 'self'","frame-ancestors 'none'"].join('; ');
 const headers=new Headers(request.headers);headers.set('x-nonce',nonce);headers.set('Content-Security-Policy',csp);
 const response=NextResponse.next({request:{headers}});response.headers.set('Content-Security-Policy',csp);
 if(request.nextUrl.pathname.startsWith('/api/')||request.nextUrl.pathname.startsWith('/workspace')) response.headers.set('Cache-Control','private, no-store');
 return response;
}
export const config={matcher:['/((?!api/|_next/static|_next/image|favicon.ico|logo.jpeg).*)']};
