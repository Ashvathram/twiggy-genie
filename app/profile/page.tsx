import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Slip } from "@/components/slip";
import { profileSchema } from "@/lib/profile";
import { currentUser } from "@/lib/session";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Your profile | Twiggy Genie" };

export default async function ProfilePage() {
  const user = await currentUser();
  if (!user) redirect("/login");

  // Keeps only the fields the form shows, so the id stays on the server.
  const profile = profileSchema.parse(user);
  return (
    <main className="mx-auto max-w-2xl px-3 pb-16 pt-6 sm:px-8 sm:pt-10">
      <Slip title="Your profile" note={user.email ?? undefined}>
        <ProfileForm profile={profile} />
      </Slip>
    </main>
  );
}
