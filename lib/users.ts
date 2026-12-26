import { query } from "./db";
import { hashPassword, passwordMatches } from "./password";
import type { Profile } from "./profile";

export type User = Profile & { id: string; email: string | null };

// The password hash is left out on purpose, so it never travels with a user.
const USER_COLUMNS =
  "id, name, email, city, area, address, diet, allergens, budget";

// Returns the new user, or null if the email already has an account.
export async function createUser(
  profile: Profile,
  account?: { email: string; password: string },
): Promise<User | null> {
  const [user] = await query<User>(
    `insert into users
       (name, email, password_hash, city, area, address, diet, allergens, budget)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     on conflict (email) do nothing
     returning ${USER_COLUMNS}`,
    [
      profile.name,
      account?.email ?? null,
      account ? await hashPassword(account.password) : null,
      profile.city,
      profile.area,
      profile.address,
      profile.diet,
      profile.allergens,
      profile.budget,
    ],
  );
  return user ?? null;
}

export async function getUser(id: string): Promise<User | null> {
  const [user] = await query<User>(
    `select ${USER_COLUMNS} from users where id = $1`,
    [id],
  );
  return user ?? null;
}

export async function updateProfile(id: string, profile: Profile) {
  await query(
    `update users
     set name = $2, city = $3, area = $4, address = $5,
         diet = $6, allergens = $7, budget = $8
     where id = $1`,
    [
      id,
      profile.name,
      profile.city,
      profile.area,
      profile.address,
      profile.diet,
      profile.allergens,
      profile.budget,
    ],
  );
}

// Checked when an email has no account, so that a wrong email takes as long to
// refuse as a wrong password and gives nothing away.
const unusedHash = hashPassword("no account has this password");

// Returns the user's id if the email and password are right, otherwise null.
export async function checkLogin(email: string, password: string) {
  const [row] = await query<{ id: string; password_hash: string | null }>(
    "select id, password_hash from users where email = $1",
    [email],
  );
  const hash = row?.password_hash ?? (await unusedHash);
  const matches = await passwordMatches(password, hash);
  return row && matches ? row.id : null;
}
