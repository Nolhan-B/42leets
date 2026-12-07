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
      <span className="text-sm opacity-70">Ajouter un projet perso</span>
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          aria-label="Nom du projet perso"
          placeholder="Nom (stage, projet hors liste…)"
          maxLength={CUSTOM_NAME_MAX_LENGTH}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-w-48 flex-1 rounded-lg border border-foreground/15 bg-transparent px-4 py-2 outline-none focus:border-foreground/40"
        />
        <input
          type="number"
          aria-label="XP du projet perso"
          placeholder="XP"
          min={0}
          max={CUSTOM_EXPERIENCE_MAX}
          value={experience}
          onChange={(e) => setExperience(e.target.value)}
          className="w-32 rounded-lg border border-foreground/15 bg-transparent px-4 py-2 outline-none focus:border-foreground/40"
        />
        <button
          type="submit"
          disabled={!isValid}
          className="rounded-lg bg-foreground px-4 py-2 font-medium text-background hover:opacity-90 disabled:opacity-30"
        >
          Ajouter
        </button>
      </div>
    </form>
  );
}
