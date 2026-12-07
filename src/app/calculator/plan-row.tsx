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
    <tr className="border-b border-rule">
      <td className="py-2.5 pr-4 font-mono text-sm">
        {entry.kind === "custom" ? (
          <span className="flex items-center gap-2">
            <EditableName
              name={entry.name}
              onCommit={(value) => onChange({ ...entry, name: value })}
            />
            <span className="label grain-bg px-1.5 py-0.5 text-on-grain">perso</span>
          </span>
        ) : (
          name
        )}
      </td>
      <td className="py-2.5 pr-4 font-mono text-sm tabular-nums">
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
      <td className="py-2.5 pr-4 font-mono text-sm tabular-nums">
        <NumberInput
          label={`Note pour ${name}`}
          value={entry.grade}
          min={MIN_GRADE}
          max={MAX_GRADE}
          onChange={(grade) => onChange({ ...entry, grade })}
          className="w-20"
        />
      </td>
      <td className="py-2.5 pr-4 font-mono text-sm tabular-nums">
        <input
          type="checkbox"
          className="h-4 w-4 accent-[var(--g3)]"
          aria-label={`Bonus coalition pour ${name}`}
          checked={entry.coalitionBonus}
          onChange={(e) => onChange({ ...entry, coalitionBonus: e.target.checked })}
        />
      </td>
      <td className="py-2.5 pr-4 font-mono text-sm tabular-nums">+{formatXp(step.experienceGained)}</td>
      <td className="py-2.5 pr-4 font-display text-2xl tabular-nums">{formatLevel(step.levelAfter)}</td>
      <td className="flex gap-1 py-2.5">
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
      className={`${className} field py-1 font-mono text-sm tabular-nums`}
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
      className="field w-40 py-1 font-mono text-sm"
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
      className="px-2 py-1 font-mono text-sm enabled:hover:grain-bg enabled:hover:text-on-grain disabled:opacity-30"
    >
      {children}
    </button>
  );
}
