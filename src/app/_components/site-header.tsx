import Link from "next/link";
import { Suspense } from "react";
import { currentUser } from "@/server/session";
import { ThemeToggle } from "./theme-toggle";

const LINKS = [
  { href: "/dashboard", label: "Mes stats" },
  { href: "/compare", label: "Comparer" },
  { href: "/calculator", label: "Calculateur" },
  { href: "/rncp", label: "RNCP" },
];

const pad = (n: number) => String(n).padStart(2, "0");

/** Navigation statique ; seul le menu utilisateur dépend de la session. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-ink bg-paper">
      <nav className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 md:px-8">
        <Link href="/" className="font-display text-3xl">
          42<span className="text-grain grain-tight">leets</span>
        </Link>
        <ul className="flex flex-1 flex-wrap gap-x-6 gap-y-1">
          {LINKS.map((link, i) => (
            <li key={link.href}>
              <Link href={link.href} className="label group inline-flex gap-1.5 hover:text-ink">
                <span className="text-muted">{pad(i + 1)}</span>
                <span className="underline-offset-4 group-hover:underline">{link.label}</span>
              </Link>
            </li>
          ))}
        </ul>
        <ThemeToggle />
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
        className="label bg-ink px-3 py-2 text-paper transition-colors hover:grain-bg hover:text-on-grain"
      >
        Connexion 42 ↗
      </a>
    );
  }
  return (
    <div className="flex items-center gap-3">
      {user.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- avatar hébergé par l'intra
        <img
          src={user.imageUrl}
          alt=""
          width={28}
          height={28}
          className="h-7 w-7 shrink-0 object-cover object-[50%_20%]"
        />
      )}
      <span className="label">{user.login}</span>
      <form action="/api/auth/logout" method="post">
        <button type="submit" className="label text-muted underline-offset-4 hover:text-ink hover:underline">
          Sortir
        </button>
      </form>
    </div>
  );
}
