import { describe, expect, it } from "vitest";
import { validateCourse, computeCourseTimes, type CourseLite } from "./validation";
import { SAGIK_2027_RULESET_ID, DEFAULT_RULESET_ID } from "./rules";
import { SAGIK_2027_SIZES } from "./rules/skk-agility-2027";

function course(gap: number, ruleSetId: string): CourseLite {
  return {
    sport: "agility", sizeClass: "L", arenaWidthM: 40, arenaHeightM: 30,
    ruleSetId, classTemplate: "agility_2",
    obstacles: [
      { id: "a", type: "jump", x: 10, y: 15, rotation: 90, number: 1 },
      { id: "b", type: "jump", x: 10 + gap, y: 15, rotation: 90, number: 2 },
    ],
  };
}
const gapIssues = (c: CourseLite) => validateCourse(c).filter((issue) => issue.code.startsWith("distance_too_"));

describe("Swedish agility 2027–2031", () => {
  it("uses the selected edition for both sides of the gap interval", () => {
    expect(gapIssues(course(6.8, DEFAULT_RULESET_ID))).toEqual([]);
    expect(gapIssues(course(6.8, SAGIK_2027_RULESET_ID))).toContainEqual(
      expect.objectContaining({ code: "distance_too_short", basis: "official_rule", message: expect.stringContaining("rakt mellan hindren") }),
    );
    expect(gapIssues(course(8.5, DEFAULT_RULESET_ID))).toContainEqual(
      expect.objectContaining({ code: "distance_too_long" }),
    );
    expect(gapIssues(course(8.5, SAGIK_2027_RULESET_ID))).toEqual([]);
  });

  it("leaves a missing legacy ID and Nollklass on the previous gap convention", () => {
    expect(gapIssues({ ...course(6.8, DEFAULT_RULESET_ID), ruleSetId: undefined })).toEqual([]);
    expect(gapIssues({ ...course(6.8, SAGIK_2027_RULESET_ID), classTemplate: "noll_slalom" })).toEqual([]);
  });

  it("does not cite expired §3.1 as a confirmed 2027 Nollklass gap rule", () => {
    const noll = { ...course(4, SAGIK_2027_RULESET_ID), classTemplate: "noll_slalom" as const };
    expect(gapIssues(noll)).toContainEqual(expect.objectContaining({ code: "distance_too_short", basis: "safety_heuristic", message: expect.stringContaining("preliminär planeringsgräns") }));
  });

  it("does not claim verified measurement anchors for extended obstacles", () => {
    const input = course(4, SAGIK_2027_RULESET_ID);
    input.obstacles[1] = { ...input.obstacles[1], type: "tunnel", lengthM: 2, curveDeg: 90 };
    expect(gapIssues(input)).toContainEqual(
      expect.objectContaining({ code: "distance_too_short", level: "warning", basis: "safety_heuristic" }),
    );
  });

  it("uses the official class 2 benchmark as an estimate: 180 m → 50 s / 100 s", () => {
    const input = course(180, SAGIK_2027_RULESET_ID);
    expect(computeCourseTimes(input)).toMatchObject({
      refSpeedMs: 3.6, refTimeS: 50, maxTimeS: 100, refTimeIsEstimate: true,
    });
    expect(computeCourseTimes({ ...input, classTemplate: "agility_hopplag" }).refSpeedMs).toBeNull();
    expect(computeCourseTimes({ ...input, ruleSetId: DEFAULT_RULESET_ID }).refSpeedMs).toBe(3);
  });

  it.each([DEFAULT_RULESET_ID, SAGIK_2027_RULESET_ID])("Nollklass has no reference time or maximum time (%s)", (id) => {
    for (const classTemplate of ["noll_slalom", "noll_balans", "noll_mur"] as const) {
      expect(computeCourseTimes({ ...course(180, id), classTemplate })).toMatchObject({
        refSpeedMs: null, refTimeS: null, maxTimeS: null, refTimeIsEstimate: false,
      });
    }
  });

  it("uses the new XL and L dimensions for the judge sheet", () => {
    expect(SAGIK_2027_SIZES.XL).toMatchObject({ jump1to2: [45, 50], jump3: [50, 55], tire: [50, 55], longJump: [110, 130] });
    expect(SAGIK_2027_SIZES.L).toMatchObject({ longJump: [90, 110], longJumpParts: [3, 4] });
  });
});
