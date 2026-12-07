import type { Metadata } from "next";
import { Archivo, JetBrains_Mono } from "next/font/google";
import { SiteHeader } from "./_components/site-header";
import { THEME_INIT_SCRIPT } from "./_components/theme";
import "./globals.css";

// Archivo variable avec l'axe de largeur : condensé pour les titres.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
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
      className={`${archivo.variable} ${jetbrains.variable} h-full`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        {children}
        <footer className="mx-auto mt-24 w-full max-w-6xl px-4 md:px-8">
          <div className="flex flex-wrap justify-between gap-4 border-t border-ink py-6">
            <p className="label">42leets · GPL-3.0</p>
            <p className="label text-muted">
              Données XP et RNCP :{" "}
              <a
                href="https://github.com/lucas-ht/42calculator"
                className="underline underline-offset-4 hover:text-ink"
                target="_blank"
                rel="noreferrer"
              >
                42calculator ↗
              </a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
