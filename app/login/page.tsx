import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Slip } from "@/components/slip";
import { currentUser } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in | Twiggy Genie" };

export default async function LoginPage() {
  if (await currentUser()) redirect("/profile");
  return (
    <main className="mx-auto max-w-md px-3 pb-16 pt-6 sm:pt-12">
      <Slip title="Log in">
        <LoginForm />
      </Slip>
      <p className="mt-6 text-center">
        First time?{" "}
        <Link href="/signup" className="font-semibold text-warning underline">
          Create an account
        </Link>
      </p>
    </main>
  );
}
