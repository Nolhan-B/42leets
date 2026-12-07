import type { Evaluation } from "@/domain/stats/evaluations";
import type { DailyLogtime } from "@/domain/stats/logtime";
import type { Coalition, Student } from "@/domain/student/student";
import type { FortyTwoGateway } from "./ports";

/** Gateway en mémoire : réponses fixées par le test, appels comptés et enregistrés. */
export class FakeGateway implements FortyTwoGateway {
  readonly calls: { method: string; args: unknown[] }[] = [];

  me: Student;
  coalition: Coalition | null = null;
  logtime: DailyLogtime = {};
  rncpEvents = 0;
  evaluationsGiven = 0;
  evaluationsReceived = 0;
  recentGiven: Evaluation[] = [];
  recentReceived: Evaluation[] = [];
  /** Autres étudiants connus, par login. */
  users = new Map<string, Student>();
  /** Méthodes qui doivent échouer (pour tester les données facultatives). */
  failing = new Set<string>();

  constructor(me: Student) {
    this.me = me;
  }

  count(method?: string): number {
    return method ? this.calls.filter((c) => c.method === method).length : this.calls.length;
  }

  private record<T>(method: string, args: unknown[], value: T): Promise<T> {
    this.calls.push({ method, args });
    if (this.failing.has(method)) return Promise.reject(new Error(`${method} en échec`));
    return Promise.resolve(value);
  }

  getMe() {
    return this.record("getMe", [], this.me);
  }
  getUser(login: string) {
    return this.record("getUser", [login], this.users.get(login) ?? null);
  }
  getCoalition(userId: number) {
    return this.record("getCoalition", [userId], this.coalition);
  }
  getDailyLogtime(userId: number, since: string | null) {
    return this.record("getDailyLogtime", [userId, since], this.logtime);
  }
  countRncpEvents(userId: number) {
    return this.record("countRncpEvents", [userId], this.rncpEvents);
  }
  countEvaluationsGiven(userId: number) {
    return this.record("countEvaluationsGiven", [userId], this.evaluationsGiven);
  }
  countEvaluationsReceived(userId: number) {
    return this.record("countEvaluationsReceived", [userId], this.evaluationsReceived);
  }
  getRecentEvaluationsGiven(userId: number, limit: number) {
    return this.record("getRecentEvaluationsGiven", [userId, limit], this.recentGiven);
  }
  getRecentEvaluationsReceived(userId: number, limit: number) {
    return this.record("getRecentEvaluationsReceived", [userId, limit], this.recentReceived);
  }
}

export function makeStudent(overrides: Partial<Student> = {}): Student {
  return {
    id: 42,
    login: "jdupont",
    displayName: "Jean Dupont",
    imageUrl: null,
    campus: { id: 12, name: "Lyon" },
    level: 5,
    blackholedAt: null,
    cursusBeganAt: "2025-09-15T08:00:00.000Z",
    correctionPoints: 3,
    wallet: 10,
    skills: [],
    projects: [],
    ...overrides,
  };
}
