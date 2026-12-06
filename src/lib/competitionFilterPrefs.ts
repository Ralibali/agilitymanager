/**
 * Sparar tävlingskalenderns filterval lokalt så de ligger kvar
 * när man byter flik eller startar om appen.
 */
import { normalizeCounty } from "./swedishCounties";

export type SportFilterPref = "alla" | "agility" | "hoopers";

export interface CompetitionFilterPrefs {
  sport: SportFilterPref;
  county: string;
  onlyOpen: boolean;
  onlyFavorites: boolean;
  matchOn: boolean;
}

export interface CalendarFilters extends CompetitionFilterPrefs {
  query: string;
}

const calendarParamNames = ["q", "lan", "sport", "oppna", "sparade", "hund"];

export function calendarFiltersFromSearch(params: URLSearchParams): CalendarFilters {
  if (!calendarParamNames.some((name) => params.has(name))) {
    return { ...readFilterPrefs(), query: "" };
  }
  const sport = params.get("sport");
  return {
    query: params.get("q") ?? "",
    county: normalizeCounty(params.get("lan")) ?? "alla",
    sport: sport === "agility" || sport === "hoopers" ? sport : "alla",
    onlyOpen: params.get("oppna") === "1",
    onlyFavorites: params.get("sparade") === "1",
    matchOn: params.get("hund") === "1",
  };
}

/** An explicit selection also works on a device with different saved preferences. */
export function competitionCalendarPath(
  filters: Pick<CalendarFilters, "sport" | "county" | "query"> & Partial<CompetitionFilterPrefs>,
  existingParams?: URLSearchParams,
): string {
  const params = new URLSearchParams(existingParams);
  for (const name of calendarParamNames) params.delete(name);
  params.set("sport", filters.sport);
  if (filters.query) params.set("q", filters.query);
  if (filters.county !== "alla") params.set("lan", filters.county);
  if (filters.onlyOpen) params.set("oppna", "1");
  if (filters.onlyFavorites) params.set("sparade", "1");
  if (filters.matchOn) params.set("hund", "1");
  return `/tavlingar?${params}`;
}

/** Direct detail links open the calendar even without an originating list. */
export function calendarReturnPath(state: { calendarReturnTo?: unknown } | null): string {
  const path = state?.calendarReturnTo;
  return typeof path === "string" && (path === "/tavlingar" || path.startsWith("/tavlingar?"))
    ? path
    : "/tavlingar";
}

export const DEFAULT_FILTER_PREFS: CompetitionFilterPrefs = {
  sport: "alla",
  county: "alla",
  onlyOpen: false,
  onlyFavorites: false,
  matchOn: false,
};

const KEY = "am_competition_filters";
const EVENT = "am:competition-filters";

export function sanitizeFilterPrefs(raw: unknown): CompetitionFilterPrefs {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_FILTER_PREFS };
  const v = raw as Partial<CompetitionFilterPrefs>;
  const sport: SportFilterPref =
    v.sport === "agility" || v.sport === "hoopers" || v.sport === "alla"
      ? v.sport
      : DEFAULT_FILTER_PREFS.sport;
  return {
    sport,
    county: typeof v.county === "string" && v.county ? v.county : DEFAULT_FILTER_PREFS.county,
    onlyOpen: v.onlyOpen === true,
    onlyFavorites: v.onlyFavorites === true,
    matchOn: v.matchOn === true,
  };
}

export function readFilterPrefs(): CompetitionFilterPrefs {
  if (typeof window === "undefined") return { ...DEFAULT_FILTER_PREFS };
  try {
    const raw = window.localStorage.getItem(KEY);
    return sanitizeFilterPrefs(raw ? JSON.parse(raw) : null);
  } catch {
    return { ...DEFAULT_FILTER_PREFS };
  }
}

export function writeFilterPrefs(prefs: CompetitionFilterPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* lagring kan vara blockerad – filtren gäller ändå i sessionen */
  }
  window.dispatchEvent(new CustomEvent(EVENT));
}
