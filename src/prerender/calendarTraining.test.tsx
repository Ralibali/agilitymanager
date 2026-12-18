import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { CompetitionPlanningLinks } from "@/components/competitions/CompetitionPlanningLinks";
import { PRIVATE_ENTRY_PATHS, PUBLIC_ROUTES } from "@/lib/routes";
import { buildCompetitionPages } from "./competitionPages";
import { buildStaticPages } from "./staticPages";

it("visar vägen till den lokala träningsloggen i kalendern även utan tävlingsdata", () => {
  const ui = renderToStaticMarkup(<MemoryRouter><CompetitionPlanningLinks /></MemoryRouter>);
  for (const html of [
    ui,
    buildCompetitionPages([]).find((p) => p.canonicalPath === "/tavlingar")!.body,
    buildStaticPages().find((p) => p.canonicalPath === "/tavlingar")!.body,
  ]) {
    expect(html).toContain("Planera ett pass i träningsloggen");
    expect(html).toContain("Passen sparas i den här webbläsaren");
    expect(html).toContain("Exportera dem om du byter enhet");
    expect(html).toMatch(/<a [^>]*href="\/traning"[^>]*>Öppna träningsloggen<\/a>/);
  }
  expect(ui).toContain('href="/banplanerare"');
  expect(PRIVATE_ENTRY_PATHS).toContain("/traning");
  expect(PUBLIC_ROUTES.some((r) => r.path === "/traning")).toBe(false);
});
