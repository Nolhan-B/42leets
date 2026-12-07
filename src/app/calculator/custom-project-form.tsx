"use client";

import { useState } from "react";
import {
  CUSTOM_EXPERIENCE_MAX,
  CUSTOM_NAME_MAX_LENGTH,
  isValidCustomExperience,
  isValidCustomName,
} from "@/domain/xp/custom-project";

interface CustomProjectFormProps {
  onAdd: (name: string, experience: number) => void;
}

/** Ajout d'un projet absent du catalogue : nom + XP saisis à la main. */
export function CustomProjectForm({ onAdd }: CustomProjectFormProps) {
  const [name, setName] = useState("");
  const [experience, setExperience] = useState("");

  const experienceValue = Number(experience);
  const isValid =
    isValidCustomName(name) &&
    experience.trim() !== "" &&
    isValidCustomExperience(experienceValue);

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!isValid) return;
        onAdd(name.trim(), experienceValue);
        setName("");
        setExperience("");
      }}
    >
      <span className="label">(02) Projet hors liste (stage, autre cursus…)</span>
      <div className="flex flex-wrap items-end gap-4">
        <input
          type="text"
          aria-label="Nom du projet perso"
          placeholder="Nom du projet"
          maxLength={CUSTOM_NAME_MAX_LENGTH}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="field min-w-48 flex-1 py-2 font-mono text-sm placeholder:text-muted/60"
        />
        <input
          type="number"
          aria-label="XP du projet perso"
          placeholder="XP"
          min={0}
          max={CUSTOM_EXPERIENCE_MAX}
          value={experience}
          onChange={(e) => setExperience(e.target.value)}
          className="field w-32 py-2 font-mono text-sm tabular-nums placeholder:text-muted/60"
        />
        <button
          type="submit"
          disabled={!isValid}
          className="label bg-ink px-4 py-2.5 text-paper transition-colors enabled:hover:grain-bg enabled:hover:text-on-grain disabled:opacity-30"
        >
          Ajouter +
        </button>
      </div>
    </form>
  );
}
