/**
 * "Generera övningar": tre nivåer på uppställningen som står ute — inga
 * hinder flyttas, hundlinjen går aldrig över hinder som inte ingår och
 * ansatserna går att springa.
 */
import { describe, expect, it } from "vitest";
import type { PlacedObstacle } from "@/lib/course";
import { EXERCISE_LEVELS, exerciseLevelName, generateExercises, type GeneratedExercise } from "./exerciseGenerator";
import { generateCourse, pointToSkeleton, skeletonOf } from "./generator";
import { COURSE_BANK } from "./courseBank";
import { buildDogPath } from "./dogPath";
import { exerciseSequence } from "./courseExtras";
import { NON_COMPETING } from "./editorOps";

const STRAIGHT = new Set(["tire", "longjump", "aframe", "dogwalk", "seesaw"]);

function bankCourse(key: string) {
  const c = COURSE_BANK.find((x) => x.key === key)!;
  return {
    sport: c.sport, arenaWidthM: c.arenaWidthM, arenaHeightM: c.arenaHeightM,
    obstacles: c.obstacles.map((o, i) => ({ ...o, id: `${key}-${i}` })) as PlacedObstacle[],
  };
}

function generated(sport: "agility" | "hoopers", classTemplate: "agility_2" | "hoopers_3" | null, w: number, h: number, seed: number) {
  const res = generateCourse({ sport, classTemplate, sizeClass: "L", arenaWidthM: w, arenaHeightM: h, seed });
  if (!res) throw new Error("generatorn gav ingen bana");
  return { sport, arenaWidthM: w, arenaHeightM: h, obstacles: res.obstacles };
}

/** Oberoende kontroll av en övning — exakt som editorn ritar den. */
function checkExercise(setup: ReturnType<typeof bankCourse>, ex: GeneratedExercise) {
  const byId = new Map(setup.obstacles.map((o) => [o.id, o]));
  for (const id of ex.steps) {
    const ob = byId.get(id);
    expect(ob, `okänt hinder ${id}`).toBeDefined();
    expect(NON_COMPETING.has(ob!.type as never) || ob!.type === "fence").toBe(false);
  }
  for (let i = 1; i < ex.steps.length; i++) expect(ex.steps[i]).not.toBe(ex.steps[i - 1]);

  const seq = exerciseSequence(ex.steps, setup.obstacles);
  expect(seq).toHaveLength(ex.steps.length);
  const path = buildDogPath(seq);
  const ranges = path.airRanges ?? [];
  expect(ranges).toHaveLength(ex.steps.length - 1);
  const clear = setup.sport === "hoopers" ? 0.6 : 0.4;
  for (let r = 0; r < ranges.length; r++) {
    const involved = new Set([ex.steps[r], ex.steps[r + 1]]);
    for (let i = ranges[r].startIdx + 1; i < ranges[r].endIdx; i++) {
      const p = path.points[i];
      expect(p.x).toBeGreaterThan(0);
      expect(p.y).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(setup.arenaWidthM);
      expect(p.y).toBeLessThan(setup.arenaHeightM);
      for (const o of setup.obstacles) {
        if (involved.has(o.id) || NON_COMPETING.has(o.type as never)) continue;
        expect(pointToSkeleton(p, skeletonOf(o)), `linjen ${r + 1}→${r + 2} passerar ${o.type}`).toBeGreaterThan(clear);
      }
    }
    // Rak ansats mot däck, långhopp och kontaktfält.
    const to = path.anchors[r + 1];
    if (STRAIGHT.has(to.obstacle.type)) {
      const from = path.anchors[r];
      const chord = { x: to.entry.x - from.exit.x, y: to.entry.y - from.exit.y };
      const l = Math.hypot(chord.x, chord.y);
      const cos = (chord.x * to.entryDir.x + chord.y * to.entryDir.y) / l;
      expect(Math.acos(Math.min(1, cos)) * 180 / Math.PI).toBeLessThanOrEqual(25.5);
    }
  }
}

describe("generera övningar", () => {
  const setups = [
    ["agility 2 (genererad)", generated("agility", "agility_2", 30, 40, 3)],
    ["hoopers klass 2 (genererad)", generated("hoopers", "hoopers_3", 30, 30, 7)],
    ["träningsbana 20×20", generated("agility", null, 20, 20, 5)],
    ["banbanken: hoppklass 1", bankCourse("sv_hopp_1_flow_01")],
    ["banbanken: agilityklass 3", bankCourse("sv_agility_3_master_01")],
    ["banbanken: hoopers start", bankCourse("hoopers_1_basic")],
  ] as const;

  for (const [name, setup] of setups) {
    it(`${name}: lätt, medel och svår — giltiga och stigande`, () => {
      const res = generateExercises({ ...setup, seed: 1 });
      expect(res.exercises.map((e) => e.level)).toEqual(["easy", "medium", "hard"]);
      const [easy, medium, hard] = res.exercises;
      for (const ex of res.exercises) checkExercise(setup, ex);
      // Lätt: inga omtag eller korsningar och högst en fälla (små uppställningar
      // har inte alltid en helt fri linje).
      expect(easy.repeats).toBe(0);
      expect(easy.crossings).toBe(0);
      expect(easy.traps).toBeLessThanOrEqual(1);
      expect(easy.steps.length).toBeLessThanOrEqual(6);
      expect(easy.difficultyScore).toBeLessThan(medium.difficultyScore);
      expect(medium.difficultyScore).toBeLessThan(hard.difficultyScore);
      expect(hard.steps.length).toBeGreaterThanOrEqual(medium.steps.length);
      expect(hard.crossings).toBeLessThanOrEqual(3);
      expect(new Set(res.exercises.map((e) => e.steps.join(">"))).size).toBe(3);
    });
  }

  it("är deterministisk och undviker förra förslaget vid omslumpning", () => {
    const setup = bankCourse("sv_hopp_1_flow_01");
    const a = generateExercises({ ...setup, seed: 9 });
    const b = generateExercises({ ...setup, seed: 9 });
    expect(a).toEqual(b);
    const next = generateExercises({ ...setup, seed: 10, avoid: a.exercises.map((e) => e.steps) });
    const before = new Set(a.exercises.map((e) => e.steps.join(">")));
    expect(next.exercises.filter((e) => before.has(e.steps.join(">")))).toHaveLength(0);
  });

  it("föreslår aldrig en sekvens som redan finns som övning", () => {
    const setup = generated("agility", "agility_2", 30, 40, 3);
    const first = generateExercises({ ...setup, seed: 2 });
    const again = generateExercises({ ...setup, seed: 2, existing: first.exercises.map((e) => e.steps) });
    const taken = new Set(first.exercises.map((e) => e.steps.join(">")));
    for (const ex of again.exercises) expect(taken.has(ex.steps.join(">"))).toBe(false);
  });

  it("valda nivåer och för få hinder", () => {
    const setup = generated("agility", "agility_2", 30, 40, 3);
    expect(generateExercises({ ...setup, seed: 1, levels: ["hard"] }).exercises.map((e) => e.level)).toEqual(["hard"]);
    const tiny = { ...setup, obstacles: setup.obstacles.filter((o) => o.type === "start" || o.number === 1 || o.number === 2) };
    const res = generateExercises({ ...tiny, seed: 1 });
    expect(res.usableCount).toBe(2);
    expect(res.exercises).toEqual([]);
  });

  it("tar aldrig start, mål, dirigeringsområde eller staket", () => {
    const setup = generated("hoopers", "hoopers_3", 30, 30, 7);
    const fence: PlacedObstacle = { id: "fence-1", type: "fence", x: 15, y: 4, rotation: 0 };
    const res = generateExercises({ ...setup, obstacles: [...setup.obstacles, fence], seed: 3 });
    const banned = new Set(setup.obstacles.filter((o) => NON_COMPETING.has(o.type as never)).map((o) => o.id));
    banned.add("fence-1");
    for (const ex of res.exercises) for (const id of ex.steps) expect(banned.has(id)).toBe(false);
  });

  it("namn krockar inte med befintliga övningar", () => {
    expect(EXERCISE_LEVELS.map((l) => l.label)).toEqual(["Lätt", "Medel", "Svår"]);
    expect(exerciseLevelName("easy", [])).toBe("Lätt");
    expect(exerciseLevelName("easy", ["Lätt", "lätt 2"])).toBe("Lätt 3");
    expect(exerciseLevelName("hard", ["Övning A"])).toBe("Svår");
  });
});
