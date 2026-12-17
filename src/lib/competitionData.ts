// ── Tävlingsdata: typer, hämtning och presentationshjälp ───────────────────
import { supabase } from "@/integrations/supabase/client";
import { getCountyForLocation } from "./swedishCityCounty";
import { normalizeCounty } from "./swedishCounties";
import { buildCompetitionSlug } from "./competitionSlug";
import { localIsoDate } from "./format";

export interface AgilityCompetition {
  id: string;
  competition_name: string | null;
  club_name: string | null;
  location: string | null;
  region: string | null;
  indoor_outdoor: string | null;
  date_start: string | null;
  date_end: string | null;
  last_registration_date: string | null;
  classes_agility: string[] | null;
  classes_hopp: string[] | null;
  classes_other: string[] | null;
  judges: string[] | null;
  status: string | null;
  status_code: string | null;
  source_url: string | null;
  fetched_at: string | null;
  sport: string | null;
  source_active?: boolean;
}

export interface HoopersCompetition {
  id: string;
  competition_id: string;
  competition_name: string | null;
  club_name: string | null;
  organizer: string | null;
  location: string | null;
  county: string | null;
  date: string | null;
  type: string | null;
  classes: string[] | null;
  price_per_lopp: string | null;
  registration_opens: string | null;
  registration_closes: string | null;
  registration_status: string | null;
  contact_person: string | null;
  contact_email: string | null;
  judge: string | null;
  source_url: string | null;
  extra_info: string | null;
  fetched_at: string | null;
  source_active?: boolean;
}

/** Enhetlig vy som både agility- och hooperstävlingar mappas till. */
export interface UnifiedCompetition {
  key: string;
  id: string;
  sport: "agility" | "hoopers";
  name: string;
  club: string;
  location: string;
  county: string | null;
  dateStart: string | null;
  dateEnd: string | null;
  registrationCloses: string | null;
  registrationOpens?: string | null;
  statusCode?: string | null;
  classes: string[];
  judges: string[];
  status: string | null;
  sourceUrl: string | null;
  fetchedAt?: string | null;
  sourceActive?: boolean;
  path: string;
}

export const AGILITY_SELECT =
  "id,competition_name,club_name,location,region,indoor_outdoor,date_start,date_end,last_registration_date,classes_agility,classes_hopp,classes_other,judges,status,status_code,source_url,fetched_at,sport,source_active";

export const HOOPERS_SELECT =
  "id,competition_id,competition_name,club_name,organizer,location,county,date,type,classes,price_per_lopp,registration_opens,registration_closes,registration_status,contact_person,contact_email,judge,source_url,extra_info,fetched_at,source_active";

/** Rensar HTML/entiteter som följer med från källsidorna. */
export function stripHtml(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/<[^<>]*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Deduplicate repeated scraper labels without merging different judges. */
export function normalizeJudges(values: (string | null | undefined)[]): string[] {
  const names = values.flatMap(value => (value || '').split(/[,;\n]+/)).map(stripHtml).filter(Boolean).map(name => {
    let previous = '';
    while (previous !== name) {
      previous = name;
      // A repeated full name, e.g. "Malin Lindskog Malin Lindskog".
      name = name.replace(/^(.+?\s+.+?)\s+\1$/i, '$1');
    }
    return name;
  });
  return names.filter((name, index) => names.findIndex(other => other.toLocaleLowerCase('sv') === name.toLocaleLowerCase('sv')) === index);
}

export function agilityToUnified(c: AgilityCompetition): UnifiedCompetition {
  const name = stripHtml(c.competition_name) || "Agilitytävling";
  const club = stripHtml(c.club_name);
  const location = stripHtml(c.location);
  return {
    key: `a-${c.id}`,
    id: c.id,
    sport: "agility",
    name,
    club,
    location,
    county: normalizeCounty(c.region || getCountyForLocation(location)),
    dateStart: c.date_start,
    dateEnd: c.date_end,
    registrationCloses: c.last_registration_date,
    classes: [...(c.classes_agility ?? []), ...(c.classes_hopp ?? []), ...(c.classes_other ?? [])],
    judges: normalizeJudges(c.judges ?? []),
    status: c.status,
    statusCode: c.status_code,
    sourceUrl: c.source_url,
    fetchedAt: c.fetched_at,
    sourceActive: c.source_active,
    path: `/tavlingar/${encodeURIComponent(c.id)}/${buildCompetitionSlug({
      club,
      name,
      location,
      date: c.date_start,
    })}`,
  };
}

export function hoopersToUnified(c: HoopersCompetition): UnifiedCompetition {
  const name = stripHtml(c.competition_name) || "Hooperstävling";
  const club = stripHtml(c.club_name || c.organizer);
  const location = stripHtml(c.location);
  return {
    key: `h-${c.competition_id}`,
    id: c.competition_id,
    sport: "hoopers",
    name,
    club,
    location,
    county: normalizeCounty(c.county || getCountyForLocation(location)),
    dateStart: c.date,
    dateEnd: c.date,
    registrationCloses: c.registration_closes,
    registrationOpens: c.registration_opens,
    classes: c.classes ?? [],
    judges: normalizeJudges([c.judge]),
    status: c.registration_status,
    sourceUrl: c.source_url,
    fetchedAt: c.fetched_at,
    sourceActive: c.source_active,
    path: `/tavlingar/hoopers/${encodeURIComponent(c.competition_id)}/${buildCompetitionSlug({
      club,
      name,
      location,
      date: c.date,
    })}`,
  };
}

type CompetitionPage<T> = {
  data: T[] | null;
  error: unknown;
  count?: number | null;
};

/** Respect the server's row limit, which can be smaller than our page size. */
export async function readCompetitionPages<T extends { id: string }>(
  loadPage: (offset: number, pageSize: number) => PromiseLike<CompetitionPage<T>>,
  label: string,
): Promise<T[]> {
  const rows: T[] = [];
  const seen = new Set<string>();
  let expectedCount: number | null = null;
  for (;;) {
    const result = await loadPage(rows.length, 500);
    if (result.error) throw new Error(`${label} kunde inte hämtas. Försök igen.`, { cause: result.error });
    if (!result.data) throw new Error(`${label} saknar ett giltigt svar. Försök igen.`);
    if (result.count != null) {
      if (expectedCount !== null && expectedCount !== result.count) throw new Error(`${label} ändrades under hämtningen. Försök igen.`);
      expectedCount = result.count;
    }
    for (const row of result.data) {
      if (seen.has(row.id)) throw new Error(`${label} ändrades under hämtningen. Försök igen.`);
      seen.add(row.id);
      rows.push(row);
    }
    if (result.count != null && rows.length >= result.count) return rows;
    if (result.data.length === 0) {
      if (result.count != null && rows.length < result.count) throw new Error(`${label} kunde inte hämtas fullständigt. Försök igen.`);
      return rows;
    }
  }
}

/** Hämtar alla kommande och pågående tävlingar; delvisa källfel är fel. */
export async function fetchUpcomingCompetitions(): Promise<UnifiedCompetition[]> {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(new Date());
  const [agility, hoopers] = await Promise.all([
    readCompetitionPages<AgilityCompetition>((offset, size) => supabase
      .from("competitions")
      .select(AGILITY_SELECT, { count: "exact" })
      .eq("source_active", true)
      .or(`date_start.gte.${today},date_end.gte.${today}`)
      .order("date_start", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + size - 1), "Agilitytävlingarna"),
    readCompetitionPages<HoopersCompetition>((offset, size) => supabase
      .from("hoopers_competitions")
      .select(HOOPERS_SELECT, { count: "exact" })
      .eq("source_active", true)
      .gte("date", today)
      .order("date", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + size - 1), "Hooperstävlingarna"),
  ]);

  const list = [
    ...agility.map(agilityToUnified),
    ...hoopers.map(hoopersToUnified),
  ];
  return list.sort((a, b) => (a.dateStart ?? "").localeCompare(b.dateStart ?? ""));
}

/** Saved IDs remain readable after a source row is archived or its date passes. */
export async function fetchSavedCompetitions(keys: Iterable<string>): Promise<UnifiedCompetition[]> {
  const saved = [...new Set(keys)].filter(key => typeof key === "string" && key.length > 2);
  const agilityIds = saved.filter(key => key.startsWith("a-")).map(key => key.slice(2));
  const hoopersIds = saved.filter(key => key.startsWith("h-")).map(key => key.slice(2));
  async function agilityRows(): Promise<AgilityCompetition[]> {
    const rows: AgilityCompetition[] = [];
    for (let offset = 0; offset < agilityIds.length; offset += 25) {
      const ids = agilityIds.slice(offset, offset + 25);
      rows.push(...await readCompetitionPages<AgilityCompetition>((start, size) => supabase
        .from("competitions").select(AGILITY_SELECT, { count: "exact" }).in("id", ids)
        .order("id").range(start, start + size - 1), "Sparade agilitytävlingar"));
    }
    return rows;
  }
  async function hoopersRows(): Promise<HoopersCompetition[]> {
    const rows: HoopersCompetition[] = [];
    for (let offset = 0; offset < hoopersIds.length; offset += 25) {
      const ids = hoopersIds.slice(offset, offset + 25);
      rows.push(...await readCompetitionPages<HoopersCompetition>((start, size) => supabase
        .from("hoopers_competitions").select(HOOPERS_SELECT, { count: "exact" }).in("competition_id", ids)
        .order("id").range(start, start + size - 1), "Sparade hooperstävlingar"));
    }
    return rows;
  }
  const [agility, hoopers] = await Promise.all([agilityRows(), hoopersRows()]);
  return [...agility.map(agilityToUnified), ...hoopers.map(hoopersToUnified)]
    .sort((a, b) => (a.dateStart ?? "9999").localeCompare(b.dateStart ?? "9999"));
}

// ── Datum & presentation ───────────────────────────────────────────────────

const MONTHS = [
  "januari", "februari", "mars", "april", "maj", "juni",
  "juli", "augusti", "september", "oktober", "november", "december",
];

export function monthLabel(iso: string | null): string {
  if (!iso) return "Datum saknas";
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function shortDate(iso: string | null): { day: string; month: string } {
  if (!iso) return { day: "–", month: "" };
  const d = new Date(iso);
  return { day: String(d.getDate()), month: MONTHS[d.getMonth()].slice(0, 3) };
}

export function longDate(iso: string | null): string {
  if (!iso) return "Datum ej satt";
  return new Date(iso).toLocaleDateString("sv-SE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function dateRange(start: string | null, end: string | null): string {
  if (!start) return "Datum ej satt";
  if (!end || end === start) return longDate(start);
  return `${longDate(start)} – ${new Date(end).toLocaleDateString("sv-SE", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })}`;
}

/** Antal hela dagar kvar till ett datum (negativt = passerat). */
export function daysUntil(iso: string | null, now: Date = new Date()): number | null {
  if (!iso) return null;
  const target = new Date(`${iso.slice(0, 10)}T00:00:00`);
  // Lokal midnatt i dag — inte UTC-datumet, som släpar efter strax efter midnatt.
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export type DeadlineTone = "open" | "urgent" | "closed" | "unknown";

export interface DeadlineInfo {
  tone: DeadlineTone;
  label: string;
}

/** Beslutsstöd: hur bråttom är anmälan? */
export function deadlineInfo(registrationCloses: string | null, now: Date = new Date()): DeadlineInfo {
  const days = daysUntil(registrationCloses, now);
  if (days === null) return { tone: "unknown", label: "Anmälningsdatum saknas" };
  if (days < 0) return { tone: "closed", label: "Anmälan stängd" };
  if (days === 0) return { tone: "urgent", label: "Sista anmälningsdag i dag" };
  if (days <= 7) return { tone: "urgent", label: `Anmälan stänger om ${days} ${days === 1 ? "dag" : "dagar"}` };
  return { tone: "open", label: `Anmälan öppen — ${days} dagar kvar` };
}

const sourceLabel = (label?: string | null) => stripHtml(label).normalize("NFC").toLocaleLowerCase("sv");

type SourceRegistration = "cancelled" | "closed" | "pending" | "open" | "unknown";

export function competitionRegistrationSource(c: UnifiedCompetition): SourceRegistration {
  const values = [sourceLabel(c.status), sourceLabel(c.statusCode)];
  const has = (labels: string[]) => values.some((value) => labels.includes(value));
  if (has(["inställd", "inställd tävling", "tävlingen är inställd"])) return "cancelled";
  if (has(["stängd", "stängd för anmälan", "anmälan stängd"])) return "closed";
  if (has(["ansökt", "godkänd", "ännu inte öppen för anmälan", "inte öppen för anmälan"])) return "pending";
  if (has(["öppen", "öppen för anmälan", "anmälan öppen"])) return "open";
  return "unknown";
}

const stockholmDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" });

function dateOnly(value: string | null | undefined): string | null {
  const date = value?.slice(0, 10);
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date ? date : null;
}

export function competitionRegistration(c: UnifiedCompetition, now = new Date()): DeadlineInfo {
  if (c.sourceActive === false) return { tone: "unknown", label: "Kontrollera aktuell tävling hos arrangören" };
  const source = competitionRegistrationSource(c);
  if (source === "cancelled") return { tone: "closed", label: "Tävlingen är inställd" };
  const today = stockholmDate.format(now);
  const close = dateOnly(c.registrationCloses);
  const opens = c.sport === "hoopers" ? dateOnly(c.registrationOpens) : null;
  if (source === "closed" || (close && close < today)) return { tone: "closed", label: "Anmälan stängd" };
  if (opens && opens > today) return { tone: "unknown", label: `Anmälan öppnar ${opens}` };
  if (source === "pending") return { tone: "unknown", label: "Anmälan har inte öppnat" };
  // SHoK anger öppnings- och stängningsdag separat, till skillnad från Agida.
  const shokWindow = c.sport === "hoopers" && opens && close && opens <= today && close >= today
    && !sourceLabel(c.status);
  if (source !== "open" && !shokWindow) return { tone: "unknown", label: "Anmälningsstatus okänd" };
  if (!close) return { tone: "open", label: "Öppen enligt källan" };
  const [year, month, day] = today.split("-").map(Number);
  return deadlineInfo(close, new Date(year, month - 1, day, 12));
}

export function registrationOpen(c: UnifiedCompetition, now = new Date()): boolean {
  const tone = competitionRegistration(c, now).tone;
  return tone === "open" || tone === "urgent";
}

export function relativeUpdated(iso: string | null): string {
  if (!iso) return "Uppdateringstid okänd";
  const diffMin = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (diffMin < 60) return `Uppdaterad för ${Math.max(diffMin, 1)} min sedan`;
  const h = Math.round(diffMin / 60);
  if (h < 24) return `Uppdaterad för ${h} ${h === 1 ? "timme" : "timmar"} sedan`;
  const d = Math.round(h / 24);
  return `Uppdaterad för ${d} ${d === 1 ? "dag" : "dagar"} sedan`;
}

// ── Kalenderexport (.ics) ──────────────────────────────────────────────────

function icsEscape(text: string): string {
  return text.replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");
}

function icsDate(iso: string, addDays = 0): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + addDays);
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

/** Bygger en .ics-sträng för en tävling (heldagshändelse). */
export function buildIcs(comp: {
  id: string;
  name: string;
  club: string;
  location: string;
  dateStart: string | null;
  dateEnd: string | null;
  url: string;
  description?: string;
}): string {
  const start = comp.dateStart ?? localIsoDate();
  const end = comp.dateEnd ?? start;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AgilityManager//Tavlingskalender//SV",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${comp.id}@agilitymanager.se`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
    `DTSTART;VALUE=DATE:${icsDate(start)}`,
    `DTEND;VALUE=DATE:${icsDate(end, 1)}`,
    `SUMMARY:${icsEscape(comp.name)}`,
    `LOCATION:${icsEscape([comp.location, comp.club].filter(Boolean).join(", "))}`,
    `DESCRIPTION:${icsEscape(comp.description ?? `Tävling via AgilityManager. ${comp.url}`)}`,
    `URL:${comp.url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function downloadIcs(filename: string, ics: string): void {
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".ics") ? filename : `${filename}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
