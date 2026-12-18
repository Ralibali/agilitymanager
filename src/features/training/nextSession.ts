import { DISCIPLINES, isClean, sortResults, type Discipline, type RunResult } from "../../lib/dogResults";

const exercise: Record<Discipline, string> = {
  agility: "två välbekanta hinder",
  hopp: "två par hinderstöd utan bommar",
  hoopers: "två bågar",
};

// The log has results, not the reason for a fault. Suggest an experiment
// the handler can evaluate, without inferring which obstacle went wrong.
export function suggestNextSession(results: readonly RunResult[], dogId: string, today: string) {
  const cutoff = Date.parse(today) - 89 * 86_400_000;
  const seen = new Set<string>();
  const recent = sortResults(results.filter((run) => {
    const date = Date.parse(run.date);
    return run.dogId === dogId && date >= cutoff && run.date <= today
      && new Date(date).toISOString().slice(0, 10) === run.date;
  })).filter((run) => {
    if (seen.has(run.id)) return false;
    seen.add(run.id);
    return true;
  });
  const latest = recent[0];
  if (!latest) return null;

  const { discipline, level } = latest;
  const sample = recent.filter((run) => run.discipline === discipline && run.level === level).slice(0, 5);
  const known = sample.filter((run) => run.disqualified || (run.faults !== null && Number.isFinite(run.faults) && run.faults >= 0));
  const clean = known.filter(isClean).length;
  const disqualified = known.filter((run) => run.disqualified).length;
  const unknown = sample.length - known.length;
  const label = DISCIPLINES.find((item) => item.value === discipline)?.label ?? discipline;
  const basis = `${label} · ${level} · ${sample.length === 1 ? "Senaste loppet" : `De ${sample.length} senaste loppen`} inom 90 dagar`;
  const detail = `Felfria ${clean} · Diskade ${disqualified} · Med fel ${known.length - clean - disqualified}`
    + (unknown ? ` · Felpoäng saknas för ${unknown}` : "");
  const start = `Ställ upp ${exercise[discipline]} i en rak linje.`;

  if (known.length < 3) {
    return {
      basis, detail, focus: "baseline",
      title: "Lär känna er start",
      goal: `${start} Använd samma startsignal vid två korta försök. Anteckna om hunden tog båda på första signalen.`,
    };
  }
  if (disqualified >= 2) {
    return {
      basis, detail, focus: "direction",
      title: "Visa vägen i god tid",
      goal: `${start} Gå linjen själv och välj var du ska ge nästa signal. Kör den med hunden. Notera om ni följer samma väg två gånger utan extra signaler.`,
    };
  }
  if (clean / known.length >= 0.8 && unknown === 0) {
    return {
      basis, detail, focus: "variation",
      title: "Samma linje från båda sidor",
      goal: `${start} Visa linjen från vänster och sedan från höger. Behåll samma startsignal. Anteckna om hunden tar båda hindren från vardera sidan.`,
    };
  }
  return {
    basis, detail, focus: "precision",
    title: "Hitta en jämn rytm",
    goal: `${start} Välj en tydlig belöningspunkt efter det andra hindret. Upprepa med samma startläge. Anteckna om ni klarar två felfria försök i följd.`,
  };
}
