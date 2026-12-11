import { getDatabase } from '@netlify/database';

type Queryable = { query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }> };
type PoolLike = Queryable & { connect: () => Promise<Queryable & { release: () => void }> };

let pool: PoolLike | null = null;

/** Lazily create the connection pool so configuration errors surface inside a request. */
export function getPool(): PoolLike {
  if (!pool) pool = getDatabase().pool as unknown as PoolLike;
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
