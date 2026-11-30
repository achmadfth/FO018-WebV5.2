import { randomBytes } from 'node:crypto';
import { writeFile, access, mkdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
const uid = process.getuid?.() ?? 65532;
const gid = process.getgid?.() ?? 65532;
if (uid === 0) throw new Error('Run FO018 as a non-root account.');
await mkdir('.renderer-jobs', { recursive: true, mode: 0o700 });
const file=path.resolve('.env');
try {await access(file,constants.F_OK);console.log('.env sudah tersedia; tidak diubah.');}
catch(error){if(error.code!=='ENOENT')throw error;const password=randomBytes(32).toString('hex');const secret=randomBytes(48).toString('base64url');await writeFile(file,`DATABASE_URL="postgresql://fo018:${password}@127.0.0.1:55425/fo018?schema=public"\nPOSTGRES_PASSWORD=${password}\nBETTER_AUTH_URL=http://127.0.0.1:3025\nBETTER_AUTH_SECRET=${secret}\nAUTH_ALLOW_SIGNUP=true\nPRIVATE_STORAGE_DIR=./private\nRENDER_QUEUE_DIR=./.renderer-jobs\nRENDER_UID=${uid}\nRENDER_GID=${gid}\nFO018_CLAMD_PORT=33319\n`,{mode:0o600,flag:'wx'});console.log('.env dibuat dengan secret acak. Hanya untuk lingkungan lokal; tidak disertakan paket source.');}
