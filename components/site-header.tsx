import Link from "next/link";
import { logOut } from "@/app/actions";
import { currentUser } from "@/lib/session";

export async function SiteHeader() {
  const user = await currentUser();
  return (
    <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-5 sm:px-8">
      <Link
        href="/"
        className="flex items-center gap-2 font-display text-2xl font-extrabold tracking-tight"
      >
        <Twig />
        Twiggy Genie
      </Link>
      <nav className="flex items-center gap-5 font-semibold">
        {user ? (
          <>
            <Link href="/restaurants" className="hover:underline">
              Restaurants
            </Link>
            <Link href="/connect" className="hover:underline">
              Connect
            </Link>
            <Link href="/profile" className="hover:underline">
              {user.name}
            </Link>
            <form action={logOut}>
              <button className="cursor-pointer hover:underline">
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

// Our mark is a twig of curry leaves.
function Twig() {
  return (
    <svg viewBox="0 0 24 24" className="size-7" aria-hidden="true">
      <path
        d="M12 23V5"
        stroke="var(--color-leaf)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <g fill="var(--color-leaf)">
        <ellipse cx="12" cy="4" rx="2.3" ry="3.8" />
        <ellipse
          cx="7"
          cy="9.5"
          rx="2.2"
          ry="4.4"
          transform="rotate(-52 7 9.5)"
        />
        <ellipse
          cx="17"
          cy="9.5"
          rx="2.2"
          ry="4.4"
          transform="rotate(52 17 9.5)"
        />
        <ellipse
          cx="7"
          cy="16.5"
          rx="2.2"
          ry="4.4"
          transform="rotate(-52 7 16.5)"
        />
        <ellipse
          cx="17"
          cy="16.5"
          rx="2.2"
          ry="4.4"
          transform="rotate(52 17 16.5)"
        />
      </g>
    </svg>
  );
}
