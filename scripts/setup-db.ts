// npm run db:setup
// Prepares the database in DATABASE_URL. Vercel runs this before every build.
import { pool, query } from "../lib/db";
import { setupDatabase } from "../lib/setup-db";

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. See .env.example.");
  }
  await setupDatabase();
  const [counts] = await query<{ restaurants: string; dishes: string }>(
    `select (select count(*) from restaurants) as restaurants,
            (select count(*) from dishes) as dishes`,
  );
  console.log(
    `Database ready: ${counts.restaurants} restaurants, ${counts.dishes} dishes.`,
  );
  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
