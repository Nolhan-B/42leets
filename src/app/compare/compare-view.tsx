import type { PeerProfile, PeerStudent } from "@/application/load-peer";
import type { Profile } from "@/application/load-profile";
import { compareProjects } from "@/domain/stats/comparison";
import { toDay } from "@/domain/stats/dates";
import { logtimeHeatmap, summarizeLogtime } from "@/domain/stats/logtime";
import { rebuildXpHistory } from "@/domain/stats/xp-history";
import { LevelTable } from "@/domain/xp/level-table";
import { getLevelThresholds, getXpProjects } from "@/infra/catalog/static-catalog";
import type { Coalition } from "@/domain/student/student";
import { formatDate, formatDuration, formatLevel, formatXp } from "../_components/format";
import { Avatar } from "../_components/avatar";
import { LogtimeHeatmap } from "../_components/logtime-heatmap";
import { SectionTitle } from "../_components/ui";
import { CompareLevelChart } from "./compare-level-chart";

interface Metric {
  label: string;
  mine: number | null;
  theirs: number | null;
  format: (value: number) => string;
}

const ME_COLOR = "var(--chart-series)";
const THEM_COLOR = "var(--ink)";

/** Affichage côte à côte, sans requête : toutes les données sont déjà chargées. */
export function CompareView({ me, peer, now }: { me: Profile; peer: PeerProfile; now: Date }) {
  const today = toDay(now);
  const myLogtime = summarizeLogtime(me.logtime, today);
  const theirLogtime = peer.logtime ? summarizeLogtime(peer.logtime, today) : null;
  const projects = compareProjects(me.student.projects, peer.student.projects);
  const validatedCount = (s: PeerStudent) => s.projects.filter((p) => p.validated).length;
  const them = peer.student.login;
  const table = new LevelTable(getLevelThresholds());
  const xpByProject = new Map(getXpProjects().map((p) => [p.id, p.difficulty]));
  const myHistory = rebuildXpHistory(me.student.projects, xpByProject, table);
  const theirHistory = rebuildXpHistory(peer.student.projects, xpByProject, table);

  const metrics: Metric[] = [
    { label: "Niveau", mine: me.student.level, theirs: peer.student.level, format: formatLevel },
    {
      label: "Projets validés",
      mine: validatedCount(me.student),
      theirs: validatedCount(peer.student),
      format: String,
    },
    {
      label: "Logtime 30 jours",
      mine: myLogtime.last30DaysSeconds,
      theirs: theirLogtime?.last30DaysSeconds ?? null,
      format: formatDuration,
    },
    {
      label: "Logtime 7 jours",
      mine: myLogtime.last7DaysSeconds,
      theirs: theirLogtime?.last7DaysSeconds ?? null,
      format: formatDuration,
    },
    {
      label: "Logtime total",
      mine: myLogtime.totalSeconds,
      theirs: theirLogtime?.totalSeconds ?? null,
      format: formatDuration,
    },
    {
      label: "Évaluations faites",
      mine: me.evaluations.givenTotal,
      theirs: peer.evaluationsGiven,
      format: formatXp,
    },
  ];

  const firstCounts = {
    me: projects.shared.filter((p) => p.firstBy === "me").length,
    them: projects.shared.filter((p) => p.firstBy === "them").length,
  };

  return (
    <div className="flex flex-col gap-20">
      <header className="grid grid-cols-[1fr_auto_1fr] items-end gap-4 border-t border-ink pt-6">
        <Identity student={me.student} coalition={me.coalition} color={ME_COLOR} />
        <span className="font-display pb-2 text-4xl text-muted md:text-6xl">vs</span>
        <Identity student={peer.student} coalition={peer.coalition} color={THEM_COLOR} alignEnd />
      </header>

      <section className="flex flex-col gap-8">
        <SectionTitle index={1} label="Chiffres" title="Duel" />
        <ul className="border-b border-ink">
          {metrics.map((m) => (
            <MetricRow key={m.label} metric={m} them={them} />
          ))}
        </ul>
        {(peer.logtime === null || peer.evaluationsGiven === null) && (
          <p className="font-mono text-xs text-muted">
            « — » : donnée indisponible pour {them} (refusée par l&apos;intra ou panne passagère).
          </p>
        )}
      </section>

      <section className="flex flex-col gap-8">
        <SectionTitle index={2} label="XP reconstituée" title="Courbes" />
        <CompareLevelChart mine={myHistory} theirs={theirHistory} them={them} />
        <p className="font-mono text-xs text-muted">
          Niveaux recalculés depuis les projets validés, sans bonus coalition : ils peuvent
          s&apos;écarter un peu des niveaux réels.
        </p>
      </section>

      <section className="flex flex-col gap-8">
        <SectionTitle index={3} label="Un an de logtime" title="Présence" />
        <div className="flex flex-col gap-3">
          <p className="label">Toi</p>
          <LogtimeHeatmap weeks={logtimeHeatmap(me.logtime, today)} />
        </div>
        <div className="flex flex-col gap-3">
          <p className="label">{them}</p>
          {peer.logtime ? (
            <LogtimeHeatmap weeks={logtimeHeatmap(peer.logtime, today)} />
          ) : (
            <p className="font-mono text-xs text-muted">Logtime indisponible pour {them}.</p>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-8">
        <SectionTitle
          index={4}
          label={`${projects.shared.length} en commun`}
          title="Projets"
          accent="communs"
        />
        {projects.shared.length === 0 ? (
          <p className="font-mono text-sm text-muted">Aucun projet validé en commun.</p>
        ) : (
          <>
            <p className="label">
              Validé en premier : toi {firstCounts.me} · {them} {firstCounts.them}
            </p>
            <ul className="border-b border-ink">
              {projects.shared.map((p) => (
                <li
                  key={p.projectId}
                  className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 border-t border-rule py-3 md:grid-cols-[1fr_auto_auto_8rem]"
                >
                  <span className="font-display text-2xl md:text-3xl">{p.name}</span>
                  <span className="label text-right md:order-last">
                    {p.firstBy === "me"
                      ? "→ toi"
                      : p.firstBy === "them"
                        ? `→ ${them}`
                        : p.firstBy === "tie"
                          ? "même jour"
                          : ""}
                  </span>
                  <span className="whitespace-nowrap font-mono text-xs text-muted md:text-right">
                    toi · {p.mineAt ? formatDate(p.mineAt) : "—"}
                  </span>
                  <span className="whitespace-nowrap text-right font-mono text-xs text-muted">
                    {them} · {p.theirsAt ? formatDate(p.theirsAt) : "—"}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="grid gap-8 md:grid-cols-2">
          <OnlyList title="Que toi" names={projects.onlyMine} />
          <OnlyList title={`Que ${them}`} names={projects.onlyTheirs} />
        </div>
      </section>

      <p className="font-mono text-xs text-muted">
        Données de {them} du{" "}
        {new Date(peer.fetchedAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}, gardées
        une heure.
      </p>
    </div>
  );
}

function Identity({
  student,
  coalition,
  color,
  alignEnd = false,
}: {
  student: PeerStudent;
  coalition: Coalition | null;
  color: string;
  alignEnd?: boolean;
}) {
  return (
    <div className={`flex min-w-0 flex-col gap-3 ${alignEnd ? "items-end text-right" : ""}`}>
      <Avatar
        src={student.imageUrl}
        login={student.login}
        size={96}
        className="h-16 w-16 border border-ink md:h-24 md:w-24"
      />
      <p className="label flex items-center gap-2">
        <span className="inline-block h-2.5 w-2.5" style={{ background: color }} aria-hidden />
        {[student.campus?.name, coalition?.name].filter(Boolean).join(" · ") || "—"}
      </p>
      <p className="max-w-full truncate font-display text-4xl md:text-7xl">{student.login}</p>
    </div>
  );
}

function MetricRow({ metric: m, them }: { metric: Metric; them: string }) {
  const max = Math.max(m.mine ?? 0, m.theirs ?? 0);
  const width = (v: number | null) => (v === null || max === 0 ? 0 : (v / max) * 100);
  const lead =
    m.mine === null || m.theirs === null || m.mine === m.theirs
      ? null
      : m.mine > m.theirs
        ? "toi"
        : them;
  const value = (v: number | null) => (v === null ? "—" : m.format(v));
  return (
    <li className="grid grid-cols-2 items-center gap-x-6 gap-y-2 border-t border-rule py-4 md:grid-cols-[10rem_1fr_1fr]">
      <span className="label col-span-2 text-muted md:col-span-1">
        {m.label}
        {lead && <span className="block text-ink">+ {lead}</span>}
      </span>
      {/* Toi à gauche, barre vers la gauche ; le pote à droite, barre vers la droite. */}
      <div className="flex flex-col items-end gap-1.5">
        <span className="font-display text-3xl tabular-nums md:text-4xl">{value(m.mine)}</span>
        <span className="flex h-2 w-full justify-end bg-[var(--chart-wash)]">
          <span className="h-full" style={{ width: `${width(m.mine)}%`, background: ME_COLOR }} />
        </span>
      </div>
      <div className="flex flex-col items-start gap-1.5">
        <span className="font-display text-3xl tabular-nums md:text-4xl">{value(m.theirs)}</span>
        <span className="flex h-2 w-full bg-[var(--chart-wash)]">
          <span
            className="h-full"
            style={{ width: `${width(m.theirs)}%`, background: THEM_COLOR }}
          />
        </span>
      </div>
    </li>
  );
}

function OnlyList({ title, names }: { title: string; names: string[] }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="label">
        {title} ({names.length})
      </p>
      <p className="font-mono text-xs leading-relaxed text-muted">
        {names.length ? names.join(" · ") : "—"}
      </p>
    </div>
  );
}
