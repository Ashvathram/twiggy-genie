import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Slip } from "@/components/slip";
import { currentUser } from "@/lib/session";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Create account | Twiggy Genie" };

export default async function SignupPage() {
  if (await currentUser()) redirect("/profile");
  return (
    <main className="mx-auto max-w-2xl px-3 pb-16 pt-6 sm:px-8 sm:pt-10">
      <Slip title="New customer">
        <SignupForm />
      </Slip>
      <p className="mt-6 text-center">
        Been here before?{" "}
        <Link href="/login" className="font-semibold text-warning underline">
          Log in
        </Link>
      </p>
    </main>
  );
}
