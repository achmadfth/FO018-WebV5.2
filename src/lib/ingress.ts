import { isIP } from 'node:net';
import { timingSafeEqual } from 'node:crypto';
import { ApiError } from './security';
const secret=process.env.FO018_PROXY_SECRET;
if(process.env.NODE_ENV==='production'&&(!secret||secret.length<32)) throw new Error('FO018_PROXY_SECRET acak minimal32karakter wajib untuk ingress produksi.');
export function authClientKey(request:Request):string {
 if(process.env.NODE_ENV!=='production') return 'development-loopback';
 const provided=request.headers.get('x-fo018-proxy-key')??'';
 const actual=Buffer.from(provided),expected=Buffer.from(secret!);
 const address=request.headers.get('x-fo018-client-ip')??'';
 if(actual.length!==expected.length||!timingSafeEqual(actual,expected)||isIP(address)===0) throw new ApiError(403,'Permintaan harus melalui ingress tepercaya.');
 return address.toLowerCase();
}
