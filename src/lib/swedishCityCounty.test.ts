import { describe, expect, it } from "vitest";
import { getCountyForLocation } from "./swedishCityCounty";

describe("county lookup for ambiguous competition venues", () => {
  it.each([
    ["Nordansjö, Norberg", "Västmanlands"],
    ["  NORDANSJÖ / NORBERG  ", "Västmanlands"],
    ["Nordansjö", "Västernorrlands"],
    ["Kinnared", "Jönköpings"],
    ["Rångedala", "Västra Götalands"],
    ["Fagersta/Semla", "Västmanlands"],
  ])("%s is in %s", (venue, expected) => {
    expect(getCountyForLocation(venue)).toBe(expected);
  });
});
