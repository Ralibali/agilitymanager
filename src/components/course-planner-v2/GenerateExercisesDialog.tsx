/**
 * Banplaneraren — "Generera övningar".
 *
 * Tre förslag — lätt, medel och svår — på hindren som redan står på banan.
 * Inget hinder flyttas. Förhandsvisningarna visar hundlinjen och i vilken
 * ordning hindren tas; användaren väljer vilka nivåer som läggs till.
 * "Slumpa nya" undviker förslagen som just visades.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Loader2, RefreshCw, Sparkles } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { ObstacleGlyph } from "@/components/ObstacleGlyph";
import type { PlacedObstacle } from "@/lib/course";
import type { Sport } from "@/features/course-planner-v2/config";
import { buildDogPath } from "@/features/course-planner-v2/dogPath";
import { exerciseNumbersById, exerciseSequence } from "@/features/course-planner-v2/courseExtras";
import {
  EXERCISE_LEVELS, MIN_EXERCISE_OBSTACLES,
  type ExerciseLevel, type GeneratedExercise, type GeneratedExerciseSet,
} from "@/features/course-planner-v2/exerciseGenerator";
import { runExerciseGenerator } from "@/features/course-planner-v2/generatorClient";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sport: Sport;
  ruleSetId?: string;
  obstacles: PlacedObstacle[];
  arenaWidthM: number;
  arenaHeightM: number;
  /** Befintliga övningars steg — samma sekvens föreslås inte igen. */
  existing: string[][];
  /** Hur många övningar som får plats (max 12 per bana). */
  room: number;
  onApply: (exercises: GeneratedExercise[]) => void;
}

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function ExercisePreview({ exercise, label, obstacles, w, h }: { exercise: GeneratedExercise; label: string; obstacles: PlacedObstacle[]; w: number; h: number }) {
  const { points, numbers } = useMemo(() => {
    const seq = exerciseSequence(exercise.steps, obstacles);
    const path = buildDogPath(seq);
    return {
      points: path.points.map((p) => `${p.x},${p.y}`).join(" "),
      numbers: exerciseNumbersById(exercise.steps, new Set(obstacles.map((o) => o.id))),
    };
  }, [exercise, obstacles]);
  return (
    <svg viewBox={`-0.5 -0.5 ${w + 1} ${h + 1}`} className="h-full w-full" role="img" aria-label={`Hundlinjen i övningen ${label}`}>
      <rect x="0" y="0" width={w} height={h} fill="#FCFAF4" stroke="#161812" strokeOpacity="0.45" strokeWidth="0.15" />
      {obstacles.map((ob) => (
        <g key={ob.id} transform={`translate(${ob.x} ${ob.y}) rotate(${ob.rotation})`} opacity={numbers.has(ob.id) ? 1 : 0.28}>
          <ObstacleGlyph type={ob.type} sw={0.12} curveDeg={ob.curveDeg} curveSide={ob.curveSide} lengthM={ob.lengthM} />
        </g>
      ))}
      {points && <polyline points={points} fill="none" stroke="#FF6900" strokeWidth="0.26" strokeDasharray="0.6 0.4" strokeLinecap="round" />}
      {obstacles.filter((o) => numbers.has(o.id)).map((ob) => {
        const label = numbers.get(ob.id)!.join("·");
        const rx = Math.max(0.68, label.length * 0.3);
        return (
          <g key={`n${ob.id}`} transform={`translate(${ob.x + 1} ${ob.y - 1})`}>
            <rect x={-rx} y={-0.66} width={rx * 2} height={1.32} rx={0.66} fill="#161812" />
            <text y="0.27" textAnchor="middle" fontSize="0.78" fontWeight="800" fill="#F6F1E7" fontFamily="Archivo, sans-serif">{label}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function GenerateExercisesDialog(props: Props) {
  const { open, onOpenChange, sport, ruleSetId, obstacles, arenaWidthM: w, arenaHeightM: h, existing, room, onApply } = props;
  const [seed, setSeed] = useState(newSeed);
  const [selected, setSelected] = useState<Set<ExerciseLevel>>(() => new Set(EXERCISE_LEVELS.map((l) => l.key)));
  /** Förslagen som visades före "Slumpa nya". */
  const [avoid, setAvoid] = useState<string[][]>([]);
  const [answer, setAnswer] = useState<{ key: string; result: GeneratedExerciseSet | null } | null>(null);
  const runRef = useRef(0);

  // Nytt öppnande: nya förslag och alla nivåer valda.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setSeed(newSeed());
      setSelected(new Set(EXERCISE_LEVELS.map((l) => l.key)));
      setAvoid([]);
      setAnswer(null);
    }
  }

  const requestKey = `${seed}`;
  const busy = open && answer?.key !== requestKey;
  const result = answer?.result ?? null;

  useEffect(() => {
    if (!open) return;
    const run = ++runRef.current;
    const timer = setTimeout(() => {
      void runExerciseGenerator({
        sport, ruleSetId, obstacles, arenaWidthM: w, arenaHeightM: h, seed, existing, avoid,
      }).then((res) => {
        if (run !== runRef.current) return;
        setAnswer({ key: requestKey, result: res });
      });
    }, 60);
    return () => clearTimeout(timer);
  }, [open, requestKey, sport, ruleSetId, obstacles, w, h, seed, existing, avoid]);

  const byLevel = new Map((result?.exercises ?? []).map((e) => [e.level, e]));
  const chosen = EXERCISE_LEVELS.map((l) => byLevel.get(l.key)).filter((e): e is GeneratedExercise => !!e && selected.has(e.level));
  const adding = chosen.slice(0, Math.max(0, room));
  const tooFew = !!result && result.usableCount < MIN_EXERCISE_OBSTACLES;

  const reroll = () => {
    setAvoid((result?.exercises ?? []).map((e) => e.steps));
    setSeed(newSeed());
  };

  const toggle = (level: ExerciseLevel) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(level)) next.delete(level); else next.add(level);
      return next;
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto border-2 border-ink bg-paper p-4 sm:max-w-4xl sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-3xl uppercase tracking-wide">
            <Sparkles className="h-6 w-6 text-forest" aria-hidden /> Generera övningar
          </DialogTitle>
          <DialogDescription className="text-ink/75">
            Tre nivåer på hindren som står ute — inget hinder flyttas. Samma hinder får tas flera gånger, även från andra hållet.
          </DialogDescription>
        </DialogHeader>

        {tooFew ? (
          <p className="rounded-xl bg-cream px-4 py-6 text-center text-sm font-semibold text-ink/80">
            Placera minst {MIN_EXERCISE_OBSTACLES} hinder på banan först — övningarna byggs av hindren som står ute.
          </p>
        ) : (
          <div className="relative">
            <ul className="grid gap-3 sm:grid-cols-3" aria-busy={busy}>
              {EXERCISE_LEVELS.map((level) => {
                const ex = byLevel.get(level.key);
                const on = selected.has(level.key) && !!ex;
                const chips = ex ? [
                  ex.sharpTurns > 0 && plural(ex.sharpTurns, "skarp sväng", "skarpa svängar"),
                  ex.sideSwitches > 0 && plural(ex.sideSwitches, "sidbyte", "sidbyten"),
                  ex.traps > 0 && plural(ex.traps, "fälla", "fällor"),
                  ex.crossings > 0 && plural(ex.crossings, "korsning", "korsningar"),
                  ex.repeats > 0 && plural(ex.repeats, "omtag", "omtag"),
                ].filter((c): c is string => !!c) : [];
                return (
                  <li
                    key={level.key}
                    data-generated-exercise={level.key}
                    className={`flex flex-col rounded-2xl border-2 p-2 transition-colors ${on ? "border-ink bg-white shadow-hard-sm" : "border-ink/15 bg-white/60"}`}
                  >
                    <button
                      type="button"
                      onClick={() => toggle(level.key)}
                      disabled={!ex}
                      aria-pressed={on}
                      aria-label={`Ta med ${level.label}`}
                      className="flex items-center gap-2 rounded-xl px-1 py-1 text-left disabled:opacity-60"
                    >
                      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 ${on ? "border-ink bg-forest text-paper" : "border-ink/30 bg-white"}`}>
                        {on && <Check className="h-4 w-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-black">{level.label}</span>
                        <span className="block text-[11px] font-semibold leading-tight text-ink/70">{level.hint}</span>
                      </span>
                    </button>
                    <div className="mt-1.5 aspect-[4/5] w-full overflow-hidden rounded-xl border-2 border-ink/10 bg-white p-1 max-sm:aspect-[5/4]">
                      {ex ? (
                        <ExercisePreview exercise={ex} label={level.label} obstacles={obstacles} w={w} h={h} />
                      ) : !busy && result ? (
                        <p className="grid h-full place-items-center p-4 text-center text-xs font-semibold text-ink/70">
                          Hittade ingen övning på den här nivån med hindren som står ute.
                        </p>
                      ) : null}
                    </div>
                    {ex && (
                      <div className="mt-2 space-y-1.5 px-1 pb-1">
                        <p className="text-xs font-bold">
                          {plural(ex.steps.length, "hinder", "hinder")} · ~{ex.lengthM.toFixed(0)} m · Svårighet {ex.difficultyScore} · Flow {ex.flowScore}
                        </p>
                        {chips.length > 0 && (
                          <p className="flex flex-wrap gap-1">
                            {chips.map((c) => <span key={c} className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold">{c}</span>)}
                          </p>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {busy && (
              <div className="absolute inset-0 grid place-items-center bg-paper/60 backdrop-blur-[1px]" role="status" aria-live="polite">
                <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-paper px-4 py-2 text-sm font-bold shadow-hard-sm">
                  <Loader2 className="h-4 w-4 animate-spin text-forest" /> Letar övningar…
                </span>
              </div>
            )}
          </div>
        )}

        {/* Klistrad längst ned så att knapparna syns utan att scrolla förbi korten på mobil. */}
        <div className="sticky -bottom-4 z-10 -mx-4 flex flex-wrap items-center gap-2 border-t-2 border-ink/10 bg-paper/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
          <button
            type="button"
            onClick={reroll}
            disabled={busy || tooFew}
            aria-label="Slumpa nya"
            className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full border-2 border-ink bg-paper px-4 text-sm font-bold transition-colors hover:bg-cream disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" /> <span className="sm:hidden">Nya</span><span className="hidden sm:inline">Slumpa nya</span>
          </button>
          <button
            type="button"
            onClick={() => onApply(adding)}
            disabled={busy || adding.length === 0}
            className="pressable shadow-hard-sm inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full border-2 border-ink bg-forest px-4 text-sm font-bold text-paper disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" /> {adding.length === 1 ? "Lägg till övningen" : `Lägg till ${adding.length} övningar`}
          </button>
        </div>
        <p className="text-[11px] leading-relaxed text-ink/70">
          {room < chosen.length
            ? `Plats för ${room} till — en bana rymmer högst 12 övningar. `
            : ""}
          Övningarna sparas med banan, går att bygga om steg för steg och får en egen sida i tränings-PDF:en. Siffrorna visar i vilken ordning hindren tas.
        </p>
      </DialogContent>
    </Dialog>
  );
}
