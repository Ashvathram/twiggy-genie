// Runs once before all tests: fills the test database with the real dataset.
export default async function setup() {
  process.env.DATABASE_URL =
    process.env.TEST_DATABASE_URL ??
    "postgres://twiggy:twiggy@localhost:5432/twiggy_test";
  const { setupDatabase } = await import("../lib/setup-db");
  const { pool } = await import("../lib/db");
  await setupDatabase();
  await pool.end();
}
