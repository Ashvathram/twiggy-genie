import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  length: number,
) => Promise<Buffer>;

// Scrypt is slow on purpose, so guessing passwords from a stolen table takes
// far too long. The random salt gives equal passwords different hashes.
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function passwordMatches(password: string, stored: string) {
  const [salt, hash] = stored.split(":").map((part) => Buffer.from(part, "hex"));
  const attempt = await scryptAsync(password, salt, 64);
  return timingSafeEqual(attempt, hash);
}
