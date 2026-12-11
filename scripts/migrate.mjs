import postgres from 'postgres';
import { readFileSync } from 'node:fs';

const url = process.env.DATABASE_URL;
if (!url) { console.warn('DATABASE_URL not set; skipping database setup.'); process.exit(0); }
const sql = postgres(url, { ssl: url.includes('localhost') || url.includes('/tmp') ? false : 'require' });
await sql.unsafe(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
console.log('Database is ready.');
await sql.end();
