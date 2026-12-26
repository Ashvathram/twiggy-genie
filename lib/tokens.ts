import { createHash, randomBytes } from "node:crypto";
import { query } from "./db";

// "web" tokens sit in the browser's cookie. "mcp" tokens are for outside
// assistants. One kind is never accepted in place of the other.
export type TokenKind = "web" | "mcp";

export const TOKEN_DAYS = 45;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createToken(userId: string, kind: TokenKind) {
  const token = randomBytes(32).toString("base64url");
  await query(
    `insert into tokens (token_hash, user_id, kind, expires_at)
     values ($1, $2, $3, now() + make_interval(days => $4))`,
    [hashToken(token), userId, kind, TOKEN_DAYS],
  );
  return token;
}

// Returns the id of the user this token belongs to, or null if it is unknown,
// expired or of the wrong kind.
export async function findUserId(token: string, kind: TokenKind) {
  const [row] = await query<{ user_id: string }>(
    `select user_id from tokens
     where token_hash = $1 and kind = $2 and expires_at > now()`,
    [hashToken(token), kind],
  );
  return row?.user_id ?? null;
}

export async function deleteToken(token: string) {
  await query("delete from tokens where token_hash = $1", [hashToken(token)]);
}

// Used when someone makes a new token, so that a lost one stops working.
export async function deleteTokens(userId: string, kind: TokenKind) {
  await query("delete from tokens where user_id = $1 and kind = $2", [
    userId,
    kind,
  ]);
}

// Reads the token from a header like "Authorization: Bearer abc123".
export function bearerToken(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  return header.match(/^Bearer +(\S+)$/i)?.[1] ?? null;
}
