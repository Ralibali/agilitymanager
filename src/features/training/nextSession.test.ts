import { describe, expect, it } from "vitest";
import { type RunResult } from "../../lib/dogResults";
import { suggestNextSession } from "./nextSession";

const today = "2026-12-18";

function run(id: number, patch: Partial<RunResult> = {}): RunResult {
  return {
    id: String(id), dogId: "rio", date: today, competitionName: "Klubblopp", discipline: "agility",
    level: "Klass 1", faults: 0, disqualified: false, timeSec: null, placement: null, starters: null,
    merit: false, updatedAt: id, ...patch,
  };
}

const suggest = (results: RunResult[]) => suggestNextSession(results, "rio", today);

describe("nästa träningspass", () => {
  it("ignores another dog's results, invalid dates, future starts and stale data", () => {
    expect(suggest([])).toBeNull();
    expect(suggest([
      run(1, { dogId: "luna" }), run(2, { date: "2026-11-31" }),
      run(3, { date: "2026-12-19" }), run(4, { date: "2026-09-19" }),
    ])).toBeNull();
    expect(suggest([run(5, { date: "2026-09-20" })])?.focus).toBe("baseline");
  });

  it("uses only the selected dog's most recent discipline and class", () => {
    const plan = suggest([run(1), run(2), run(3), run(4, { discipline: "hoopers", level: "Startklass" }),
      run(5, { discipline: "hoopers", level: "Klass 1" }), run(6, { dogId: "luna" })]);
    expect(plan?.basis).toContain("Hoopers · Klass 1");
    expect(plan?.focus).toBe("baseline");
    expect(plan?.goal).toContain("bågar");
  });

  it("uses a neutral starting exercise when there is little information", () => {
    const plan = suggest([run(1), run(2), run(3, { faults: null })]);
    expect(plan?.focus).toBe("baseline");
    expect(plan?.detail).toContain("Felfria 2");
    expect(plan?.detail).toContain("Felpoäng saknas för 1");
  });

  it("counts a disqualification even if no faults were recorded", () => {
    const dq = { disqualified: true, faults: null };
    expect(suggest([run(1, dq), run(2), run(3, dq)])?.focus).toBe("direction");
  });

  it("counts fractional faults and stays conservative when results are missing", () => {
    expect(suggest([run(1), run(2), run(3, { faults: 0.01 })])?.focus).toBe("precision");
    expect(suggest([run(1), run(2), run(3), run(4, { faults: null })])?.focus).toBe("precision");
  });

  it("uses up to five recent runs without changing the log or passing along notes", () => {
    const rows = [run(1, { disqualified: true }), run(2, { disqualified: true }),
      run(3, { faults: 5 }), run(4), run(5), run(6), run(7, { notes: "privat" })];
    const original = JSON.stringify(rows);
    const plan = suggest(rows);
    expect(plan?.focus).toBe("variation");
    expect(plan?.basis).toContain("5 senaste");
    expect(JSON.stringify(plan)).not.toContain("privat");
    expect(JSON.stringify(rows)).toBe(original);
  });

  it("uses each result ID once, keeping the latest edit", () => {
    const plan = suggest([run(1), run(1, { updatedAt: 4, faults: 5 }), run(2)]);
    expect(plan?.detail).toContain("Med fel 1");
    expect(plan?.focus).toBe("baseline");
  });
});
