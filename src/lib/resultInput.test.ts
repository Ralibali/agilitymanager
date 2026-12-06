import { describe, expect, it } from "vitest";
import { parseResultNumbers, type ResultNumberInput } from "./resultInput";

const input = (patch: Partial<ResultNumberInput> = {}): ResultNumberInput => ({
  faults: "", timeSec: "", placement: "", starters: "", disqualified: false, ...patch,
});

describe("result entry", () => {
  it("keeps unknown numbers distinct from a fault-free run", () => {
    expect(parseResultNumbers(input())).toEqual({ values: { faults: null, timeSec: null, placement: null, starters: null } });
    expect(parseResultNumbers(input({ faults: "0", timeSec: " 38,52 ", placement: "2", starters: "20" })))
      .toEqual({ values: { faults: 0, timeSec: 38.52, placement: 2, starters: 20 } });
  });

  it("preserves fractional faults, including time penalties", () => {
    expect(parseResultNumbers(input({ faults: "2,66" }))).toMatchObject({ values: { faults: 2.66 } });
  });

  it.each(["-5", "fem", "2.555", "101", "0x10"])("rejects invalid fault input %s instead of discarding it", (faults) => {
    expect(parseResultNumbers(input({ faults }))).toMatchObject({ error: { field: "faults" } });
  });

  it.each(["0", "NaN", "Infinity", "1001", "12,345"])("rejects invalid time %s", (timeSec) => {
    expect(parseResultNumbers(input({ timeSec }))).toMatchObject({ error: { field: "timeSec" } });
  });

  it("rejects a placing above the number of starters", () => {
    expect(parseResultNumbers(input({ placement: "9", starters: "8" }))).toMatchObject({ error: { field: "placement" } });
  });

  it("ignores hidden fault and placing values for a disqualified run", () => {
    expect(parseResultNumbers(input({ disqualified: true, faults: "bad", placement: "bad", timeSec: "45.2", starters: "10" })))
      .toEqual({ values: { faults: null, placement: null, timeSec: 45.2, starters: 10 } });
  });
});
