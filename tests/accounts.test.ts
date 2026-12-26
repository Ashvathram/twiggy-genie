import { randomUUID } from "node:crypto";
import { describe, expect, test } from "vitest";
import { query } from "@/lib/db";
import { accountSchema, profileSchema, type Profile } from "@/lib/profile";
import { createToken, deleteToken, findUserId } from "@/lib/tokens";
import { checkLogin, createUser, getUser, updateProfile } from "@/lib/users";

const profile: Profile = {
  name: "Test",
  city: "Pune",
  area: "Aundh",
  address: "1 Test Road",
  diet: "jain",
  allergens: ["dairy", "tree_nut"],
  budget: 400,
};
const newEmail = () => `${randomUUID()}@test.example`;

async function newUser() {
  const email = newEmail();
  const user = await createUser(profile, { email, password: "right-password" });
  return { ...user!, email };
}

describe("passwords", () => {
  test("the right password logs in and the wrong one does not", async () => {
    const user = await newUser();
    expect(await checkLogin(user.email, "right-password")).toBe(user.id);
    expect(await checkLogin(user.email, "wrong-password")).toBeNull();
    expect(await checkLogin(newEmail(), "right-password")).toBeNull();
  });

  test("the password itself is never stored or returned", async () => {
    const user = await newUser();
    const [row] = await query("select * from users where id = $1", [user.id]);
    expect(JSON.stringify(row)).not.toContain("right-password");
    expect(await getUser(user.id)).not.toHaveProperty("password_hash");
  });

  test("an email can only have one account", async () => {
    const { email } = await newUser();
    expect(await createUser(profile, { email, password: "another-one" })).toBeNull();
  });
});

describe("tokens", () => {
  test("each token opens only its own user's account", async () => {
    const [first, second] = [await newUser(), await newUser()];
    const token = await createToken(first.id, "web");
    expect(await findUserId(token, "web")).toBe(first.id);
    expect(await findUserId(token, "web")).not.toBe(second.id);
  });

  test("a website token does not work as an MCP token", async () => {
    const token = await createToken((await newUser()).id, "web");
    expect(await findUserId(token, "mcp")).toBeNull();
  });

  test("made-up, logged-out and expired tokens are refused", async () => {
    const user = await newUser();
    expect(await findUserId("made-up", "web")).toBeNull();

    const loggedOut = await createToken(user.id, "web");
    await deleteToken(loggedOut);
    expect(await findUserId(loggedOut, "web")).toBeNull();

    const expired = await createToken(user.id, "web");
    await query("update tokens set expires_at = now() where user_id = $1", [user.id]);
    expect(await findUserId(expired, "web")).toBeNull();
  });
});

describe("profiles", () => {
  test("saving one profile leaves other users alone", async () => {
    const [first, second] = [await newUser(), await newUser()];
    await updateProfile(first.id, { ...profile, diet: "nonveg", allergens: [] });
    expect(await getUser(first.id)).toMatchObject({ diet: "nonveg", allergens: [] });
    expect(await getUser(second.id)).toMatchObject({ diet: "jain", allergens: ["dairy", "tree_nut"] });
  });

  test("bad details are refused", () => {
    const isValid = (change: object) =>
      profileSchema.safeParse({ ...profile, ...change }).success;
    expect(isValid({})).toBe(true);
    expect(isValid({ diet: "vegan" })).toBe(false);
    expect(isValid({ allergens: ["dust"] })).toBe(false);
    expect(isValid({ city: "Kolkata" })).toBe(false);
    expect(isValid({ area: "Bandra" })).toBe(false); // Bandra is in Mumbai
    expect(isValid({ budget: 0 })).toBe(false);
    expect(accountSchema.safeParse({ email: "a@b.co", password: "short" }).success).toBe(false);
  });
});
