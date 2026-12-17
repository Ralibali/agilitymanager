import { describe, expect, it } from "vitest";
import { daysUntil, deadlineInfo, normalizeJudges, agilityToUnified, hoopersToUnified, competitionRegistration, registrationOpen, readCompetitionPages, type AgilityCompetition, type HoopersCompetition } from "./competitionData";
import { localIsoDate } from "./format";

describe("datum i lokal tid", () => {
  // 6 oktober kl. 00:30 lokal tid — i UTC är det fortfarande 5 oktober i
  // tidszoner öster om Greenwich (t.ex. Sverige).
  const justAfterMidnight = new Date(2026, 9, 6, 0, 30);

  it("localIsoDate ger det lokala datumet", () => {
    expect(localIsoDate(justAfterMidnight)).toBe("2026-10-06");
  });

  it("daysUntil räknar från lokal midnatt", () => {
    expect(daysUntil("2026-10-06", justAfterMidnight)).toBe(0);
    expect(daysUntil("2026-10-05", justAfterMidnight)).toBe(-1);
    expect(daysUntil("2026-10-13", justAfterMidnight)).toBe(7);
  });

  it("en anmälan som stängde i går visas som stängd strax efter midnatt", () => {
    expect(deadlineInfo("2026-10-05", justAfterMidnight).tone).toBe("closed");
    expect(deadlineInfo("2026-10-06", justAfterMidnight).label).toBe("Sista anmälningsdag i dag");
  });
});

describe("all competition pages and explicit failures", () => {
  it("loads past both old limits and a smaller server page limit", async () => {
    const source = Array.from({ length: 701 }, (_, i) => ({ id: String(i) }));
    const offsets: number[] = [];
    const rows = await readCompetitionPages(async offset => {
      offsets.push(offset);
      return { data: source.slice(offset, offset + 100), count: source.length, error: null };
    }, "Tävlingarna");
    expect(rows).toHaveLength(701);
    expect(offsets).toEqual([0, 100, 200, 300, 400, 500, 600, 700]);
  });
  it("does not return a partial calendar when a later page fails", async () => {
    await expect(readCompetitionPages(async offset => offset === 0
      ? { data: [{ id: "1" }], count: 2, error: null }
      : { data: null, count: null, error: { message: "unavailable" } }, "Hooperstävlingarna"))
      .rejects.toThrow("Hooperstävlingarna kunde inte hämtas");
  });
  it("rejects unexpected empty pages and repeated IDs instead of looping or hiding missing rows", async () => {
    await expect(readCompetitionPages(async () => ({ data: [], count: 10, error: null }), "Tävlingarna"))
      .rejects.toThrow("fullständigt");
    await expect(readCompetitionPages(async () => ({ data: [{ id: "1" }], count: 2, error: null }), "Tävlingarna"))
      .rejects.toThrow("ändrades");
  });
  it("distinguishes a valid empty calendar from a missing response", async () => {
    await expect(readCompetitionPages(async () => ({ data: [], count: 0, error: null }), "Tävlingarna")).resolves.toEqual([]);
    await expect(readCompetitionPages(async () => ({ data: null, error: null }), "Tävlingarna")).rejects.toThrow("giltigt svar");
  });
  it("retries instead of returning pages from two different source snapshots", async () => {
    await expect(readCompetitionPages(async offset => offset === 0
      ? { data: [{ id: "1" }], count: 2, error: null }
      : { data: [], count: 1, error: null }, "Tävlingarna")).rejects.toThrow("ändrades");
  });
  it("retains freshness and does not advertise an archived source row as open", () => {
    const comp = agilityToUnified({ id: "42", source_active: false, fetched_at: "2026-12-06T05:00:00Z", status: "Öppen", status_code: "ÖPPEN" } as AgilityCompetition);
    expect(comp.fetchedAt).toBe("2026-12-06T05:00:00Z");
    expect(comp.sourceActive).toBe(false);
    expect(competitionRegistration(comp).tone).toBe("unknown");
    expect(registrationOpen(comp)).toBe(false);
  });
});


describe('domarnamn från tävlingskällor', () => {
  it('deduplicerar den upprepade källetiketten på tävling 10144', () => {
    const comp = agilityToUnified({ id: '10144', judges: ['Malin Lindskog Malin Lindskog'] } as AgilityCompetition);
    expect(comp.judges).toEqual(['Malin Lindskog']);
  });
  it('rensar HTML, whitespace och dubletter men bevarar olika domare', () => {
    expect(normalizeJudges(['<b>Malin Lindskog</b>', ' malin  lindskog ', 'Anna Svensson; Anna Andersson'])).toEqual(['Malin Lindskog', 'Anna Svensson', 'Anna Andersson']);
    expect(normalizeJudges([null, ''])).toEqual([]);
  });
});

describe("tävlingskällans anmälningsstatus", () => {
  const now = new Date("2026-12-05T13:00:00Z");
  const a = (status: string | null, status_code: string | null, last_registration_date: string | null = "2026-12-27") =>
    agilityToUnified({ id: "agida", status, status_code, last_registration_date } as AgilityCompetition);
  const h = (registration_status: string | null, registration_opens: string | null, registration_closes: string | null) =>
    hoopersToUnified({ competition_id: "shok", registration_status, registration_opens, registration_closes } as HoopersCompetition);

  it("ett giltigt sista datum räcker inte för Agida", () => {
    expect(registrationOpen(a("Ansökt", "ANSÖKT", "2027-01-17"), now)).toBe(false);
    expect(registrationOpen(a("Godkänd", "GODKÄND"), now)).toBe(false);
    expect(registrationOpen(a(null, null), now)).toBe(false);
    expect(registrationOpen(a(null, null, null), now)).toBe(false);
  });

  it("Agidas öppetstatus fungerar även när sista dagen saknas, men inte efter sista dagen", () => {
    expect(registrationOpen(a("Öppen för anmälan", "ÖPPEN"), now)).toBe(true);
    expect(competitionRegistration(a(null, "ÖPPEN", null), now).label).toBe("Öppen enligt källan");
    expect(registrationOpen(a(null, "ÖPPEN", "2026-12-04"), now)).toBe(false);
    expect(competitionRegistration(a(null, "ÖPPEN", "2026-02-31"), now).label).toBe("Öppen enligt källan");
  });

  it("stängd, inställd eller ej öppnad slår motsägande öppen kod", () => {
    expect(registrationOpen(a("Stängd för anmälan", "ÖPPEN"), now)).toBe(false);
    expect(competitionRegistration(a("Inställd", "ÖPPEN"), now).label).toBe("Tävlingen är inställd");
    expect(registrationOpen(a("Ännu inte öppen för anmälan", "ÖPPEN"), now)).toBe(false);
  });

  it("SHoK använder båda datumen och respekterar sin egen explicit stängda status", () => {
    expect(registrationOpen(h(null, "2026-12-05", "2026-12-05"), now)).toBe(true);
    expect(registrationOpen(h(null, "2026-12-06", "2026-12-28"), now)).toBe(false);
    expect(registrationOpen(h(null, null, "2026-12-28"), now)).toBe(false);
    expect(registrationOpen(h("Anmälan stängd", "2026-11-06", "2026-12-23"), now)).toBe(false);
    expect(registrationOpen(h("Ännu inte öppen för anmälan", "2026-11-06", "2026-12-23"), now)).toBe(false);
  });

  it("byter till stängt vid svensk midnatt oavsett systemets tidszon", () => {
    const comp = a("Öppen för anmälan", "ÖPPEN", "2026-12-05");
    expect(competitionRegistration(comp, new Date("2026-12-05T22:59:59Z")).tone).toBe("urgent");
    expect(competitionRegistration(comp, new Date("2026-12-05T23:00:00Z")).tone).toBe("closed");
  });
});
