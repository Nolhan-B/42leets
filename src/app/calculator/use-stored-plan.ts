"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  EMPTY_PLAN,
  PLAN_STORAGE_KEY,
  parseStoredPlan,
  serializePlan,
  type StoredPlan,
} from "@/infra/plan-storage";

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedPlan: StoredPlan = EMPTY_PLAN;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Synchronise les onglets ouverts en parallèle.
  const onStorage = (event: StorageEvent) => {
    if (event.key === PLAN_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

// useSyncExternalStore exige un snapshot stable : on ne re-parse que si
// la chaîne stockée a changé.
function getSnapshot(): StoredPlan {
  const raw = window.localStorage.getItem(PLAN_STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedPlan = parseStoredPlan(raw);
  }
  return cachedPlan;
}

function getServerSnapshot(): StoredPlan {
  return EMPTY_PLAN;
}

/** Plan du calculateur, persisté dans le localStorage du navigateur. */
export function useStoredPlan(): [StoredPlan, (plan: StoredPlan) => void] {
  const plan = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const setPlan = useCallback((next: StoredPlan) => {
    window.localStorage.setItem(PLAN_STORAGE_KEY, serializePlan(next));
    listeners.forEach((listener) => listener());
  }, []);
  return [plan, setPlan];
}
