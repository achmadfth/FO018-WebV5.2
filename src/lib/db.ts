import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connection = process.env.DATABASE_URL;
if (!connection) throw new Error('DATABASE_URL harus dikonfigurasi.');
const parsed = new URL(connection);
if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
  throw new Error('DATABASE_URL harus menggunakan PostgreSQL.');
}

const globalDb = globalThis as unknown as { fo018Db?: PrismaClient };
export const db = globalDb.fo018Db ?? new PrismaClient({ adapter: new PrismaPg({ connectionString: connection }), log: [] });
if (process.env.NODE_ENV !== 'production') globalDb.fo018Db = db;
