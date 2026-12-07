import type { Metadata } from "next";
import { Suspense } from "react";
import { summarizeEvaluations } from "@/domain/stats/evaluations";
import { toDay } from "@/domain/stats/dates";
import { summarizeLogtime } from "@/domain/stats/logtime";
import { rebuildXpHistory } from "@/domain/stats/xp-history";
import { daysUntilBlackhole } from "@/domain/student/student";
import { LevelTable } from "@/domain/xp/level-table";
import { getLevelThresholds, getXpProjects } from "@/infra/catalog/static-catalog";
import { MIN_VALIDATED_MARK } from "@/infra/forty-two/gateway";
import { profileForPage } from "@/server/profile";
import { requireUser } from "@/server/session";
import {
  formatDate,
  formatDecimal,
  formatDuration,
  formatLevel,
  formatXp,
} from "../_components/format";
import { LevelHistoryChart } from "../_components/level-history-chart";
import { WeeklyLogtimeChart } from "../_components/weekly-logtime-chart";
import { refreshProfile } from "./actions";
import { RankCell } from "./rank-cell";

export const metadata: Metadata = { title: "Mes stats · 42leets" };

const BLACKHOLE_WARNING_DAYS = 14;

export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 py-12">
      <Suspense fallback={<p className="opacity-60">Chargement de tes stats…</p>}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

async function Dashboard() {
  const session = await requireUser("/dashboard");
  const profile = await profileForPage(session, "/dashboard");
  const { student, coalition } = profile;
  const now = new Date();

  const table = new LevelTable(getLevelThresholds());
  const xpByProject = new Map(getXpProjects().map((p) => [p.id, p.difficulty]));
  const logtime = summarizeLogtime(profile.logtime, toDay(now));
  const evaluations = summarizeEvaluations(profile.evaluations, now);
  const history = rebuildXpHistory(student.projects, xpByProject, table);
  const blackholeDays = daysUntilBlackhole(student, now);
  const validated = student.projects
    .filter((p) => p.validated && p.markedAt !== null)
    .sort((a, b) => Date.parse(b.markedAt!) - Date.parse(a.markedAt!));
  const inProgress = student.projects.filter(
    (p) => !p.validated && p.status === "in_progress",
  );

  return (
    <>
      <header className="flex flex-wrap items-center gap-4">
        {student.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- avatar hébergé par l'intra
          <img
            src={student.imageUrl}
            alt=""
            width={64}
            height={64}
            className="h-16 w-16 rounded-full object-cover"
          />
        )}
        <div className="flex flex-1 flex-col">
          <h1 className="text-3xl font-bold">{student.login}</h1>
          <p className="opacity-70">
            {student.displayName}
            {student.campus && ` · ${student.campus.name}`}
            {coalition && ` · ${coalition.name}`}
          </p>
        </div>
        <form action={refreshProfile} className="flex flex-col items-end gap-1">
          <button
            type="submit"
            className="rounded-lg border border-foreground/15 px-3 py-2 text-sm hover:bg-foreground/5"
          >
            Rafraîchir
          </button>
          <span className="text-xs opacity-60">
            Données du {new Date(profile.fetchedAt).toLocaleString("fr-FR")}
          </span>
        </form>
      </header>

      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Tile label="Niveau" value={formatLevel(student.level)} />
        <Tile
          label="Blackhole"
          value={
            blackholeDays === null
              ? "Aucun"
              : blackholeDays < 0
                ? "Dépassé"
                : `${blackholeDays} j`
          }
          hint={
            blackholeDays !== null && blackholeDays >= 0 && blackholeDays <= BLACKHOLE_WARNING_DAYS
              ? "⚠ Moins de deux semaines"
              : student.blackholedAt
                ? formatDate(student.blackholedAt)
                : undefined
          }
        />
        <Tile label="Points de correction" value={String(student.correctionPoints)} />
        <Tile label="Wallet" value={`${student.wallet} ₳`} />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Présence au campus</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Tile label="7 derniers jours" value={formatDuration(logtime.last7DaysSeconds)} />
          <Tile label="30 derniers jours" value={formatDuration(logtime.last30DaysSeconds)} />
          <Tile label="Ce mois-ci" value={formatDuration(logtime.currentMonthSeconds)} />
          <Tile
            label="Série en cours"
            value={`${logtime.currentStreakDays} j`}
            hint={
              logtime.bestDay
                ? `Record : ${formatDuration(logtime.bestDay.seconds)} le ${formatDate(logtime.bestDay.day)}`
                : undefined
            }
          />
        </div>
        <WeeklyLogtimeChart weeks={logtime.weekly} />
        <p className="text-sm opacity-60">
          Total depuis le début du cursus : {formatDuration(logtime.totalSeconds)} sur{" "}
          {logtime.activeDays} jours de présence.
        </p>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Évaluations</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Tile label="Faites" value={formatXp(evaluations.givenTotal)} />
          <Tile label="Reçues" value={formatXp(evaluations.receivedTotal)} />
          <Tile
            label="Faites pour une reçue"
            value={
              evaluations.givenPerReceived === null
                ? "—"
                : formatDecimal(evaluations.givenPerReceived)
            }
          />
          <Tile
            label="Note moyenne donnée"
            value={
              evaluations.averageMarkGiven === null
                ? "—"
                : formatDecimal(evaluations.averageMarkGiven)
            }
            hint={`Sur tes ${evaluations.sampleSize} dernières · ${evaluations.givenLast30Days} sur 30 jours · ${evaluations.outstandingGiven} « outstanding »`}
          />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Progression du niveau</h2>
        <LevelHistoryChart points={history} />
        <p className="text-sm opacity-60">
          Courbe reconstituée à partir des dates de correction et de l&apos;XP des
          projets, sans bonus coalition : elle peut s&apos;écarter un peu de ton
          niveau réel ({formatLevel(student.level)}).
        </p>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Projets validés ({validated.length})</h2>
        {inProgress.length > 0 && (
          <p className="text-sm opacity-70">
            En cours : {inProgress.map((p) => p.name).join(", ")}
          </p>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="opacity-60">
              <tr>
                <th className="py-2 pr-4 font-normal">Projet</th>
                <th className="py-2 pr-4 font-normal">Note</th>
                <th className="py-2 pr-4 font-normal">Validé le</th>
                <th className="py-2 font-normal">Ordre de validation</th>
              </tr>
            </thead>
            <tbody>
              {validated.map((p) => (
                <tr key={p.projectId} className="border-t border-foreground/10 align-top">
                  <td className="py-2 pr-4 font-medium">{p.name}</td>
                  <td className="py-2 pr-4 tabular-nums">{p.finalMark ?? "—"}</td>
                  <td className="py-2 pr-4">{formatDate(p.markedAt!)}</td>
                  <td className="py-2">
                    <RankCell projectId={p.projectId} projectName={p.name} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm opacity-60">
          Le rang est approximatif : il compte les étudiants corrigés avec au moins{" "}
          {MIN_VALIDATED_MARK} avant ta date de dernière correction. Une repasse ou une correction
          modifiée décale cette date.
        </p>
      </section>
    </>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-foreground/15 p-4">
      <span className="text-sm opacity-70">{label}</span>
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
      {hint && <span className="text-xs opacity-60">{hint}</span>}
    </div>
  );
}
