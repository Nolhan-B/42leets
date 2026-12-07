import Link from "next/link";
import type { PeerCount } from "@/domain/stats/corrections";

/** Logins les plus fréquents, chacun avec une barre proportionnelle et un lien de comparaison. */
export function CorrectionPeers({ title, peers }: { title: string; peers: PeerCount[] }) {
  const max = Math.max(1, ...peers.map((p) => p.count));
  return (
    <div className="flex flex-col gap-3">
      <p className="label">{title}</p>
      {peers.length === 0 ? (
        <p className="font-mono text-xs text-muted">Pas encore de données.</p>
      ) : (
        <ul className="border-b border-ink">
          {peers.map((p) => (
            <li
              key={p.login}
              className="grid grid-cols-[8rem_1fr_2rem] items-center gap-3 border-t border-rule py-2"
            >
              <Link
                href={`/compare?login=${encodeURIComponent(p.login)}`}
                className="truncate font-mono text-sm underline-offset-4 hover:underline"
                title={`Te comparer à ${p.login}`}
              >
                {p.login}
              </Link>
              <span className="h-2 bg-[var(--chart-wash)]">
                <span
                  className="block h-full bg-[var(--chart-series)]"
                  style={{ width: `${(p.count / max) * 100}%` }}
                />
              </span>
              <span className="text-right font-mono text-xs tabular-nums">{p.count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
