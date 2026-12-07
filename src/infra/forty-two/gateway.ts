import type { FortyTwoGateway } from "@/application/ports";
import type { Evaluation } from "@/domain/stats/evaluations";
import type { DailyLogtime } from "@/domain/stats/logtime";
import type { Coalition, Student } from "@/domain/student/student";
import { FortyTwoApiError, type FortyTwoApiClient, type Query } from "./api-client";
import {
  countRncpEvents,
  mapCoalition,
  mapEvaluation,
  mapLocationStats,
  mapStudent,
} from "./mappers";

export class FortyTwoApiGateway implements FortyTwoGateway {
  constructor(private readonly client: FortyTwoApiClient) {}

  async getMe(): Promise<Student> {
    return mapStudent(await this.client.get("/v2/me"));
  }

  async getUser(login: string): Promise<Student | null> {
    try {
      return mapStudent(await this.client.get(`/v2/users/${encodeURIComponent(login)}`));
    } catch (error) {
      if (error instanceof FortyTwoApiError && error.status === 404) return null;
      throw error;
    }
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

  getRecentEvaluationsGiven(userId: number, limit: number): Promise<Evaluation[]> {
    return this.recentEvaluations(`/v2/users/${userId}/scale_teams/as_corrector`, limit);
  }

  getRecentEvaluationsReceived(userId: number, limit: number): Promise<Evaluation[]> {
    return this.recentEvaluations(`/v2/users/${userId}/scale_teams/as_corrected`, limit);
  }

  private async recentEvaluations(path: string, limit: number): Promise<Evaluation[]> {
    const raw = await this.client.get<unknown[]>(path, { "page[size]": limit, sort: "-begin_at" });
    return Array.isArray(raw) ? raw.map(mapEvaluation) : [];
  }
}
