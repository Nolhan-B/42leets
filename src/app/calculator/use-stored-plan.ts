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
function readRaw(): string | null {
  try {
    return window.localStorage.getItem(PLAN_STORAGE_KEY);
  } catch {
    return cachedRaw ?? null; // stockage indisponible : on garde le dernier plan connu
  }
}

function getSnapshot(): StoredPlan {
  const raw = readRaw();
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
    const raw = serializePlan(next);
    try {
      window.localStorage.setItem(PLAN_STORAGE_KEY, raw);
    } catch {
      // Quota plein ou navigation privée stricte : le plan vit en mémoire.
      cachedRaw = raw;
      cachedPlan = next;
    }
    listeners.forEach((listener) => listener());
  }, []);
  return [plan, setPlan];
}
