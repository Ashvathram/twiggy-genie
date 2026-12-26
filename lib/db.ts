import { attachDatabasePool } from "@vercel/functions";
import { Pool, types, type QueryResultRow } from "pg";

// Postgres sends decimals such as a 4.5 rating as text. Turn them into numbers.
types.setTypeParser(types.builtins.NUMERIC, Number);

// A pool keeps a few connections open and shares them between requests.
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
});

// Lets Vercel close idle connections before it pauses the server.
attachDatabasePool(pool);

// Runs one SQL statement and returns its rows. Values always go in `values`,
// never inside the SQL text, so nobody can sneak their own SQL in.
export async function query<Row extends QueryResultRow>(
  sql: string,
  values: unknown[] = [],
): Promise<Row[]> {
  const result = await pool.query<Row>(sql, values);
  return result.rows;
}
