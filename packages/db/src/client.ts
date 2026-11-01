import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

export function createDbClient(connectionString: string) {
  const pool = new Pool({ connectionString });
  const db = drizzle({ client: pool });

  return { db, pool };
}

export type DatabaseClient = ReturnType<typeof createDbClient>;
