import { describe, expect, it } from "vitest";
import { agilityWithersLabel, nollklassHeight, individualJumpLabel, individualAgilityLevel } from "./agilitySizeGuidance";

describe("SAgiK 2027: size and separate Nollklass guidance", () => {
  it("preserves the overlap and the new XL boundary", () => {
    expect(agilityWithersLabel("XL", false)).toBe("43 cm och över");
    expect(agilityWithersLabel("XL", true)).toBe("48 cm och över");
    expect(agilityWithersLabel("L", true)).toBe("43 till under 50 cm");
    expect(agilityWithersLabel("XS", true)).toBe("under 28 cm");
    expect(agilityWithersLabel("S", true)).toBe("under 35 cm");
  });
  it("labels only the inferred XL Nollklass limit as provisional; preserves the XS wall exception", () => {
    expect(nollklassHeight("XL", false)).toEqual({ maxCm: 50, wallMaxCm: 50, provisional: false });
    expect(nollklassHeight("XL", true)).toEqual({ maxCm: 45, wallMaxCm: 45, provisional: true });
    expect(nollklassHeight("XS", true)).toEqual({ maxCm: 10, wallMaxCm: 15, provisional: false });
    expect(nollklassHeight("L", true)).toEqual({ maxCm: 40, wallMaxCm: 40, provisional: false });
  });
  it("uses official class-specific XL jump heights for each edition", () => {
    expect([1, 2, 3].map(n => individualJumpLabel("XL", n as 1 | 2 | 3, true))).toEqual(["45–50 cm", "45–50 cm", "50–55 cm"]);
    expect([1, 2, 3].map(n => individualJumpLabel("XL", n as 1 | 2 | 3, false))).toEqual(["50–55 cm", "50–60 cm", "50–60 cm"]);
    expect(individualAgilityLevel("agility_hopp_2")).toBe(2);
    expect(individualAgilityLevel("noll_mur")).toBeNull();
  });
});
