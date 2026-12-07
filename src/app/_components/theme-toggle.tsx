"use client";

import { useSyncExternalStore } from "react";
import { THEME_STORAGE_KEY, type Theme } from "./theme";

const listeners = new Set<() => void>();
const DARK_QUERY = "(prefers-color-scheme: dark)";

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", listener);
  };
}

function currentTheme(): Theme {
  const explicit = document.documentElement.dataset.theme;
  if (explicit === "light" || explicit === "dark") return explicit;
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

/** Bascule clair / sombre ; le choix est mémorisé dans le navigateur. */
export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => null);
  if (theme === null) return <span className="label min-w-16" aria-hidden />;
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try {
          window.localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch {
          // Stockage indisponible (navigation privée) : le choix vaut pour la page.
        }
        listeners.forEach((listener) => listener());
      }}
      aria-label={next === "light" ? "Passer en mode clair" : "Passer en mode sombre"}
      className="label min-w-16 whitespace-nowrap text-muted underline-offset-4 hover:text-ink hover:underline"
    >
      {next === "light" ? "☀ Clair" : "☾ Sombre"}
    </button>
  );
}
