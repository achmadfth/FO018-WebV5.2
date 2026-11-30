import { db } from '../src/lib/db';
import { setTimeout } from 'node:timers/promises';
const watch=process.argv.includes('--watch');
let stopping=false;
process.on('SIGINT',()=>{stopping=true;});process.on('SIGTERM',()=>{stopping=true;});
try {
 do {
  let removed=0;
  // Indexed expiry selection, bounded work; grace avoids races at window boundary.
  for(let batch=0;batch<10;batch++){
   const count=await db.$executeRaw`DELETE FROM "RateLimitBucket" WHERE "key" IN (SELECT "key" FROM "RateLimitBucket" WHERE "expiresAt" < CURRENT_TIMESTAMP - INTERVAL '1 hour' ORDER BY "expiresAt" LIMIT 5000)`;
   removed+=count;if(count<5000)break;
  }
  console.info(JSON.stringify({event:'maintenance.rate_limit_prune',at:new Date().toISOString(),removed}));
  if(watch&&!stopping)await setTimeout(60000);
 } while(watch&&!stopping);
} finally { await db.$disconnect(); }
