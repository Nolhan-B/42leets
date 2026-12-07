import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteHeader } from "./_components/site-header";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "42leets",
  description:
    "Statistiques et outils pour les étudiants 42 : calcul d'XP, RNCP, présence et comparaison.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SiteHeader />
        {children}
        <footer className="mx-auto w-full max-w-5xl px-6 py-8 text-sm opacity-60">
          Projet open source sous licence GPL-3.0. Données XP et projets issues de{" "}
          <a
            href="https://github.com/lucas-ht/42calculator"
            className="underline"
            target="_blank"
            rel="noreferrer"
          >
            42calculator
          </a>
          .
        </footer>
      </body>
    </html>
  );
}
