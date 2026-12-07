import Link from "next/link";
import { Suspense } from "react";
import { currentUser } from "@/server/session";

const LINKS = [
  { href: "/dashboard", label: "Mes stats" },
  { href: "/calculator", label: "Calculateur" },
  { href: "/rncp", label: "RNCP" },
];

/** Navigation statique ; seul le menu utilisateur dépend de la session. */
export function SiteHeader() {
  return (
    <header className="border-b border-foreground/10">
      <nav className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4">
        <Link href="/" className="font-bold">
          42leets
        </Link>
        <ul className="flex flex-1 flex-wrap gap-4 text-sm">
          {LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="opacity-70 hover:opacity-100">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <Suspense fallback={null}>
          <UserMenu />
        </Suspense>
      </nav>
    </header>
  );
}

async function UserMenu() {
  const user = await currentUser();
  if (!user) {
    return (
      <a
        href="/api/auth/login"
        className="rounded-lg bg-foreground px-3 py-1.5 text-sm font-medium text-background hover:opacity-90"
      >
        Se connecter avec 42
      </a>
    );
  }
  return (
    <div className="flex items-center gap-3 text-sm">
      {user.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- avatar hébergé par l'intra
        <img
          src={user.imageUrl}
          alt=""
          width={28}
          height={28}
          className="h-7 w-7 rounded-full object-cover"
        />
      )}
      <span>{user.login}</span>
      <form action="/api/auth/logout" method="post">
        <button type="submit" className="opacity-60 hover:opacity-100">
          Déconnexion
        </button>
      </form>
    </div>
  );
}
