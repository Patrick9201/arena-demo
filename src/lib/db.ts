import postgres from 'postgres';

const url = process.env.DATABASE_URL || 'postgres://postgres@localhost:5432/arena';
const local = url.includes('localhost') || url.includes('127.0.0.1') || url.includes('/tmp');

const globalForSql = globalThis as unknown as { sql?: ReturnType<typeof postgres> };

export const sql =
  globalForSql.sql ??
  postgres(url, { ssl: local ? false : 'require', max: 5, prepare: false });

if (process.env.NODE_ENV !== 'production') globalForSql.sql = sql;
