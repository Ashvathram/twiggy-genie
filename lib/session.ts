import { cookies } from "next/headers";
import { cache } from "react";
import { createToken, deleteToken, findUserId, TOKEN_DAYS } from "./tokens";
import { getUser } from "./users";

const COOKIE = "twiggy_session";

export async function startSession(userId: string) {
  const token = await createToken(userId, "web");
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, // code running in the page cannot read it
    secure: process.env.NODE_ENV === "production", // only sent over https
    sameSite: "lax", // not sent when another site posts to us
    maxAge: TOKEN_DAYS * 24 * 60 * 60,
    path: "/",
  });
}

export async function endSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE)?.value;
  if (token) await deleteToken(token);
  cookieStore.delete(COOKIE);
}

// The logged-in user, or null. `cache` means that a page and its header can
// both ask, and the database is only read once per request.
export const currentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const userId = await findUserId(token, "web");
  return userId ? getUser(userId) : null;
});
