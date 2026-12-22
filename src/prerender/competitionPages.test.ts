import { describe, expect, it } from "vitest";
import { buildCompetitionPages, esc, renderPage, sitemapUrls } from "./competitionPages";
import { agilityToUnified, hoopersToUnified, type HoopersCompetition, type UnifiedCompetition } from "@/lib/competitionData";

const NOW = new Date("2026-09-29T12:00:00");

function comp(patch: Partial<UnifiedCompetition>): UnifiedCompetition {
  return {
    key: "a-1",
    id: "1",
    sport: "agility",
    name: "Höstagility",
    club: "Kungälvs BK",
    location: "Kungälv",
    county: "Västra Götalands",
    dateStart: "2026-10-10",
    dateEnd: null,
    registrationCloses: "2026-10-01",
    classes: ["Ag1", "Hopp1"],
    judges: ["Anna Andersson"],
    status: null,
    sourceUrl: "https://example.org/anmalan",
    path: "/tavlingar/1/kungalvs-bk-hostagility-2026-10-10",
    ...patch,
  };
}

const TEMPLATE = `<!doctype html><html><head><meta name="description" content="Start" /><meta name="robots" content="index,follow" /><link rel="canonical" href="https://agilitymanager.se/" /><meta property="og:title" content="Start" /><meta property="og:image" content="https://agilitymanager.se/og-image.png" /><title>Start</title></head><body><div id="root"></div></body></html>`;

describe("buildCompetitionPages", () => {
  const comps = [
    comp({}),
    comp({ key: "h-9", id: "9", sport: "hoopers", name: "Hoopers <3", club: "Malmö HK", location: "Malmö", county: "Skåne", path: "/tavlingar/hoopers/9/malmo-hk" }),
    comp({ key: "a-x", id: "x y", path: "/tavlingar/x%20y/konstig" }),
  ];
  const pages = buildCompetitionPages(comps, NOW);
  const byPath = new Map(pages.map((p) => [p.canonicalPath, p]));

  it("skapar kalender, klubbkatalog, alla län, varje klubb och varje tävling", () => {
    expect(byPath.has("/tavlingar")).toBe(true);
    expect(byPath.has("/klubbar")).toBe(true);
    expect(byPath.has("/tavlingar/lan/skane")).toBe(true);
    expect(byPath.has("/tavlingar/lan/gotlands")).toBe(true);
    expect(byPath.has("/tavlingar/klubb/kungalvs-bk")).toBe(true);
    expect(byPath.has("/tavlingar/1/kungalvs-bk-hostagility-2026-10-10")).toBe(true);
    expect(byPath.has("/tavlingar/hoopers/9/malmo-hk")).toBe(true);
  });

  it("hoppar över tävlingar med ovanliga tecken i adressen", () => {
    expect([...byPath.keys()].some((p) => p.includes("%"))).toBe(false);
  });

  it("visar bara arrangörens grenar och leder från kalendern till träningen", () => {
    const agility = byPath.get("/tavlingar/klubb/kungalvs-bk")!;
    expect(agility.title).toBe("Kungälvs BK – agilitytävlingar i Kungälv | AgilityManager");
    expect(agility.description).not.toContain("hoopers");
    expect(agility.body).toContain(agility.description);
    expect(agility.body).toContain('<a href="/traning">Planera ett träningspass</a>');
    expect(byPath.get("/tavlingar/klubb/malmo-hk")!.title).toContain("hooperstävlingar i Malmö");
  });

  it.each(["Göteborg", "  "])("anger ingen gemensam ort när nästa ort är '%s'", (location) => {
    const mixed = buildCompetitionPages([comp({}), comp({ sport: "hoopers", location })], NOW)
      .find((page) => page.canonicalPath === "/tavlingar/klubb/kungalvs-bk")!;
    expect(mixed.title).toBe("Kungälvs BK – agility- och hooperstävlingar | AgilityManager");
    expect(mixed.description).not.toContain("i Kungälv");
  });

  it("visar bara startår i respektive lista vid årsskiftet", () => {
    const mixed = buildCompetitionPages([
      comp({ county: "Skåne", dateStart: "2027-02-05" }),
      comp({ county: "Skåne", dateStart: "2027-01-19" }),
      comp({ dateStart: "2026-12-27" }),
    ], NOW);
    const titles = new Map(mixed.map((p) => [p.canonicalPath, p.title]));
    expect(titles.get("/tavlingar")).toBe("Tävlingskalender agility & hoopers 2026–2027 | AgilityManager");
    expect(titles.get("/tavlingar/lan/skane")).toBe("Agilitytävlingar i Skåne län 2027 | AgilityManager");
    expect(titles.get("/tavlingar/lan/vastra-gotalands")).toContain("län 2026 |");
    expect(titles.get("/tavlingar/lan/gotlands")).toContain("län 2026 |");
  });

  it("visar båda grenarna och undviker att ange mellanliggande år utan tävling", () => {
    const mixed = buildCompetitionPages([comp({}), comp({ sport: "hoopers", dateStart: "2028-01-03" })], NOW);
    const county = mixed.find((p) => p.canonicalPath === "/tavlingar/lan/vastra-gotalands")!;
    expect(county.title).toBe("Agility och hoopers i Västra Götalands län 2026, 2028 | AgilityManager");
    expect(county.jsonLd?.name).toBe(county.title);
  });

  it("länssidan listar bara länets tävlingar och har årtal i titeln", () => {
    const skane = byPath.get("/tavlingar/lan/skane")!;
    expect(skane.title).toBe("Hooperstävlingar i Skåne län 2026 | AgilityManager");
    expect(skane.body).toContain("Hoopers &lt;3");
    expect(skane.body).not.toContain("Höstagility");
    expect(byPath.get("/tavlingar/lan/gotlands")!.body).toContain("Inga kommande tävlingar");
  });

  it("källänken lovar inte anmälan och en inställd tävling märks ut", () => {
    const cancelled = comp({ status: "Inställd", statusCode: "ÖPPEN" });
    const details = buildCompetitionPages([cancelled], NOW).find((p) => p.canonicalPath === cancelled.path)!;
    expect(details.body).toContain("Tävlingen är inställd");
    expect(details.body).toContain("Visa i Agida");
    expect(details.body).not.toContain("Till anmälan");
    expect(details.jsonLd?.eventStatus).toBe("https://schema.org/EventCancelled");
  });

  it("anger källans hämtningstid i svensk tid även före JavaScript", () => {
    const row = comp({ fetchedAt: "2026-09-29T04:30:00Z" });
    const detail = buildCompetitionPages([row], NOW).find((p) => p.canonicalPath === row.path)!;
    expect(detail.body).toContain("Senast hämtat");
    expect(detail.body).toContain("06:30");
    expect(byPath.get(row.path)?.body).toContain("Tidpunkt saknas");
  });

  it("tävlingssidan har fakta, länkar och SportsEvent-data", () => {
    const page = byPath.get("/tavlingar/1/kungalvs-bk-hostagility-2026-10-10")!;
    expect(page.body).toContain("<h1>Höstagility</h1>");
    expect(page.body).toContain("Ag1, Hopp1");
    expect(page.body).toContain('href="/tavlingar/klubb/kungalvs-bk"');
    expect(page.body).toContain('href="/tavlingar/lan/vastra-gotalands"');
    expect(page.jsonLd).toMatchObject({ "@type": "SportsEvent", startDate: "2026-10-10", sport: "Dog agility" });
  });
});

describe("county pages for verified compound competition venues", () => {
  it("lists both Fagersta events in Västmanland only and keeps their detail URLs", () => {
    const comps = [
      { id: "10257", competition_name: "agility 2X2", date_start: "2026-12-26", classes_agility: ["Ag2"] },
      { id: "10258", competition_name: "Hopp 2X2", date_start: "2026-12-27", classes_hopp: ["Ho2"] },
    ].map((row) => agilityToUnified({
      club_name: "Fagersta KK", location: "Nordansjö, Norberg", region: null,
      indoor_outdoor: "Inomhus", date_end: null, last_registration_date: "2026-12-10",
      classes_agility: null, classes_hopp: null, classes_other: null, judges: null,
      status: null, status_code: null, source_url: null, fetched_at: null, sport: "agility",
      ...row,
    }));

    const pages = buildCompetitionPages(comps, new Date("2026-12-14T12:00:00+01:00"));
    const byPath = new Map(pages.map((page) => [page.canonicalPath, page]));
    for (const [index, comp] of comps.entries()) {
      expect(comp.county).toBe("Västmanlands");
      expect(comp.path).toBe(`/tavlingar/${10257 + index}/fagersta-kk-nordansjo-norberg-2026-12-${26 + index}`);
      expect(byPath.get("/tavlingar/lan/vastmanlands")?.body).toContain(`href="${comp.path}"`);
      expect(byPath.get("/tavlingar/lan/vasternorrlands")?.body).not.toContain(comp.path);
      expect(byPath.get(comp.path)?.body).toContain('href="/tavlingar/lan/vastmanlands"');
    }
  });

  it("does not override a county supplied by the source", () => {
    const event = hoopersToUnified({
      competition_id: "explicit-source-county",
      location: "Kinnared",
      county: "Hallands län",
    } as HoopersCompetition);
    expect(event.county).toBe("Hallands");
  });
});

describe("renderPage", () => {
  const html = renderPage(TEMPLATE, {
    title: 'Tävling "A" & B',
    description: "Beskrivning <b>",
    canonicalPath: "/tavlingar/lan/skane",
    body: "<main><h1>Skåne</h1></main>",
    jsonLd: { name: "</script><script>alert(1)</script>" },
  });

  it("ersätter titel, beskrivning och canonical men behåller og:image", () => {
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html).toContain("<title>Tävling &quot;A&quot; &amp; B</title>");
    expect(html).toContain('content="Beskrivning &lt;b&gt;"');
    expect(html).toContain('<link rel="canonical" href="https://agilitymanager.se/tavlingar/lan/skane">');
    expect(html).not.toContain('href="https://agilitymanager.se/"');
    expect(html).toContain("og-image.png");
    expect(html.match(/name="description"/g)).toHaveLength(1);
  });

  it("lägger innehållet i #root och kan inte bryta sig ur JSON-LD", () => {
    expect(html).toContain('<div id="root"><main><h1>Skåne</h1></main></div>');
    expect(html).not.toContain("</script><script>alert");
  });
});

describe("sitemapUrls", () => {
  it("lägger bara till adresser som saknas", () => {
    const pages = buildCompetitionPages([comp({})], NOW);
    const extra = sitemapUrls(pages, "<loc>https://agilitymanager.se/tavlingar</loc>");
    expect(extra).not.toContain("<loc>https://agilitymanager.se/tavlingar</loc>");
    expect(extra).toContain("<loc>https://agilitymanager.se/tavlingar/klubb/kungalvs-bk</loc>");
  });
});

describe("esc", () => {
  it("escapar HTML-tecken", () => {
    expect(esc(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
});
