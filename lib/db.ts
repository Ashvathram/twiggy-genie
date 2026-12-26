import { attachDatabasePool } from "@vercel/functions";
import { Pool, types, type ClientBase, type QueryResultRow } from "pg";

// Postgres sends decimals such as a 4.5 rating as text. Turn them into numbers.
types.setTypeParser(types.builtins.NUMERIC, Number);

// A pool keeps a few connections open and shares them between requests.
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
});

// Lets Vercel close idle connections before it pauses the server.
attachDatabasePool(pool);

export type Query = <Row extends QueryResultRow>(
  sql: string,
  values?: unknown[],
) => Promise<Row[]>;

// Runs one SQL statement and returns its rows. Values always go in `values`,
// never inside the SQL text, so nobody can sneak their own SQL in.
const queryOn =
  (connection: Pool | ClientBase): Query =>
  async (sql, values = []) =>
    (await connection.query(sql, values)).rows;

export const query = queryOn(pool);

// Runs several statements as one: either all of them happen or none do.
// `work` must use the query function it is given, not the one above.
export async function transaction<Result>(
  work: (query: Query) => Promise<Result>,
): Promise<Result> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const result = await work(queryOn(client));
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
