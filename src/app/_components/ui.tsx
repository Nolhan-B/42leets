import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const pad = (n: number) => String(n).padStart(2, "0");

/** En-tête de section façon portfolio : « (01) Libellé » puis gros titre. */
export function SectionTitle({
  index,
  label,
  title,
  accent,
}: {
  index: number;
  label: string;
  title: string;
  /** Mot du titre affiché avec le dégradé granuleux. */
  accent?: string;
}) {
  return (
    <header className="flex flex-col gap-3 border-t border-ink pt-4">
      <p className="label">
        ({pad(index)}) {label}
      </p>
      <h2 className="font-display text-5xl md:text-7xl">
        {title}
        {accent && <span className="text-grain"> {accent}</span>}
      </h2>
    </header>
  );
}

/** Titre de page, très grand et condensé. */
export function PageTitle({ kicker, children }: { kicker: string; children: ReactNode }) {
  return (
    <header className="flex flex-col gap-4">
      <p className="label">{kicker}</p>
      <h1 className="font-display text-[18vw] md:text-[9rem]">{children}</h1>
    </header>
  );
}

/** Grille de chiffres séparés par des filets, sans cartes. */
export function StatGrid({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-2 gap-px border border-rule bg-rule md:grid-cols-4">
      {children}
    </dl>
  );
}

export function Stat({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 bg-paper p-4 md:p-5">
      <dt className="label text-muted">{label}</dt>
      <dd
        className={`font-display text-4xl tabular-nums md:text-5xl ${accent ? "text-grain grain-tight" : ""}`}
      >
        {value}
      </dd>
      {hint && <dd className="font-mono text-[11px] text-muted">{hint}</dd>}
    </div>
  );
}

const buttonClass = {
  primary:
    "inline-flex items-center gap-2 bg-ink px-5 py-3 label text-paper transition-colors hover:grain-bg hover:text-on-grain disabled:opacity-40",
  ghost:
    "inline-flex items-center gap-2 border border-ink px-4 py-2.5 label transition-colors hover:grain-bg hover:border-transparent hover:text-on-grain disabled:opacity-40",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof buttonClass }) {
  return <button className={`${buttonClass[variant]} ${className}`} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: keyof typeof buttonClass }) {
  return <Link className={`${buttonClass[variant]} ${className}`} {...props} />;
}

/** Lien externe ou route API (pas de préchargement Next). */
export function ButtonAnchor({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<"a"> & { variant?: keyof typeof buttonClass }) {
  return <a className={`${buttonClass[variant]} ${className}`} {...props} />;
}
