import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Slip } from "@/components/slip";
import { currentUser } from "@/lib/session";
import { ConnectForm } from "./connect-form";

export const metadata: Metadata = {
  title: "Connect an assistant | Twiggy Genie",
};

export default async function ConnectPage() {
  if (!(await currentUser())) redirect("/login");

  const host = (await headers()).get("host") ?? "";
  const protocol = host.startsWith("localhost") ? "http" : "https";
  return (
    <main className="mx-auto max-w-3xl px-3 pb-16 pt-6 sm:px-8 sm:pt-10">
      <Slip title="Connect an assistant">
        <ConnectForm address={`${protocol}://${host}/mcp`} />
      </Slip>
    </main>
  );
}
