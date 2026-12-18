/**
 * Bangeneratorn och övningsgeneratorn i en egen tråd, så att planeraren
 * aldrig fryser medan de provar banor (det tar oftast några hundra
 * millisekunder, men kan ta längre på en långsam mobil).
 */
import { generateCourse, type GenerateOptions } from "./generator";
import { generateExercises, type ExerciseGenOptions } from "./exerciseGenerator";

type WorkerRequest =
  | { id: number; kind?: "course"; opts: GenerateOptions }
  | { id: number; kind: "exercises"; opts: ExerciseGenOptions };

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: unknown) => void;
};

scope.onmessage = (e) => {
  const req = e.data;
  try {
    const result = req.kind === "exercises" ? generateExercises(req.opts) : generateCourse(req.opts);
    scope.postMessage({ id: req.id, result });
  } catch (err) {
    scope.postMessage({ id: req.id, result: null, error: err instanceof Error ? err.message : String(err) });
  }
};
