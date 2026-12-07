"use client";

import { useState } from "react";

/**
 * Photo de l'intra. Envoyée sans Referer (le CDN de l'intra peut refuser les
 * images demandées depuis un autre site) ; en cas d'échec, on essaie l'image
 * d'origine, puis on affiche les initiales plutôt qu'une image cassée.
 */
export function Avatar({
  src,
  login,
  size,
  className = "",
}: {
  src: string | null;
  login: string;
  size: number;
  className?: string;
}) {
  const candidates = src ? [src, ...fallbacksOf(src)] : [];
  const [index, setIndex] = useState(0);
  const current = candidates[index];

  if (!current) {
    return (
      <span
        className={`grid shrink-0 place-items-center bg-ink font-display text-paper ${className}`}
        style={{ fontSize: size * 0.4 }}
        aria-hidden
      >
        {login.slice(0, 2)}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- avatar hébergé par l'intra
    <img
      key={current}
      src={current}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setIndex((i) => i + 1)}
      className={`shrink-0 object-cover object-[50%_20%] ${className}`}
    />
  );
}

// Les versions redimensionnées sont dans un sous-dossier (…/medium_login.jpg) :
// l'original s'obtient en retirant le préfixe de taille.
function fallbacksOf(src: string): string[] {
  const original = src.replace(/\/(?:large|medium|small|micro)_([^/]+)$/, "/$1");
  return original !== src ? [original] : [];
}
