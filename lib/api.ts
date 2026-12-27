import { z } from "zod";
import { Refusal } from "./errors";
import { currentUser } from "./session";
import type { User } from "./users";

export const notLoggedIn = () =>
  Response.json(
    { error: { code: "NOT_LOGGED_IN", message: "Log in first." } },
    { status: 401 },
  );

// Every shop address goes through here. It finds the logged-in user, runs the
// work, and turns each kind of problem into a clear JSON answer.
export async function answer(work: (user: User) => Promise<unknown>) {
  const user = await currentUser();
  if (!user) return notLoggedIn();
  try {
    return Response.json(await work(user));
  } catch (error) {
    if (error instanceof Refusal) {
      const status = error.code === "NOT_FOUND" ? 404 : 409;
      return Response.json(
        { error: { code: error.code, message: error.message } },
        { status },
      );
    }
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      const message =
        error instanceof z.ZodError
          ? z.prettifyError(error)
          : "The request body is not valid JSON.";
      return Response.json(
        { error: { code: "BAD_REQUEST", message } },
        { status: 400 },
      );
    }
    throw error;
  }
}
