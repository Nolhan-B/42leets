import type { Evaluation } from "@/domain/stats/evaluations";
import type { DailyLogtime } from "@/domain/stats/logtime";
import type { Coalition, Student } from "@/domain/student/student";

/** Ce dont l'application a besoin de l'API 42, avec le token de l'étudiant. */
export interface FortyTwoGateway {
  getMe(): Promise<Student>;
  /** Un autre étudiant par son login ; null s'il n'existe pas. */
  getUser(login: string): Promise<Student | null>;
  getCoalition(userId: number): Promise<Coalition | null>;
  getDailyLogtime(userId: number, since: string | null): Promise<DailyLogtime>;
  countRncpEvents(userId: number): Promise<number>;
  countEvaluationsGiven(userId: number): Promise<number>;
  countEvaluationsReceived(userId: number): Promise<number>;
  getRecentEvaluationsGiven(userId: number, limit: number): Promise<Evaluation[]>;
  getRecentEvaluationsReceived(userId: number, limit: number): Promise<Evaluation[]>;
}

/** Stockage clé-valeur partagé entre les requêtes (Redis en production). */
export interface Cache {
  get<T>(key: string): Promise<T | null>;
  /** Sans `ttlSeconds`, la valeur n'expire pas. */
  set<T>(key: string, value: T, ttlSeconds?: number): Promise<void>;
  delete(key: string): Promise<void>;
}
