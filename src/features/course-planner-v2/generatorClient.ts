/**
 * Kör bangeneratorn och övningsgeneratorn i en Web Worker när det går,
 * annars i huvudtråden (efter en paus så att laddningsindikatorn hinner
 * ritas).
 */
import { generateCourse, type GenerateOptions, type GeneratedCourse } from "./generator";
import { generateExercises, type ExerciseGenOptions, type GeneratedExerciseSet } from "./exerciseGenerator";

type Kind = "course" | "exercises";

/** Workern gick inte att använda — kör i huvudtråden i stället. */
const FALLBACK = Symbol("fallback");

let worker: Worker | null = null;
let workerBroken = false;
let nextId = 1;
const pending = new Map<number, (result: unknown) => void>();

function getWorker(): Worker | null {
  if (workerBroken || typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL("./generator.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<{ id: number; result: unknown }>) => {
      const resolve = pending.get(e.data.id);
      pending.delete(e.data.id);
      resolve?.(e.data.result);
    };
    worker.onerror = () => {
      // Workern gick inte att starta (t.ex. strikt CSP) — kör i huvudtråden.
      workerBroken = true;
      worker?.terminate();
      worker = null;
      const waiting = [...pending.entries()];
      pending.clear();
      for (const [, resolve] of waiting) resolve(FALLBACK);
    };
    return worker;
  } catch {
    workerBroken = true;
    return null;
  }
}

async function runInline<T>(fn: () => T): Promise<T> {
  await new Promise((r) => setTimeout(r, 30));
  return fn();
}

async function run<T>(kind: Kind, opts: unknown, inline: () => T): Promise<T> {
  const w = getWorker();
  if (!w) return runInline(inline);
  const id = nextId++;
  const result = await new Promise<unknown>((resolve) => {
    pending.set(id, resolve);
    try {
      w.postMessage({ id, kind, opts });
    } catch {
      pending.delete(id);
      resolve(FALLBACK);
    }
  });
  // Om workern dog under körningen provar vi en gång till i huvudtråden.
  if (result === FALLBACK) return runInline(inline);
  return result as T;
}

export function runGenerator(opts: GenerateOptions): Promise<GeneratedCourse | null> {
  return run("course", opts, () => generateCourse(opts));
}

/** `null` om generatorn kraschade i workern. */
export function runExerciseGenerator(opts: ExerciseGenOptions): Promise<GeneratedExerciseSet | null> {
  return run<GeneratedExerciseSet | null>("exercises", opts, () => generateExercises(opts));
}
