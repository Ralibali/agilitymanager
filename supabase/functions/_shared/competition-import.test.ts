import { describe, expect, it, vi } from "vitest";
import { AGIDA_URL, SHOK_URL, parseAgida, parseShok as parseShokSource, sourceText, type HoopersImport } from "./competition-parsers";
import { fetchCompetitionSnapshot } from "./competition-fetch";
import { reconcileHoopers, type ExistingHoopersIdentity } from "./reconcile-hoopers";

const agilityRow = (id = "12", part = "13", dates = "2027-01-06 - 2027-01-07") => `<tr><td></td>
  <td><div id="navigation,${id},${part}">${dates}</div></td>
  <td><div>Klubb &amp; Hund<br>Vinter &#128150;<i title='Info > annat<br>med datum 2020-01-01'></i></div></td>
  <td><div>Link&#246;ping<br>Inomhus</div></td>
  <td><div><div>Ag13 AgLag</div><div>Ho23</div><div>0-klass</div></div></td>
  <td><div>Åsa A, Örjan B<br>Åsa A</div></td><td></td><td>2026-12-20</td>
  <td><span>Öppen för anmälan</span></td><td>${id}</td><td>${part}</td><td>ÖPPEN</td></tr>`;
const agida = (rows = agilityRow(), count = 1) => `<html><body><div>Antal: ${count}</div><table>${rows}</table></body></html>`;
const shok = (cards: string) => `<html><body><h3>Listar alla tävlingar i alla klasser</h3><div class="tavlingar"><ul>${cards}</ul></div></body></html>`;
const parseShok = (cards: string) => parseShokSource(shok(cards));

const shokCard = ({ name = "Trettondagsracet", day = "2027-01-06", type = "Officiell", pending = false, details = "", location = "Västerhaninge" } = {}) => `
  <li class="anmalanli infoboxDiv">${pending ? '<h4><em>Ansökt</em></h4>' : ''}
  <h4>${type} tävling - <em>${name}</em></h4><div class="anmalanbox">
  <div class="tavlingInfo"><div class="date_icon_div"><div>ONS</div><div>6</div></div>
  <div class="arr_info"><p>${location}, Stockholms län</p><p>Anordnare: Hund AB<br>Arrangerande klubb:\nSHoK</p></div></div>
  <div class="tavlingLopp"><p>Startklass: 4 lopp<br>Klass 1: 3 lopp</p></div>
  <div class="anmalanInfo"><p>Datum: ${day}<br>Pris/lopp: 100kr</p>
    <p>Anmälan öppnar: 2026-11-06<br>Anmälan stänger: <s>2026-12-20</s><br>Anmälan är förlängd t.o.m. 2026-12-23</p></div>
  <div class="anmalanKnapp">${pending ? '<h4>Ansökt</h4>' : '<button>Till anmälan</button>'}</div>
  <div class="moreInformation">${details}</div><div class="moreDetails"><p>Kontaktperson: Kontakt<br>Kontaktmail: <a>kontakt@example.org</a></p><p>Domare: Åsa Ö<br>Tävlingsledare: Någon annan</p></div>
  </div></li>`;

describe("complete competition source parsers", () => {
  it("keeps emoji and strips tooltip HTML without leaking it into the title", () => {
    expect(sourceText('<div>Hund &#128150;<i title="info<br>other > text"></i></div>')).toBe("Hund 💖");
    const [row] = parseAgida(agida());
    expect(row.competition_name).toBe("Vinter 💖");
    expect(row.club_name).toBe("Klubb & Hund");
    expect(row.location).toBe("Linköping");
    expect(row.classes_agility).toEqual(["Ag1", "Ag3"]);
    expect(row.classes_hopp).toEqual(["Ho2", "Ho3"]);
    expect(row.classes_other).toEqual(["Lag", "0-klass"]);
    expect(row.judges).toEqual(["Åsa A", "Örjan B"]);
    expect(row.date_end).toBe("2027-01-07");
  });
  it("refuses incomplete, empty, changed or invalid Agida pages", () => {
    expect(() => parseAgida(agida(agilityRow(), 2))).toThrow("Ingen delimport");
    expect(() => parseAgida(agida("", 0))).toThrow();
    expect(() => parseAgida(agida(agilityRow().replace("<td>13</td>", "<td>14</td>")))).toThrow("tabellstruktur");
    expect(() => parseAgida(agida(agilityRow("12", "13", "2027-02-31")))).toThrow("ogiltigt");
  });
  it("ignores ads and combines parts of one competition without duplicate IDs", () => {
    const rows = parseAgida(agida(agilityRow() + agilityRow("0", "0") + agilityRow("12", "14", "2027-01-08"), 2));
    expect(rows).toHaveLength(1);
    expect(rows[0].date_start).toBe("2027-01-06");
    expect(rows[0].date_end).toBe("2027-01-08");
  });
  it("reads actual SHoK cards, extended dates and open status instead of invitation fragments", () => {
    const rows = parseShok(shokCard({ details: '<p>Officiell tävling den 2020-01-01. Inofficiell tävling – exempel</p><script>const evID = 123;</script>' }));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ competition_name: "Trettondagsracet", date: "2027-01-06", location: "Västerhaninge", organizer: "Hund AB", club_name: "SHoK", registration_closes: "2026-12-23", registration_status: "Öppen", judge: "Åsa Ö" });
  });
  it("supports pending and unofficial events at the same place and date as other events", () => {
    const rows = parseShok(shokCard({ pending: true }) + shokCard({ name: "Finallopp", type: "Inofficell" }));
    expect(rows).toHaveLength(2);
    expect(rows[0].registration_status).toBe("Ansökt");
    expect(rows[1].type).toBe("Inofficiell");
    expect(rows[0].competition_id).not.toBe(rows[1].competition_id);
    expect(parseShok(shokCard({ pending: true }))[0].competition_id).toBe(parseShok(shokCard())[0].competition_id);
  });
  it("rejects one broken card rather than publishing a partial SHoK snapshot", () => {
    expect(() => parseShok(shokCard() + shokCard({ name: "Fel datum", day: "2027-02-31" }))).toThrow();
    expect(() => parseShok('<script>var evID = "Officiell tävling 2027-01-06";</script>')).toThrow();
    expect(() => parseShok(shokCard() + shokCard())).toThrow("särskiljas");
  });
  it("keeps equally named events separate when their classes differ", () => {
    const first = shokCard().replace("<br>Klass 1: 3 lopp", "");
    const second = shokCard().replace("Startklass: 4 lopp<br>", "");
    const rows = parseShok(first + second);
    expect(rows).toHaveLength(2);
    expect(rows[0].competition_id).not.toBe(rows[1].competition_id);
  });
  it("rejects truncated or filtered documents even when their first card is complete", () => {
    expect(() => parseShokSource(shokCard())).toThrow("ofullständigt");
    expect(() => parseShokSource(shok(shokCard()).replace("</body></html>", ""))).toThrow("ofullständigt");
    expect(() => parseShokSource(shok(shokCard()).replace("alla tävlingar i alla klasser", "officiella tävlingar"))).toThrow("fullständiga kalendern");
  });
});

describe("source fetch and Firecrawl fallback", () => {
  it("uses direct HTML without spending a Firecrawl request when the source works", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(agida()));
    const snapshot = await fetchCompetitionSnapshot("agility", { fetcher, firecrawlKey: "test-only-key" });
    expect(snapshot.transport).toBe("direct");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0]).toBe(AGIDA_URL);
  });
  it("uses fresh v2 raw HTML when direct HTML is incomplete", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("upstream failed", { status: 503 }))
      .mockResolvedValueOnce(Response.json({ success: true, data: { rawHtml: shok(shokCard()) } }));
    const snapshot = await fetchCompetitionSnapshot("hoopers", { fetcher, firecrawlKey: "test-only-key" });
    expect(snapshot.entries).toHaveLength(1);
    expect(snapshot.transport).toBe("firecrawl");
    const [url, options] = fetcher.mock.calls[1];
    expect(url).toBe("https://api.firecrawl.dev/v2/scrape");
    expect(JSON.parse(options!.body as string)).toMatchObject({ url: SHOK_URL, formats: ["rawHtml"], maxAge: 0, onlyMainContent: false });
  });
  it.each([401, 402, 429, 500])("reports Firecrawl HTTP %s without claiming import success", async status => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response("broken"))
      .mockResolvedValueOnce(new Response("private error details", { status }));
    await expect(fetchCompetitionSnapshot("agility", { fetcher, firecrawlKey: "test-only-key" })).rejects.toThrow(`Firecrawl HTTP ${status}`);
  });
  it("rejects a Firecrawl success envelope without raw HTML", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response("broken"))
      .mockResolvedValueOnce(Response.json({ success: true, data: { markdown: "not a calendar" } }));
    await expect(fetchCompetitionSnapshot("agility", { fetcher, firecrawlKey: "test-only-key" })).rejects.toThrow("giltigt HTML");
  });
});

describe("legacy SHoK identities", () => {
  const entry = parseShok(shokCard())[0];
  const old = (id: string, fields: Partial<ExistingHoopersIdentity> = {}): ExistingHoopersIdentity => ({ competition_id: id, date: entry.date, competition_name: entry.competition_name, location: "Onsdag\n Västerhaninge", organizer: "Hund AB", source_url: SHOK_URL, source_active: true, ...fields });
  it("preserves the original saved ID and records the misparsed duplicate as an alias", () => {
    const [result] = reconcileHoopers([entry], [old("old-correct"), old("old-wrong", { competition_name: "Hooperstävling Trettondagsracet", location: "Trettondagsracet" })]);
    expect(result.competition_id).toBe("old-correct");
    expect(result.alias_ids).toEqual(["old-wrong"]);
  });
  it("never merges ambiguous same-venue events or other sources", () => {
    const other = { ...entry, competition_name: "Annan tävling", competition_id: "different" } as HoopersImport;
    const ambiguous = old("ambiguous", { competition_name: "Hooperstävling Västerhaninge" });
    const rows = reconcileHoopers([entry, other], [ambiguous, old("third-party", { source_url: "https://example.org" })]);
    expect(rows.map(row => row.competition_id)).toEqual([entry.competition_id, "different"]);
    expect(rows.every(row => row.alias_ids.length === 0)).toBe(true);
  });
  it("is idempotent when the new identity already exists", () => {
    const [result] = reconcileHoopers([entry], [old("old-correct"), old(entry.competition_id)]);
    expect(result.competition_id).toBe(entry.competition_id);
    expect(result.alias_ids).toEqual(["old-correct"]);
  });
  it("does not take over a same-name event held by another organizer in another town", () => {
    const [result] = reconcileHoopers([entry], [old("unrelated", { location: "Motala", organizer: "Annan klubb" })]);
    expect(result.competition_id).toBe(entry.competition_id);
    expect(result.alias_ids).toEqual([]);
  });
  it("does not merge different real towns even when the organizer name is the same", () => {
    for (const organizer of ["Hund AB", "SHoK"]) {
      const current = { ...entry, organizer };
      const [result] = reconcileHoopers([current], [old("different-town", { location: "Motala", organizer })]);
      expect(result.competition_id).toBe(entry.competition_id);
      expect(result.alias_ids).toEqual([]);
    }
  });
});
