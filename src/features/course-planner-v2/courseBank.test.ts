/**
 * Kvalitetsgrind för banbanken: varje färdig bana som visas i biblioteket
 * (original och spegelvänd) ska klara planerarens egen regelkontroll utan
 * fel eller varningar. Det är det som etiketten "Kontrollerad mot
 * reglerna …" i biblioteket utlovar. Varje regelutgåva som kan väljas prövas.
 */
import { describe, expect, it } from "vitest";
import { COURSE_BANK } from "./courseBank";
import { validateCourse } from "./validation";
import { DEFAULT_RULESET_ID, getDefaultRuleSetIdForSport, SAGIK_2027_RULESET_ID } from "./rules";

describe("banbanken klarar regelkontrollen", () => {
  const cases = COURSE_BANK.flatMap((course) =>
    (course.sport === "agility" ? [DEFAULT_RULESET_ID, SAGIK_2027_RULESET_ID] : [getDefaultRuleSetIdForSport(course.sport)])
      .map((ruleSetId) => ({ course, ruleSetId })));
  for (const { course, ruleSetId } of cases) {
    it(`${course.key} (${course.classTemplate}, ${ruleSetId})`, () => {
      const issues = validateCourse({
        sport: course.sport,
        sizeClass: course.defaultSize,
        arenaWidthM: course.arenaWidthM,
        arenaHeightM: course.arenaHeightM,
        classTemplate: course.classTemplate,
        obstacles: course.obstacles.map((o, i) => ({ ...o, id: `${course.key}-${i}` })),
        ruleSetId,
      });
      const problems = issues
        .filter((i) => i.level !== "info")
        .map((i) => `${i.level} ${i.code}: ${i.message}`);
      expect(problems).toEqual([]);
    });
  }
});
