"use client";

import { useState } from "react";
import {
  CUSTOM_EXPERIENCE_MAX,
  CUSTOM_NAME_MAX_LENGTH,
  isValidCustomName,
} from "@/domain/xp/custom-project";
import { MAX_GRADE, MIN_GRADE } from "@/domain/xp/project-experience";
import type { SimulationStep } from "@/domain/xp/simulation";
import type { StoredPlanEntry } from "@/infra/plan-storage";
import { formatLevel, formatXp } from "../_components/format";

interface PlanRowProps {
  entry: StoredPlanEntry;
  step: SimulationStep;
  isFirst: boolean;
  isLast: boolean;
  onChange: (entry: StoredPlanEntry) => void;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function PlanRow({
  entry,
  step,
  isFirst,
  isLast,
  onChange,
  onMove,
  onRemove,
}: PlanRowProps) {
  const { name, difficulty } = step.project;

  return (
    <tr className="border-t border-foreground/10">
      <td className="py-2 pr-4 font-medium">
        {entry.kind === "custom" ? (
          <span className="flex items-center gap-2">
            <EditableName
              name={entry.name}
              onCommit={(value) => onChange({ ...entry, name: value })}
            />
            <span className="rounded bg-foreground/10 px-1.5 py-0.5 text-xs font-normal">
              perso
            </span>
          </span>
        ) : (
          name
        )}
      </td>
      <td className="py-2 pr-4">
        {entry.kind === "custom" ? (
          <NumberInput
            label={`XP de ${name}`}
            value={entry.experience}
            min={0}
            max={CUSTOM_EXPERIENCE_MAX}
            onChange={(experience) => onChange({ ...entry, experience })}
            className="w-28"
          />
        ) : (
          formatXp(difficulty)
        )}
      </td>
      <td className="py-2 pr-4">
        <NumberInput
          label={`Note pour ${name}`}
          value={entry.grade}
          min={MIN_GRADE}
          max={MAX_GRADE}
          onChange={(grade) => onChange({ ...entry, grade })}
          className="w-20"
        />
      </td>
      <td className="py-2 pr-4">
        <input
          type="checkbox"
          aria-label={`Bonus coalition pour ${name}`}
          checked={entry.coalitionBonus}
          onChange={(e) => onChange({ ...entry, coalitionBonus: e.target.checked })}
        />
      </td>
      <td className="py-2 pr-4">+{formatXp(step.experienceGained)}</td>
      <td className="py-2 pr-4 font-semibold">{formatLevel(step.levelAfter)}</td>
      <td className="flex gap-1 py-2">
        <IconButton label={`Monter ${name}`} disabled={isFirst} onClick={() => onMove(-1)}>
          ↑
        </IconButton>
        <IconButton label={`Descendre ${name}`} disabled={isLast} onClick={() => onMove(1)}>
          ↓
        </IconButton>
        <IconButton label={`Retirer ${name}`} onClick={onRemove}>
          ✕
        </IconButton>
      </td>
    </tr>
  );
}

/** Entier borné : les valeurs hors limites sont ramenées dans l'intervalle. */
function NumberInput({
  label,
  value,
  min,
  max,
  onChange,
  className,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  className: string;
}) {
  return (
    <input
      type="number"
      aria-label={label}
      min={min}
      max={max}
      value={value}
      onChange={(e) => {
        const parsed = Number(e.target.value);
        if (Number.isFinite(parsed)) {
          onChange(clamp(Math.round(parsed), min, max));
        }
      }}
      className={`${className} rounded border border-foreground/15 bg-transparent px-2 py-1`}
    />
  );
}

/**
 * Le nom n'est enregistré qu'à la sortie du champ et s'il est valide :
 * un nom vide rendrait l'entrée invalide et elle disparaîtrait au rechargement.
 */
function EditableName({
  name,
  onCommit,
}: {
  name: string;
  onCommit: (name: string) => void;
}) {
  const [draft, setDraft] = useState(name);

  const commit = () => {
    if (isValidCustomName(draft)) {
      onCommit(draft.trim());
    } else {
      setDraft(name);
    }
  };

  return (
    <input
      type="text"
      aria-label="Nom du projet perso"
      maxLength={CUSTOM_NAME_MAX_LENGTH}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      className="w-40 rounded border border-transparent bg-transparent px-1 py-1 hover:border-foreground/15 focus:border-foreground/40"
    />
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="rounded px-2 py-1 hover:bg-foreground/10 disabled:opacity-30"
    >
      {children}
    </button>
  );
}
