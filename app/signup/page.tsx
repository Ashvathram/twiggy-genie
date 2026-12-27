import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FormPage } from "@/components/form-page";
import { Slip } from "@/components/slip";
import { currentUser } from "@/lib/session";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Create account | Twiggy Genie" };

export default async function SignupPage() {
  if (await currentUser()) redirect("/profile");
  return (
    <FormPage headline="Tell Genie what you eat, once.">
      <Slip title="New customer">
        <SignupForm />
      </Slip>
      <p className="mt-6 text-center">
        Been here before?{" "}
        <Link href="/login" className="font-semibold text-warning underline">
          Log in
        </Link>
      </p>
    </FormPage>
  );
}
