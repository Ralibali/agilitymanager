import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  tables: {} as Record<string, Array<Record<string, unknown>>>,
  calls: [] as Array<{ table: string; column: string; ids: string[] }>,
  failTable: "",
}));

vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from(table: string) {
    let rows = [...(state.tables[table] ?? [])];
    const query = {
      select: () => query,
      in(column: string, ids: string[]) {
        state.calls.push({ table, column, ids });
        rows = rows.filter(row => ids.includes(row[column] as string));
        return query;
      },
      eq(column: string, match: unknown) { rows = rows.filter(row => row[column] === match); return query; },
      gte(column: string, min: string) { rows = rows.filter(row => String(row[column]) >= min); return query; },
      order: () => query,
      range(start: number, end: number) {
        return Promise.resolve(state.failTable === table
          ? { data: null, error: { message: "unavailable" }, count: null }
          : { data: rows.slice(start, Math.min(end + 1, start + 3)), error: null, count: rows.length });
      },
    };
    return query;
  },
} }));

import { fetchSavedCompetitions } from "./competitionData";

beforeEach(() => {
  state.calls = [];
  state.failTable = "";
  state.tables = {
    competitions: Array.from({ length: 28 }, (_, i) => ({
      id: String(i), competition_name: `Agility ${i}`, date_start: "2020-01-01",
      source_active: false, fetched_at: "2026-12-05T05:00:00Z",
    })),
    hoopers_competitions: [{
      id: "00000000-0000-4000-8000-000000000001", competition_id: "hoopers_saved", competition_name: "Sparad hoopers",
      date: "2020-01-02", source_active: false, fetched_at: "2026-12-05T05:30:00Z",
    }],
  };
});

describe("saved competitions after a source repair", () => {
  it("keeps archived and past favourites through batching and a smaller server row limit", async () => {
    const keys = [...Array.from({ length: 28 }, (_, i) => `a-${i}`), "h-hoopers_saved", "h-hoopers_saved"];
    const rows = await fetchSavedCompetitions(keys);
    expect(rows).toHaveLength(29);
    expect(rows.every(row => row.sourceActive === false)).toBe(true);
    expect(rows.at(-1)?.key).toBe("h-hoopers_saved");
    expect(state.calls.filter(call => call.table === "hoopers_competitions").every(call => call.column === "competition_id")).toBe(true);
    expect(Math.max(...state.calls.map(call => call.ids.length))).toBeLessThanOrEqual(25);
  });
  it("does not return a partial saved list when one sport fails", async () => {
    state.failTable = "hoopers_competitions";
    await expect(fetchSavedCompetitions(["a-1", "h-hoopers_saved"])).rejects.toThrow("Sparade hooperstävlingar");
  });
  it("makes no calls for empty or unrelated keys", async () => {
    await expect(fetchSavedCompetitions(["unknown", "a-", "h-"])).resolves.toEqual([]);
    expect(state.calls).toEqual([]);
  });
});
