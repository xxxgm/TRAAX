import { Pool } from 'pg';

export type Queryable = { query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }> };

let pool: Pool | null = null;

/** Connection string from the Neon integration on Vercel, or a local database in development. */
function connectionString() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.NETLIFY_DB_URL;
  if (!url) throw new Error('DATABASE_URL is not set. Connect a Postgres database to this project.');
  return url;
}

/** Lazily create a small pool, reused across warm function invocations. */
export function getPool(): Pool {
  if (!pool) {
    const url = connectionString();
    const local = /localhost|127\.0\.0\.1/.test(url);
    pool = new Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000, ssl: local ? undefined : { rejectUnauthorized: false } });
  }
  return pool;
}

export async function q<T = Record<string, unknown>>(text: string, params: unknown[] = [], client?: Queryable): Promise<T[]> {
  const res = await (client ?? getPool()).query(text, params);
  return res.rows as T[];
}

export async function one<T = Record<string, unknown>>(text: string, params: unknown[] = [], client?: Queryable): Promise<T | null> {
  const rows = await q<T>(text, params, client);
  return rows[0] ?? null;
}

export async function tx<T>(fn: (client: Queryable) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* ignore rollback failure */
    }
    throw e;
  } finally {
    client.release();
  }
}
