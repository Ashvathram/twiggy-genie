import Link from "next/link";
import { logOut } from "@/app/actions";
import { currentUser } from "@/lib/session";

export async function SiteHeader() {
  const user = await currentUser();
  return (
    <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-6 sm:px-8">
      <Link href="/" className="font-display text-xl font-bold text-leaf">
        Twiggy Genie
      </Link>
      <nav className="flex items-center gap-5 font-medium">
        {user ? (
          <>
            <Link href="/connect" className="hover:underline">
              Connect
            </Link>
            <Link href="/profile" className="hover:underline">
              {user.name}
            </Link>
            <form action={logOut}>
              <button className="cursor-pointer text-muted hover:underline">
                Log out
              </button>
            </form>
          </>
        ) : (
          <Link href="/login" className="hover:underline">
            Log in
          </Link>
        )}
      </nav>
    </header>
  );
}
