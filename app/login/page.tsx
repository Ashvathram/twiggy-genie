import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FormPage } from "@/components/form-page";
import { Slip } from "@/components/slip";
import { currentUser } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in | Twiggy Genie" };

export default async function LoginPage() {
  if (await currentUser()) redirect("/profile");
  return (
    <FormPage headline="Good to see you again. Hungry?">
      <Slip title="Log in">
        <LoginForm />
      </Slip>
      <p className="mt-6 text-center">
        First time?{" "}
        <Link href="/signup" className="font-semibold text-warning underline">
          Create an account
        </Link>
      </p>
    </FormPage>
  );
}
