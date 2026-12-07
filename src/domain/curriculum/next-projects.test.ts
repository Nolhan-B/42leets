import { describe, expect, it } from "vitest";
import { nextProjects, type Rank } from "./next-projects";

const one = (name: string, ...projectIds: number[]) => ({ options: [{ name, projectIds }] });
const choice = (...options: [string, ...number[]][]) => ({
  options: options.map(([name, ...projectIds]) => ({ name, projectIds })),
});

const ranks: Rank[] = [
  { rank: 0, steps: [one("A", 1)] },
  { rank: 1, steps: [one("B", 10), choice(["C", 20, 21], ["D", 30])] },
  { rank: 2, steps: [one("E", 40)] },
];

const run = (
  validated: number[] = [],
  inProgress: number[] = [],
  input: readonly Rank[] = ranks,
  experienceOf: (id: number) => number = (id) => id * 100,
) => nextProjects(input, new Set(validated), new Set(inProgress), experienceOf);

describe("nextProjects", () => {
  describe("rang en cours", () => {
    it("est le premier rang quand rien n'est validé", () => {
      expect(run().currentRank).toBe(0);
    });

    it("passe au rang suivant quand toutes les étapes du rang sont validées", () => {
      expect(run([1]).currentRank).toBe(1);
    });

    it("reste sur le rang tant qu'une étape n'est pas validée", () => {
      const r = run([1, 10]);
      expect(r.currentRank).toBe(1);
      expect(r.remaining).toHaveLength(1);
    });

    it("est le premier rang non terminé même si un rang plus haut est déjà validé", () => {
      expect(run([40]).currentRank).toBe(0);
    });

    it("trie les rangs par numéro quand l'entrée est désordonnée", () => {
      const shuffled = [ranks[2], ranks[0], ranks[1]];
      expect(run([], [], shuffled).currentRank).toBe(0);
      expect(run([1], [], shuffled).currentRank).toBe(1);
    });

    it("ne modifie pas le tableau de rangs reçu", () => {
      const shuffled = [ranks[2], ranks[0], ranks[1]];
      run([], [], shuffled);
      expect(shuffled.map((r) => r.rank)).toEqual([2, 0, 1]);
    });

    it("vaut null quand tout le tronc commun est terminé", () => {
      expect(run([1, 10, 20, 40])).toEqual({
        currentRank: null,
        remaining: [],
        doneCount: 0,
        stepCount: 0,
      });
    });

    it("vaut null quand la liste de rangs est vide", () => {
      expect(run([1], [], [])).toEqual({
        currentRank: null,
        remaining: [],
        doneCount: 0,
        stepCount: 0,
      });
    });
  });

  describe("validation d'une étape", () => {
    it("est validée par n'importe quelle option d'une étape à choix", () => {
      expect(run([1, 10, 30]).currentRank).toBe(2);
      expect(run([1, 10, 20]).currentRank).toBe(2);
    });

    it("est validée par n'importe quel id équivalent d'une option", () => {
      expect(run([1, 10, 21]).currentRank).toBe(2);
    });

    it("ignore les ids validés qui n'appartiennent à aucune étape", () => {
      expect(run([999]).currentRank).toBe(0);
    });

    it("traite une étape sans option comme non validée", () => {
      const r = run([], [], [{ rank: 0, steps: [{ options: [] }] }]);
      expect(r.currentRank).toBe(0);
      expect(r.stepCount).toBe(1);
      expect(r.remaining).toEqual([{ options: [] }]);
    });
  });

  describe("étapes restantes", () => {
    it("ne liste que les étapes non validées du rang en cours", () => {
      const r = run([1, 10]);
      expect(r.remaining).toHaveLength(1);
      expect(r.remaining[0].options.map((o) => o.name)).toEqual(["C", "D"]);
    });

    it("ne liste rien des rangs suivants", () => {
      const names = run().remaining.flatMap((s) => s.options.map((o) => o.name));
      expect(names).toEqual(["A"]);
    });

    it("conserve toutes les options d'une étape à choix non validée", () => {
      const r = run([1]);
      expect(r.remaining[1].options.map((o) => o.name)).toEqual(["C", "D"]);
    });

    it("conserve l'ordre des étapes", () => {
      const r = run([1]);
      expect(r.remaining.map((s) => s.options[0].name)).toEqual(["B", "C"]);
    });
  });

  describe("compteurs", () => {
    it("compte 0 étape faite au début d'un rang", () => {
      const r = run([1]);
      expect(r.doneCount).toBe(0);
      expect(r.stepCount).toBe(2);
    });

    it("compte les étapes validées du rang en cours", () => {
      const r = run([1, 10]);
      expect(r.doneCount).toBe(1);
      expect(r.stepCount).toBe(2);
    });

    it("ne compte pas les étapes des autres rangs", () => {
      const r = run([1, 40]);
      expect(r.stepCount).toBe(2);
      expect(r.doneCount).toBe(0);
    });

    it("compte une étape à choix validée par deux options une seule fois", () => {
      const r = run([1, 20, 30]);
      expect(r.doneCount).toBe(1);
      expect(r.remaining).toHaveLength(1);
    });
  });

  describe("id affiché et inProgress", () => {
    const withEquivalents: Rank[] = [{ rank: 0, steps: [one("X", 5, 6, 7)] }];

    it("prend le premier id (version actuelle) quand rien n'est en cours", () => {
      const o = run([], [], withEquivalents).remaining[0].options[0];
      expect(o.projectId).toBe(5);
      expect(o.inProgress).toBe(false);
    });

    it("prend l'id en cours quand il y en a un", () => {
      const o = run([], [6], withEquivalents).remaining[0].options[0];
      expect(o.projectId).toBe(6);
      expect(o.inProgress).toBe(true);
    });

    it("prend le premier id en cours dans l'ordre de la liste si plusieurs le sont", () => {
      const o = run([], [7, 6], withEquivalents).remaining[0].options[0];
      expect(o.projectId).toBe(6);
    });

    it("marque inProgress seulement l'option concernée d'une étape à choix", () => {
      const r = run([1, 10], [30]);
      expect(r.remaining[0].options.map((o) => o.inProgress)).toEqual([false, true]);
    });

    it("ignore les ids en cours qui n'appartiennent pas à l'option", () => {
      const o = run([], [999], withEquivalents).remaining[0].options[0];
      expect(o.projectId).toBe(5);
      expect(o.inProgress).toBe(false);
    });
  });

  describe("expérience", () => {
    it("interroge experienceOf avec l'id affiché", () => {
      const asked: number[] = [];
      const r = run([], [6], [{ rank: 0, steps: [one("X", 5, 6)] }], (id) => {
        asked.push(id);
        return id * 10;
      });
      expect(asked).toEqual([6]);
      expect(r.remaining[0].options[0].experience).toBe(60);
    });

    it("renseigne l'expérience de chaque option", () => {
      const r = run([1, 10]);
      expect(r.remaining[0].options.map((o) => o.experience)).toEqual([2000, 3000]);
    });

    it("n'interroge pas experienceOf pour les étapes déjà validées", () => {
      const asked: number[] = [];
      run([1, 10], [], ranks, (id) => (asked.push(id), 0));
      expect(asked).toEqual([20, 30]);
    });
  });
});
