import { afterEach, describe, expect, it } from "vitest";
import jsPDF from "jspdf";
import { exportJudgePdf, type JudgePdfInput } from "./judgePdf";
import { DEFAULT_RULESET_ID, SAGIK_2027_RULESET_ID } from "./rules";

const api = jsPDF.API as unknown as Record<string, unknown>;
const base: JudgePdfInput = {
  name: "Regeltest", sport: "agility", sizeClass: "XL", arenaWidthM: 25, arenaHeightM: 30,
  classTemplate: "noll_mur", obstacles: [
    { id: "a", type: "jump", number: 1, x: 7, y: 7, rotation: 0 },
    { id: "b", type: "jump", number: 2, x: 14, y: 7, rotation: 0 },
  ],
};
async function render(overrides: Partial<JudgePdfInput>) {
  let pdf = "";
  api.save = function (this: jsPDF) { pdf = this.output(); return this; };
  await exportJudgePdf({ ...base, ...overrides });
  return pdf;
}
afterEach(() => { delete api.save; });

describe("Domar-PDF: Nollklass is not an official individual class", () => {
  it("prints 2027 XL provisional cap and no timed results or tire height", async () => {
    const pdf = await render({ ruleSetId: SAGIK_2027_RULESET_ID });
    expect(pdf).toContain("Hopphöjd Nollklass: 45 cm");
    expect(pdf).toContain("preliminärt tak");
    expect(pdf).toContain("Ingen tidtagning");
    expect(pdf).not.toContain("Däckhöjd");
    expect(pdf).not.toContain("Uppskattad referenstid per storleksklass");
  });
  it("keeps saved 2026 XL Nollklass at 50 cm and XS wall at 15 cm", async () => {
    expect(await render({ ruleSetId: DEFAULT_RULESET_ID })).toContain("Hopphöjd Nollklass: högst 50 cm");
    expect(await render({ sizeClass: "XS", ruleSetId: SAGIK_2027_RULESET_ID })).toContain("Mur högst 15 cm");
  });
  it("prints the selected official class 2 dimensions for 2027 XL", async () => {
    const pdf = await render({ classTemplate: "agility_2", ruleSetId: SAGIK_2027_RULESET_ID });
    expect(pdf).toContain("Hopphöjd klass 2: 45");
    expect(pdf).toContain("Däckhöjd: 50");
    expect(pdf).toContain("Långhopp:");
    expect(pdf).not.toContain("preliminärt tak");
  });
});
