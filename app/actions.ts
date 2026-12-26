"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { accountSchema, profileSchema } from "@/lib/profile";
import { currentUser, endSession, startSession } from "@/lib/session";
import { createToken, deleteTokens } from "@/lib/tokens";
import { checkLogin, createUser, updateProfile } from "@/lib/users";

// What a form gets back: a message per field, one for the whole form, or saved.
export type FormState = {
  errors?: Record<string, string[] | undefined>;
  message?: string;
  saved?: boolean;
};

function readProfile(form: FormData) {
  return profileSchema.safeParse({
    ...Object.fromEntries(form),
    // A form sends one entry per ticked box, so collect them into a list.
    allergens: form.getAll("allergens"),
  });
}

export async function signUp(
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const account = accountSchema.safeParse(Object.fromEntries(form));
  const profile = readProfile(form);
  if (!account.success || !profile.success) {
    return {
      errors: {
        ...(account.error && z.flattenError(account.error).fieldErrors),
        ...(profile.error && z.flattenError(profile.error).fieldErrors),
      },
    };
  }

  const user = await createUser(profile.data, account.data);
  if (!user) {
    return { errors: { email: ["This email already has an account."] } };
  }
  await startSession(user.id);
  redirect("/profile");
}

export async function logIn(
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const email = String(form.get("email")).trim().toLowerCase();
  const password = String(form.get("password"));
  const userId = await checkLogin(email, password);
  if (!userId) return { message: "That email and password don't match." };

  await startSession(userId);
  redirect("/profile");
}

export async function logOut() {
  await endSession();
  redirect("/");
}

export async function saveProfile(
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  // The user comes from the cookie, never from the form, so nobody can send
  // someone else's id.
  const user = await currentUser();
  if (!user) redirect("/login");

  const profile = readProfile(form);
  if (!profile.success) {
    return { errors: z.flattenError(profile.error).fieldErrors };
  }
  await updateProfile(user.id, profile.data);
  return { saved: true };
}

// Makes the token another assistant uses to order for this user. We store only
// its hash, so this is the one time it can be shown.
export async function createAssistantToken(): Promise<{ token?: string }> {
  const user = await currentUser();
  if (!user) redirect("/login");

  await deleteTokens(user.id, "mcp");
  return { token: await createToken(user.id, "mcp") };
}
