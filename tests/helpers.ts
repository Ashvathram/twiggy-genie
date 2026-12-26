import { expect } from "vitest";
import { Refusal, type RefusalCode } from "@/lib/errors";
import type { Profile } from "@/lib/profile";
import { createUser } from "@/lib/users";

// A fresh user in Bengaluru who eats anything, unless a test changes that.
export async function newUser(change: Partial<Profile> = {}) {
  const user = await createUser({
    name: "Test",
    city: "Bengaluru",
    area: "City centre",
    address: "1 Test Road",
    diet: "nonveg",
    allergens: [],
    budget: 500,
    ...change,
  });
  return user!;
}

export async function expectRefusal(work: Promise<unknown>, code: RefusalCode) {
  const error = await work.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(Refusal);
  expect((error as Refusal).code).toBe(code);
}
