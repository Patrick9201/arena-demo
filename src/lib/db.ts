import postgres from 'postgres';

const url = process.env.DATABASE_URL || 'postgres://postgres@localhost:5432/arena';
const local = url.includes('localhost') || url.includes('127.0.0.1') || url.includes('/tmp');

const globalForSql = globalThis as unknown as { sql?: ReturnType<typeof postgres> };

export const sql =
  globalForSql.sql ??
  postgres(url, {
    ssl: local ? false : 'require',
    // Serverless-friendly: few connections, drop idle ones before the database
    // or pooler silently closes them, and fail fast instead of hanging.
    max: 3,
    prepare: false,
    idle_timeout: 20,
    max_lifetime: 60 * 5,
    connect_timeout: 10,
  });

if (process.env.NODE_ENV !== 'production') globalForSql.sql = sql;
