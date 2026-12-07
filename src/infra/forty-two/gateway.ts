import type { FortyTwoGateway, ValidationCountFilter } from "@/application/ports";
import type { Evaluation } from "@/domain/stats/evaluations";
import type { DailyLogtime } from "@/domain/stats/logtime";
import type { Coalition, Student } from "@/domain/student/student";
import type { FortyTwoApiClient, Query } from "./api-client";
import {
  countRncpEvents,
  mapCoalition,
  mapEvaluation,
  mapLocationStats,
  mapStudent,
} from "./mappers";

/**
 * Note minimale retenue comme « validé » pour compter les validations d'un
 * projet. L'API filtre sur `marked` (corrigé, réussi ou non) mais pas sur la
 * validation : on approxime avec la note. À ajuster si l'API le permet.
 */
export const MIN_VALIDATED_MARK = 50;
const EPOCH = "2000-01-01T00:00:00.000Z";

/** Paramètres de GET /v2/projects/:id/projects_users pour compter les validations. */
export function validationCountQuery(filter: ValidationCountFilter): Query {
  const query: Query = {
    "filter[marked]": "true",
    "range[final_mark]": `${MIN_VALIDATED_MARK},125`,
  };
  if (filter.campusId !== undefined) {
    query["filter[campus]"] = filter.campusId;
  }
  if (filter.before !== undefined) {
    // Les bornes de range sont incluses : on s'arrête une seconde avant.
    const end = new Date(Date.parse(filter.before) - 1000).toISOString();
    query["range[marked_at]"] = `${EPOCH},${end}`;
  }
  return query;
}

export class FortyTwoApiGateway implements FortyTwoGateway {
  constructor(private readonly client: FortyTwoApiClient) {}

  async getMe(): Promise<Student> {
    return mapStudent(await this.client.get("/v2/me"));
  }

  async getCoalition(userId: number): Promise<Coalition | null> {
    return mapCoalition(await this.client.get(`/v2/users/${userId}/coalitions`));
  }

  async getDailyLogtime(userId: number, since: string | null): Promise<DailyLogtime> {
    const query: Query = since ? { begin_at: since.slice(0, 10) } : {};
    return mapLocationStats(
      await this.client.get(`/v2/users/${userId}/locations_stats`, query),
    );
  }

  async countRncpEvents(userId: number): Promise<number> {
    return countRncpEvents(await this.client.getAll(`/v2/users/${userId}/events`));
  }

  countEvaluationsGiven(userId: number): Promise<number> {
    return this.client.count(`/v2/users/${userId}/scale_teams/as_corrector`);
  }

  countEvaluationsReceived(userId: number): Promise<number> {
    return this.client.count(`/v2/users/${userId}/scale_teams/as_corrected`);
  }

  async getRecentEvaluationsGiven(userId: number, limit: number): Promise<Evaluation[]> {
    const raw = await this.client.get<unknown[]>(
      `/v2/users/${userId}/scale_teams/as_corrector`,
      { "page[size]": limit, sort: "-begin_at" },
    );
    return Array.isArray(raw) ? raw.map(mapEvaluation) : [];
  }

  countValidations(projectId: number, filter: ValidationCountFilter): Promise<number> {
    return this.client.count(
      `/v2/projects/${projectId}/projects_users`,
      validationCountQuery(filter),
    );
  }
}
