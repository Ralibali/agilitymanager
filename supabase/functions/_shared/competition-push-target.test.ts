import { describe, expect, it } from "vitest";
import { competitionPushTarget } from "./competition-push-target";

describe("push targets match saved competition keys", () => {
  it("uses the SHoK competition_id rather than the row UUID and encodes the detail URL", () => {
    const row = { id: "00000000-0000-4000-8000-000000000001", competition_id: "hoopers_2027-01-06_onsdag_västerhaninge" };
    expect(competitionPushTarget({ sport: "hoopers", ...row }, "https://agilitymanager.se")).toEqual({
      key: `h-${row.competition_id}`,
      url: "https://agilitymanager.se/tavlingar/hoopers/hoopers_2027-01-06_onsdag_v%C3%A4sterhaninge",
    });
  });
  it("retains Agida IDs and cannot let an ID inject a path or query", () => {
    expect(competitionPushTarget({ sport: "agility", id: "123" }, "https://agilitymanager.se").key).toBe("a-123");
    expect(competitionPushTarget({ sport: "agility", id: "123/next?x=1" }, "https://agilitymanager.se").url)
      .toBe("https://agilitymanager.se/tavlingar/123%2Fnext%3Fx%3D1");
  });
});
