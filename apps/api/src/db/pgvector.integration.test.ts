import { createDbClient } from '@repo/db';
import { afterAll, describe, expect, it } from 'vitest';

function getTestDatabaseUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;

  const url = new URL(value);
  if (
    url.protocol !== 'postgresql:' ||
    url.hostname !== '127.0.0.1' ||
    url.port !== '55432' ||
    url.pathname !== '/support_desk_test' ||
    url.username !== 'support_desk_test'
  ) {
    throw new Error(
      'TEST_DATABASE_URL must point to the isolated support-desk-test Compose database on 127.0.0.1:55432.',
    );
  }

  return value;
}

const testDatabaseUrl = getTestDatabaseUrl(process.env.TEST_DATABASE_URL);

if (!testDatabaseUrl) {
  describe.skip('pgvector extension and distance operators', () => {});
} else {
  describe('pgvector extension and distance operators', () => {
    const database = createDbClient(testDatabaseUrl);

    afterAll(async () => {
      await database.pool.end();
    });

    it('reports the vector extension as installed', async () => {
      const result = await database.pool.query<{ installed: boolean; version: string }>(
        `SELECT
          EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') AS installed,
          (SELECT extversion FROM pg_extension WHERE extname = 'vector') AS version`,
      );

      expect(result.rows[0]?.installed).toBe(true);
      expect(result.rows[0]?.version).toMatch(/^0\.8\./);
    });

    it('computes cosine distance between stored embeddings', async () => {
      const client = await database.pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`
          CREATE TEMP TABLE pgvector_ticket01_check (
            label text PRIMARY KEY,
            embedding vector(3)
          ) ON COMMIT DROP
        `);
        await client.query(
          `INSERT INTO pgvector_ticket01_check (label, embedding) VALUES
            ('query', '[1,0,0]'::vector),
            ('match', '[1,0,0]'::vector),
            ('other', '[0,1,0]'::vector)`,
        );

        const closest = await client.query<{ label: string; distance: string }>(
          `SELECT label, (embedding <=> '[1,0,0]'::vector) AS distance
           FROM pgvector_ticket01_check
           ORDER BY embedding <=> '[1,0,0]'::vector
           LIMIT 1`,
        );
        const orthogonal = await client.query<{ distance: string }>(
          `SELECT (embedding <=> '[0,1,0]'::vector) AS distance
           FROM pgvector_ticket01_check
           WHERE label = 'query'`,
        );

        expect(closest.rows[0]?.label).toBe('query');
        expect(Number(closest.rows[0]?.distance)).toBeCloseTo(0, 5);
        expect(Number(orthogonal.rows[0]?.distance)).toBeCloseTo(1, 5);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    });
  });
}
