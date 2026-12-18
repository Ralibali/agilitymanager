// ── Matchning av tävlingar mot hundens klass och storlek ───────────────────
import { useCallback, useEffect, useState } from "react";
import type { UnifiedCompetition } from "./competitionData";
import { agilityWithersLabel, individualJumpLabel, nollklassHeightLabel, XL_NOLLKLASS_NOTE, XL_TRANSITION_NOTE } from "@/features/course-planner-v2/rules/agilitySizeGuidance";

export type MatchSport = "agility" | "hoopers";
export type SizeClass = "XS" | "S" | "M" | "L" | "XL";
/** Svensk agilitys fem storleksklasser (SAgiK 2022–2026 §2.1). */
export const SIZE_CLASS_KEYS: readonly SizeClass[] = ["XS", "S", "M", "L", "XL"];
export type HoopersSize = "Small" | "Large";

/** Klassnivåer som förekommer i den hämtade tävlingsdatan. */
export const AGILITY_LEVELS = ["Nollklass", "Klass 1", "Klass 2", "Klass 3"] as const;
export const HOOPERS_LEVELS = ["Startklass", "Klass 1", "Klass 2", "Klass 3"] as const;

export type AgilityLevel = (typeof AGILITY_LEVELS)[number];
export type HoopersLevel = (typeof HOOPERS_LEVELS)[number];

export interface DogProfile {
  name: string;
  sport: MatchSport;
  agilityLevel: AgilityLevel;
  hoopersLevel: HoopersLevel;
  size: SizeClass;
}

export const DEFAULT_DOG_PROFILE: DogProfile = {
  name: "",
  sport: "agility",
  agilityLevel: "Klass 1",
  hoopersLevel: "Startklass",
  size: "M",
};

/** SAgiK:s regler för 2027–2031 gäller från och med den 1 januari 2027, svensk tid. */
const RULES_2027_START = Date.parse("2027-01-01T00:00:00+01:00");
const usesRules2027 = (date: Date) => date.getTime() >= RULES_2027_START;

/** Hopphöjden för storleksklass och klassnivå vid `date`. */
export function jumpHeightLabel(size: SizeClass, level: AgilityLevel = "Klass 2", date = new Date()): string {
  const rules2027 = usesRules2027(date);
  if (level === "Nollklass") return nollklassHeightLabel(size, rules2027);
  return individualJumpLabel(size, level === "Klass 1" ? 1 : level === "Klass 2" ? 2 : 3, rules2027);
}

export function withersLabel(size: SizeClass, date = new Date()): string {
  return agilityWithersLabel(size, usesRules2027(date));
}

/** Profilen sparar vald storlek, inte ett verifierat mätintyg. Ändra den aldrig automatiskt. */
export function xlProfileNotice(dog: DogProfile, date = new Date()): string | null {
  if (dog.sport !== "agility" || dog.size !== "XL" || !usesRules2027(date)) return null;
  return dog.agilityLevel === "Nollklass" ? `${XL_TRANSITION_NOTE} ${XL_NOLLKLASS_NOTE}` : XL_TRANSITION_NOTE;
}

/**
 * Hoopers har bara Small (under 40 cm) och Large (SHoK §2.1). Medium-hundar
 * (35–42,9 cm) kan hamna i båda — mankhöjden avgör.
 */
export function hoopersSizeFor(size: SizeClass): HoopersSize | "Small eller Large" {
  if (size === "XS" || size === "S") return "Small";
  if (size === "M") return "Small eller Large";
  return "Large";
}

const AGILITY_TOKENS: Record<AgilityLevel, string[]> = {
  Nollklass: ["0-klass", "0klass", "nollklass"],
  "Klass 1": ["ag1", "ho1", "klass 1", "kl1"],
  "Klass 2": ["ag2", "ho2", "klass 2", "kl2"],
  "Klass 3": ["ag3", "ho3", "klass 3", "kl3", "lag"],
};

const HOOPERS_TOKENS: Record<HoopersLevel, string[]> = {
  Startklass: ["startklass", "start"],
  "Klass 1": ["klass 1", "kl 1", "k1"],
  "Klass 2": ["klass 2", "kl 2", "k2"],
  "Klass 3": ["klass 3", "kl 3", "k3"],
};

export interface MatchResult {
  /** Tävlingen har minst en klass som hunden får starta i. */
  matches: boolean;
  /** Klasserna i tävlingen som matchar hundens nivå. */
  matchedClasses: string[];
  /** Sant när tävlingen saknar klassinformation och därför inte kan bedömas. */
  unknownClasses: boolean;
}

/** Avgör om en tävling passar hundens sport och klassnivå. */
export function matchCompetition(comp: UnifiedCompetition, dog: DogProfile): MatchResult {
  if (comp.sport !== dog.sport) {
    return { matches: false, matchedClasses: [], unknownClasses: false };
  }

  const tokens =
    dog.sport === "agility" ? AGILITY_TOKENS[dog.agilityLevel] : HOOPERS_TOKENS[dog.hoopersLevel];

  const classes = comp.classes.filter((c) => c.trim().length > 0);
  if (classes.length === 0) {
    return { matches: true, matchedClasses: [], unknownClasses: true };
  }

  const matchedClasses = classes.filter((c) => {
    const value = c.toLowerCase().trim();
    return tokens.some((t) => value === t || value.includes(t));
  });

  return { matches: matchedClasses.length > 0, matchedClasses, unknownClasses: false };
}

/** Filtrerar en lista tävlingar till dem hunden kan starta i. */
export function filterMatching(
  list: UnifiedCompetition[],
  dog: DogProfile,
): UnifiedCompetition[] {
  return list.filter((c) => matchCompetition(c, dog).matches);
}

// ── Lokal lagring av hundprofiler ──────────────────────────────────────────

const STORAGE_KEY = "am_match_dog_profile";
const STORE_KEY = "am_match_dog_profiles";
const EVENT = "am:dog-profile";
export const DOG_PROFILE_STORAGE_ERROR_EVENT = "am:dog-profile-storage-error";
export const MAX_DOG_PROFILES = 6;

/** En sparad matchningsprofil. Flera per användare, en är aktiv. */
export interface SavedDogProfile extends DogProfile {
  id: string;
}

export interface DogProfileStore {
  profiles: SavedDogProfile[];
  activeId: string;
  /** Tidpunkt (ms) för senaste ändringen — används vid synk mellan enheter. */
  updatedAt?: number;
}

// Keep failed edits for this page session, including edits from another mounted
// profile control. Reading the old storage value must not erase the user's input.
let unsavedProfileStore: DogProfileStore | null = null;

export function hasUnsavedDogProfiles(): boolean {
  return unsavedProfileStore !== null;
}

function newId(): string {
  return `dp_${Math.random().toString(36).slice(2, 10)}`;
}

export function createProfile(patch: Partial<DogProfile> = {}): SavedDogProfile {
  return { ...DEFAULT_DOG_PROFILE, ...patch, id: newId() };
}

/** Etikett som alltid är läsbar även när namnet saknas. */
export function profileLabel(profile: DogProfile, index: number): string {
  return profile.name.trim() || `Profil ${index + 1}`;
}

/** En profil från lagring eller konto: okända värden ersätts med standard. */
function sanitizeProfile(raw: Partial<SavedDogProfile> | null | undefined): SavedDogProfile {
  const p = { ...DEFAULT_DOG_PROFILE, ...(raw ?? {}) };
  return {
    name: typeof p.name === "string" ? p.name.slice(0, 60) : "",
    sport: p.sport === "hoopers" ? "hoopers" : "agility",
    agilityLevel: AGILITY_LEVELS.includes(p.agilityLevel) ? p.agilityLevel : DEFAULT_DOG_PROFILE.agilityLevel,
    hoopersLevel: HOOPERS_LEVELS.includes(p.hoopersLevel) ? p.hoopersLevel : DEFAULT_DOG_PROFILE.hoopersLevel,
    size: SIZE_CLASS_KEYS.includes(p.size) ? p.size : DEFAULT_DOG_PROFILE.size,
    id: typeof raw?.id === "string" && raw.id ? raw.id : newId(),
  };
}

/** Läser in och rensar upp en lagrad profillista (lokal eller från kontot). */
export function sanitizeStore(raw: unknown): DogProfileStore | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<DogProfileStore>;
  if (!Array.isArray(value.profiles) || value.profiles.length === 0) return null;
  const profiles = value.profiles
    .slice(0, MAX_DOG_PROFILES)
    .map((p) => sanitizeProfile(p));
  const activeId = profiles.some((p) => p.id === value.activeId)
    ? (value.activeId as string)
    : profiles[0].id;
  const updatedAt = typeof value.updatedAt === "number" ? value.updatedAt : undefined;
  return { profiles, activeId, updatedAt };
}

export function readProfileStore(): DogProfileStore {
  if (unsavedProfileStore) return unsavedProfileStore;
  if (typeof window === "undefined") {
    const first = createProfile();
    return { profiles: [first], activeId: first.id };
  }
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    const parsed = sanitizeStore(raw ? JSON.parse(raw) : null);
    if (parsed) return parsed;
    // Migrering från den tidigare enskilda profilen.
    const legacy = window.localStorage.getItem(STORAGE_KEY);
    if (legacy) {
      const first = createProfile(JSON.parse(legacy) as Partial<DogProfile>);
      return { profiles: [first], activeId: first.id };
    }
  } catch {
    /* trasig lagring – börja om med en tom profil */
  }
  const first = createProfile();
  return { profiles: [first], activeId: first.id };
}

export function writeProfileStore(
  store: DogProfileStore,
  options: { keepTimestamp?: boolean } = {},
): boolean {
  if (typeof window === "undefined") return false;
  const stamped: DogProfileStore = options.keepTimestamp
    ? store
    : { ...store, updatedAt: Date.now() };
  try {
    const serialized = JSON.stringify(stamped);
    window.localStorage.setItem(STORE_KEY, serialized);
    if (window.localStorage.getItem(STORE_KEY) !== serialized) {
      throw new Error("Hundprofilen kunde inte sparas på den här enheten.");
    }
  } catch {
    unsavedProfileStore = stamped;
    window.dispatchEvent(new CustomEvent(DOG_PROFILE_STORAGE_ERROR_EVENT));
    return false;
  }
  unsavedProfileStore = null;
  // The compatibility copy is optional once the full profile store is saved.
  try {
    const active = stamped.profiles.find((p) => p.id === stamped.activeId);
    if (active) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(active));
  } catch { /* The full profile store above remains durable. */ }
  window.dispatchEvent(new CustomEvent(EVENT));
  return true;
}

export function activeProfile(store: DogProfileStore): SavedDogProfile {
  return store.profiles.find((p) => p.id === store.activeId) ?? store.profiles[0];
}

export function readDogProfile(): DogProfile {
  return activeProfile(readProfileStore());
}

/** Uppdaterar den aktiva profilen. */
export function patchActive(store: DogProfileStore, patch: Partial<DogProfile>): DogProfileStore {
  return {
    ...store,
    profiles: store.profiles.map((p) => (p.id === store.activeId ? { ...p, ...patch } : p)),
  };
}

export function addProfile(store: DogProfileStore, patch: Partial<DogProfile> = {}): DogProfileStore {
  if (store.profiles.length >= MAX_DOG_PROFILES) return store;
  const created = createProfile(patch);
  return { profiles: [...store.profiles, created], activeId: created.id };
}

/** Duplicerar en profil så man snabbt kan skapa en variant. */
export function duplicateProfile(store: DogProfileStore, id: string): DogProfileStore {
  const source = store.profiles.find((p) => p.id === id);
  if (!source) return store;
  return addProfile(store, { ...source, name: source.name.trim() ? `${source.name} (kopia)` : "" });
}

export function removeProfile(store: DogProfileStore, id: string): DogProfileStore {
  if (store.profiles.length <= 1) return store;
  const profiles = store.profiles.filter((p) => p.id !== id);
  const activeId = profiles.some((p) => p.id === store.activeId) ? store.activeId : profiles[0].id;
  return { profiles, activeId };
}

export function selectProfile(store: DogProfileStore, id: string): DogProfileStore {
  return store.profiles.some((p) => p.id === id) ? { ...store, activeId: id } : store;
}

/** Hundprofiler som sparas lokalt i webbläsaren, inget konto krävs. */
export function useDogProfile() {
  const [store, setStore] = useState<DogProfileStore>(() => {
    const first = createProfile();
    return { profiles: [first], activeId: first.id };
  });
  const [storageError, setStorageError] = useState(hasUnsavedDogProfiles);

  useEffect(() => {
    const sync = () => {
      setStore(readProfileStore());
      setStorageError(hasUnsavedDogProfiles());
    };
    queueMicrotask(sync);
    window.addEventListener(EVENT, sync);
    window.addEventListener(DOG_PROFILE_STORAGE_ERROR_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener(DOG_PROFILE_STORAGE_ERROR_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const commit = useCallback((next: DogProfileStore) => {
    const saved = writeProfileStore(next);
    setStore(readProfileStore());
    setStorageError(!saved);
  }, []);

  const retrySave = useCallback(() => {
    const saved = writeProfileStore(readProfileStore(), { keepTimestamp: true });
    setStore(readProfileStore());
    setStorageError(!saved);
  }, []);

  const update = useCallback(
    (patch: Partial<DogProfile>) => commit(patchActive(readProfileStore(), patch)),
    [commit],
  );
  const select = useCallback((id: string) => commit(selectProfile(readProfileStore(), id)), [commit]);
  const add = useCallback(() => commit(addProfile(readProfileStore())), [commit]);
  const duplicate = useCallback(
    (id: string) => commit(duplicateProfile(readProfileStore(), id)),
    [commit],
  );
  const remove = useCallback((id: string) => commit(removeProfile(readProfileStore(), id)), [commit]);
  /** Lägger till en profil från t.ex. en vän i den egna listan. */
  const importProfile = useCallback(
    (patch: Partial<DogProfile>) => {
      const next = addProfile(readProfileStore(), patch);
      commit(next);
      return next.activeId;
    },
    [commit],
  );

  return {
    profile: activeProfile(store),
    profiles: store.profiles,
    activeId: store.activeId,
    storageError,
    retrySave,
    update,
    select,
    add,
    duplicate,
    remove,
    importProfile,
    canAdd: store.profiles.length < MAX_DOG_PROFILES,
  };
}


// ── Förklaring: varför matchar tävlingen? ──────────────────────────────────

export type ReasonState = "ok" | "no" | "unknown";

export interface MatchReason {
  key: "sport" | "class" | "size";
  state: ReasonState;
  label: string;
  detail: string;
}

export interface MatchExplanation extends MatchResult {
  reasons: MatchReason[];
  summary: string;
}

/** Matchningen gäller tävlingsdagen, inte dagen då kalendern öppnas. */
function competitionRuleDate(comp: UnifiedCompetition): Date {
  const date = comp.dateStart ? new Date(`${comp.dateStart.slice(0, 10)}T12:00:00+01:00`) : new Date();
  return Number.isFinite(date.getTime()) ? date : new Date();
}

/** Bygger en läsbar förklaring till varför en tävling matchar hunden eller inte. */
export function explainMatch(comp: UnifiedCompetition, dog: DogProfile): MatchExplanation {
  const result = matchCompetition(comp, dog);
  const dogName = dog.name.trim() || "din hund";
  const level = dog.sport === "agility" ? dog.agilityLevel : dog.hoopersLevel;
  const classes = comp.classes.filter((c) => c.trim().length > 0);

  const sportOk = comp.sport === dog.sport;
  const date = competitionRuleDate(comp);
  const xlNotice = xlProfileNotice(dog, date);
  const reasons: MatchReason[] = [
    {
      key: "sport",
      state: sportOk ? "ok" : "no",
      label: "Sport",
      detail: sportOk
        ? `Tävlingen är ${comp.sport} och ${dogName} tävlar i ${dog.sport}.`
        : `Tävlingen är ${comp.sport}, men ${dogName} är inställd på ${dog.sport}.`,
    },
    {
      key: "class",
      state: !sportOk ? "no" : result.unknownClasses ? "unknown" : result.matches ? "ok" : "no",
      label: "Klass",
      detail: !sportOk
        ? "Klasserna bedöms inte eftersom sporten skiljer sig."
        : result.unknownClasses
          ? "Arrangören har inte publicerat klasslistan ännu — kontrollera i inbjudan."
          : result.matches
            ? `${level} matchar ${result.matchedClasses.join(", ")}.`
            : `${level} finns inte bland klasserna: ${classes.join(", ")}.`,
    },
    {
      key: "size",
      state: xlNotice ? "unknown" : "ok",
      label: "Storlek",
      detail:
        dog.sport === "agility"
          ? `Storleksklass ${dog.size} (${withersLabel(dog.size, date)}) — ${jumpHeightLabel(dog.size, dog.agilityLevel, date)} i ${dog.agilityLevel.toLowerCase()}. ${xlNotice ?? "Kontrollera storlek och mätintyg inför start."}`
          : `Storleksklass ${dog.size} motsvarar hoopersstorlek ${hoopersSizeFor(dog.size)}. Svenska tävlingar tar emot alla storlekar.`,
    },
  ];

  const summary = !sportOk
    ? `Matchar inte — fel sport för ${dogName}.`
    : result.unknownClasses
      ? `Klasslista saknas — kan passa ${dogName}.`
      : result.matches
        ? `Matchar ${dogName}: ${result.matchedClasses.join(", ")}.`
        : `Matchar inte ${level}.`;

  return { ...result, reasons, summary };
}

// ── Matchstyrka: rangordning av hur väl en tävling passar hunden ───────────

export type MatchTier = "strong" | "likely" | "weak" | "none";

export interface MatchScore {
  /** 0–100 där 100 är en full träff på sport, klass och storlek. */
  score: number;
  tier: MatchTier;
  /** Kort etikett att visa på tävlingskortet. */
  label: string;
  /** En mening som förklarar rangordningen. */
  hint: string;
}

const TIER_LABEL: Record<MatchTier, string> = {
  strong: "Bra match",
  likely: "Nästan",
  weak: "Svag match",
  none: "Ingen match",
};

/** Räknar ut hur väl en tävling matchar hunden, för sortering och etikett. */
export function matchScore(comp: UnifiedCompetition, dog: DogProfile): MatchScore {
  const level = dog.sport === "agility" ? dog.agilityLevel : dog.hoopersLevel;
  if (comp.sport !== dog.sport) {
    return {
      score: 0,
      tier: "none",
      label: TIER_LABEL.none,
      hint: `Tävlingen är ${comp.sport} — din profil tävlar i ${dog.sport}.`,
    };
  }

  const result = matchCompetition(comp, dog);
  // Sport 40 p, klass upp till 45 p, storlek 15 p. XL 2027 kräver kontroll.
  const xlNotice = xlProfileNotice(dog, competitionRuleDate(comp));
  const classPoints = result.unknownClasses ? 15 : result.matchedClasses.length > 0 ? 45 : 0;
  const score = xlNotice ? 40 + Math.min(classPoints, 44) : 40 + classPoints + 15;
  const tier: MatchTier = score >= 85 ? "strong" : score >= 65 ? "likely" : "weak";

  const hint = result.unknownClasses
    ? "Klasslistan är inte publicerad ännu — kan mycket väl passa."
    : result.matchedClasses.length > 0
      ? `${level} finns i tävlingen (${result.matchedClasses.join(", ")}).`
      : `${level} saknas bland klasserna.`;

  return { score, tier, label: TIER_LABEL[tier], hint: xlNotice ? `${hint} Kontrollera XL-storleken med SAgiK/Agida före start.` : hint };
}

/** Sorterar tävlingar efter matchstyrka, med datum som andrahandsordning. */
export function sortByMatchScore<T extends UnifiedCompetition>(
  list: T[],
  dog: DogProfile,
): T[] {
  return [...list].sort((a, b) => {
    const diff = matchScore(b, dog).score - matchScore(a, dog).score;
    if (diff !== 0) return diff;
    return (a.dateStart ?? "").localeCompare(b.dateStart ?? "");
  });
}
