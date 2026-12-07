import type { Profile } from "@/application/load-profile";
import { toDay } from "@/domain/stats/dates";
import { summarizeEvaluations } from "@/domain/stats/evaluations";
import { logtimeHeatmap, summarizeLogtime } from "@/domain/stats/logtime";
import { projectSpeeds } from "@/domain/stats/project-speed";
import { rebuildXpHistory } from "@/domain/stats/xp-history";
import { daysUntilBlackhole } from "@/domain/student/student";
import { LevelTable } from "@/domain/xp/level-table";
import {
  getAverageDurations,
  getLevelThresholds,
  getXpProjects,
} from "@/infra/catalog/static-catalog";
import {
  formatDate,
  formatDecimal,
  formatDuration,
  formatLevel,
  formatXp,
} from "../_components/format";
import { LevelHistoryChart } from "../_components/level-history-chart";
import { LogtimeHeatmap } from "../_components/logtime-heatmap";
import { SectionTitle, Stat, StatGrid } from "../_components/ui";
import { refreshProfile } from "./actions";
import { SpeedTable } from "./speed-table";

const BLACKHOLE_WARNING_DAYS = 14;

/**
 * Affichage des stats à partir d'un profil déjà chargé : aucune requête ici,
 * ce qui permet de le rendre avec des données de démonstration.
 */
export function DashboardView({ profile, now }: { profile: Profile; now: Date }) {
  const { student, coalition } = profile;
  const today = toDay(now);

  const table = new LevelTable(getLevelThresholds());
  const xpByProject = new Map(getXpProjects().map((p) => [p.id, p.difficulty]));
  const logtime = summarizeLogtime(profile.logtime, today);
  const heatmap = logtimeHeatmap(profile.logtime, today);
  const evaluations = summarizeEvaluations(profile.evaluations, now);
  const history = rebuildXpHistory(student.projects, xpByProject, table);
  const speed = projectSpeeds(
    student.projects,
    new Map(Object.entries(getAverageDurations()).map(([id, s]) => [Number(id), s])),
  );
  const blackholeDays = daysUntilBlackhole(student, now);
  const validated = student.projects
    .filter((p) => p.validated && p.markedAt !== null)
    .sort((a, b) => Date.parse(b.markedAt!) - Date.parse(a.markedAt!));
  const inProgress = student.projects.filter((p) => !p.validated && p.status === "in_progress");

  return (
    <>
      <header className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-end gap-5">
            {student.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- avatar hébergé par l'intra
              <img
                src={student.imageUrl}
                alt=""
                width={112}
                height={112}
                className="h-20 w-20 shrink-0 border border-ink object-cover object-[50%_20%] md:h-28 md:w-28"
              />
            )}
            <div className="flex flex-col gap-2">
              <p className="label">
                {[student.campus?.name, coalition?.name, student.displayName]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <h1 className="font-display text-[16vw] md:text-[8.5rem]">{student.login}</h1>
            </div>
          </div>
          <form action={refreshProfile} className="flex flex-col items-start gap-2 md:items-end">
            <button
              type="submit"
              className="label border border-ink px-4 py-2.5 transition-colors hover:border-transparent hover:grain-bg hover:text-on-grain"
            >
              Rafraîchir ↻
            </button>
            <span className="font-mono text-[11px] text-muted">
              Données du {new Date(profile.fetchedAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}
            </span>
          </form>
        </div>

        <StatGrid>
          <Stat label="Niveau" value={formatLevel(student.level)} />
          <Stat
            label="Blackhole"
            value={
              blackholeDays === null ? "—" : blackholeDays < 0 ? "Dépassé" : `${blackholeDays} j`
            }
            hint={
              blackholeDays !== null && blackholeDays >= 0 && blackholeDays <= BLACKHOLE_WARNING_DAYS
                ? "⚠ moins de deux semaines"
                : student.blackholedAt
                  ? formatDate(student.blackholedAt)
                  : "aucun"
            }
          />
          <Stat label="Points de correction" value={String(student.correctionPoints)} />
          <Stat label="Wallet" value={`${student.wallet} ₳`} />
        </StatGrid>
      </header>

      <section className="flex flex-col gap-8">
        <SectionTitle index={1} label="Logtime" title="Présence" accent="campus" />
        <StatGrid>
          <Stat label="7 derniers jours" value={formatDuration(logtime.last7DaysSeconds)} />
          <Stat label="30 derniers jours" value={formatDuration(logtime.last30DaysSeconds)} />
          <Stat label="Ce mois-ci" value={formatDuration(logtime.currentMonthSeconds)} />
          <Stat
            label="Série en cours"
            value={`${logtime.currentStreakDays} j`}
            hint={
              logtime.bestDay
                ? `record ${formatDuration(logtime.bestDay.seconds)} le ${formatDate(logtime.bestDay.day)}`
                : undefined
            }
          />
        </StatGrid>
        <LogtimeHeatmap weeks={heatmap} />
        <p className="font-mono text-xs text-muted">
          {formatDuration(logtime.totalSeconds)} au total sur {logtime.activeDays} jours de présence
          depuis le début du cursus.
        </p>
      </section>

      <section className="flex flex-col gap-8">
        <SectionTitle index={2} label="Scale teams" title="Évaluations" />
        <StatGrid>
          <Stat label="Faites" value={formatXp(evaluations.givenTotal)} />
          <Stat label="Reçues" value={formatXp(evaluations.receivedTotal)} />
          <Stat
            label="Faites / reçue"
            value={evaluations.givenPerReceived === null ? "—" : formatDecimal(evaluations.givenPerReceived)}
          />
          <Stat
            label="Note moyenne donnée"
            value={evaluations.averageMarkGiven === null ? "—" : formatDecimal(evaluations.averageMarkGiven)}
            hint={`sur les ${evaluations.sampleSize} dernières · ${evaluations.givenLast30Days} en 30 j · ${evaluations.outstandingGiven} outstanding`}
          />
        </StatGrid>
      </section>

      <section className="flex flex-col gap-8">
        <SectionTitle index={3} label="XP reconstituée" title="Progression" />
        <LevelHistoryChart points={history} />
        <p className="font-mono text-xs text-muted">
          Courbe recalculée à partir des dates de correction et de l&apos;XP des projets, sans
          bonus coalition : elle peut s&apos;écarter un peu de ton niveau réel (
          {formatLevel(student.level)}).
        </p>
      </section>

      <section className="flex flex-col gap-8">
        <SectionTitle index={4} label="Inscription → validation" title="Vitesse" accent="projets" />
        <StatGrid>
          <Stat label="Comparés" value={String(speed.speeds.length)} hint="validés du premier coup" />
          <Stat
            label="Plus rapide que la moyenne"
            value={String(speed.fasterCount)}
            hint={speed.speeds.length ? `sur ${speed.speeds.length}` : undefined}
          />
          <Stat
            label="Rythme médian"
            value={speed.medianRatio === null ? "—" : `×${formatDecimal(speed.medianRatio)}`}
            hint="1 = la moyenne, moins = plus vite"
          />
          <Stat label="Projets repassés" value={String(speed.retried.length)} hint="non comparés" />
        </StatGrid>
        <SpeedTable speeds={speed.speeds} />
        {speed.retried.length > 0 && (
          <p className="font-mono text-xs text-muted">
            Repassés :{" "}
            {speed.retried
              .map((r) => `${r.name} (${r.retries} repasse${r.retries > 1 ? "s" : ""})`)
              .join(", ")}
            . La moyenne ne compte que la dernière tentative : la comparaison serait faussée.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-8">
        <SectionTitle index={5} label={`${validated.length} validés`} title="Projets" />
        {inProgress.length > 0 && (
          <p className="label">
            En cours : <span className="text-grain grain-tight">{inProgress.map((p) => p.name).join(" · ")}</span>
          </p>
        )}
        <ul className="border-b border-ink">
          {validated.map((p) => (
            <li
              key={p.projectId}
              className="grid grid-cols-[1fr_auto] items-baseline gap-4 border-t border-rule py-3 md:grid-cols-[1fr_6rem_10rem]"
            >
              <span className="font-display text-2xl md:text-3xl">{p.name}</span>
              <span className="font-mono text-sm tabular-nums md:text-right">{p.finalMark ?? "—"}</span>
              <span className="col-span-2 font-mono text-xs text-muted md:col-span-1 md:text-right">
                {formatDate(p.markedAt!)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
