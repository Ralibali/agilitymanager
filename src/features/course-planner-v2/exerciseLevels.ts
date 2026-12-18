/**
 * Övningsnivåerna för "Generera övningar" — i en egen liten modul så att
 * planeraren kan namnge övningar utan att ladda själva generatorn.
 */
export type ExerciseLevel = "easy" | "medium" | "hard";

export const EXERCISE_LEVELS: Array<{ key: ExerciseLevel; label: string; hint: string }> = [
  { key: "easy", label: "Lätt", hint: "Mjuka linjer åt ett håll" },
  { key: "medium", label: "Medel", hint: "Vändningar och sidbyten" },
  { key: "hard", label: "Svår", hint: "Skarpa svängar, fällor och korsningar" },
];

/** Minsta antal hinder på banan för att övningar ska kunna föreslås. */
export const MIN_EXERCISE_OBSTACLES = 3;

/** Namn som inte krockar med befintliga övningar: "Lätt", "Lätt 2" … */
export function exerciseLevelName(level: ExerciseLevel, taken: Iterable<string>): string {
  const label = EXERCISE_LEVELS.find((l) => l.key === level)?.label ?? "Övning";
  const used = new Set([...taken].map((s) => s.trim().toLowerCase()));
  if (!used.has(label.toLowerCase())) return label;
  for (let i = 2; i < 100; i++) {
    const name = `${label} ${i}`;
    if (!used.has(name.toLowerCase())) return name;
  }
  return label;
}
