import { describe, expect, it } from "vitest";
import { competitionFreshness } from "./competitionFreshness";

const now = Date.parse("2026-12-06T09:00:00Z");

describe("calendar source freshness", () => {
  it("keeps old rows visible even when the same sport has a fresh row", () => {
    const [agility] = competitionFreshness([
      { sport: "agility", fetchedAt: "2026-12-06T05:00:00Z" },
      { sport: "agility", fetchedAt: "2026-12-01T05:00:00Z" },
    ], now);
    expect(agility).toMatchObject({ latest: "2026-12-06T05:00:00.000Z", total: 2, stale: 1, unknown: 0 });
  });

  it("reports missing, invalid and future timestamps as unknown", () => {
    const [, hoopers] = competitionFreshness([
      { sport: "hoopers" }, { sport: "hoopers", fetchedAt: "invalid" },
      { sport: "hoopers", fetchedAt: "2099-01-01T00:00:00Z" },
    ], now);
    expect(hoopers).toMatchObject({ latest: null, total: 3, stale: 0, unknown: 3 });
  });

  it("keeps source timestamps separate and accepts an empty season", () => {
    expect(competitionFreshness([{ sport: "agility", fetchedAt: "2026-12-06T05:00:00Z" }], now)[1])
      .toEqual({ sport: "hoopers", total: 0, latest: null, stale: 0, unknown: 0 });
  });
});
