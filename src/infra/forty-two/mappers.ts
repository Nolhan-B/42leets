import type { Evaluation } from "@/domain/stats/evaluations";
import {
  bestAttempts,
  type Coalition,
  type ProjectAttempt,
  type Student,
} from "@/domain/student/student";

/** Id du 42cursus dans l'API (les piscines et anciens cursus sont ignorés). */
export const MAIN_CURSUS_ID = 21;

// L'API renvoie du JSON non typé : ces helpers lisent un champ en tolérant
// son absence plutôt que de faire confiance à la forme de la réponse.
type Json = Record<string, unknown>;

function isJson(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function obj(value: unknown): Json {
  return isJson(value) ? value : {};
}

function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function str(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/** Traduit la réponse de GET /v2/me (ou /v2/users/:id) en profil étudiant. */
export function mapStudent(raw: unknown): Student {
  const data = obj(raw);
  const id = num(data.id);
  const login = str(data.login);
  if (id === null || login === null) {
    throw new Error("Réponse /v2/me inattendue : id ou login absent");
  }

  const cursus = arr(data.cursus_users)
    .map(obj)
    .find((c) => num(c.cursus_id) === MAIN_CURSUS_ID);

  const campusUsers = arr(data.campus_users).map(obj);
  const primaryCampusId =
    num(campusUsers.find((c) => c.is_primary === true)?.campus_id) ??
    num(campusUsers[0]?.campus_id);
  const campuses = arr(data.campus).map(obj);
  const campus =
    campuses.find((c) => num(c.id) === primaryCampusId) ?? campuses[0];

  const image = obj(data.image);

  return {
    id,
    login,
    displayName: str(data.displayname) ?? str(data.usual_full_name) ?? login,
    imageUrl:
      str(obj(image.versions).medium) ?? str(image.link) ?? null,
    campus:
      campus && num(campus.id) !== null
        ? { id: num(campus.id)!, name: str(campus.name) ?? "" }
        : null,
    level: num(cursus?.level) ?? 0,
    blackholedAt: str(cursus?.blackholed_at),
    cursusBeganAt: str(cursus?.begin_at),
    correctionPoints: num(data.correction_point) ?? 0,
    wallet: num(data.wallet) ?? 0,
    skills: arr(cursus?.skills)
      .map(obj)
      .flatMap((s) => {
        const name = str(s.name);
        const level = num(s.level);
        return name !== null && level !== null ? [{ name, level }] : [];
      }),
    projects: bestAttempts(
      arr(data.projects_users).map(obj).flatMap(mapAttempt),
    ),
  };
}

function mapAttempt(raw: Json): ProjectAttempt[] {
  const cursusIds = arr(raw.cursus_ids);
  if (!cursusIds.includes(MAIN_CURSUS_ID)) return [];
  const project = obj(raw.project);
  const projectId = num(project.id);
  if (projectId === null) return [];
  return [
    {
      projectId,
      name: str(project.name) ?? `Projet ${projectId}`,
      parentId: num(project.parent_id),
      status: str(raw.status) ?? "unknown",
      finalMark: num(raw.final_mark),
      validated: raw["validated?"] === true,
      markedAt: str(raw.marked_at),
      startedAt: str(raw.created_at),
      retries: Math.max(0, num(raw.occurrence) ?? 0),
    },
  ];
}

/** Événements comptés pour le RNCP : hors événements externes et associatifs. */
export function countRncpEvents(rawEvents: unknown[]): number {
  return rawEvents
    .map(obj)
    .filter((e) => e.kind !== "extern" && e.kind !== "association").length;
}

/**
 * GET /v2/users/:id/locations_stats renvoie { "2026-12-01": "05:23:11.000000" }.
 * On convertit en secondes par jour et on ignore les valeurs illisibles.
 */
export function mapLocationStats(raw: unknown): Record<string, number> {
  const result: Record<string, number> = {};
  for (const [day, value] of Object.entries(obj(raw))) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || typeof value !== "string") continue;
    const match = /^(\d+):(\d{2}):(\d{2})(?:\.\d+)?$/.exec(value);
    if (!match) continue;
    const [, h, m, s] = match;
    result[day] = Number(h) * 3600 + Number(m) * 60 + Number(s);
  }
  return result;
}

/** Une évaluation (scale_team) de l'API. */
// L'intra masque parfois l'identité (« invisible ») : seul un objet porte un login.
function loginOf(value: unknown): string | null {
  return str(obj(value).login);
}

export function mapEvaluation(raw: unknown): Evaluation {
  const data = obj(raw);
  return {
    finalMark: num(data.final_mark),
    beginAt: str(data.begin_at),
    flag: str(obj(data.flag).name),
    filledAt: str(data.filled_at),
    corrector: loginOf(data.corrector),
    correcteds: arr(data.correcteds).flatMap((c) => {
      const login = loginOf(c);
      return login === null ? [] : [login];
    }),
  };
}

/** Première coalition de GET /v2/users/:id/coalitions (celle du 42cursus). */
export function mapCoalition(raw: unknown): Coalition | null {
  const first = arr(raw).map(obj)[0];
  const name = str(first?.name);
  if (!first || name === null) return null;
  return { name, color: str(first.color), imageUrl: str(first.image_url) };
}
