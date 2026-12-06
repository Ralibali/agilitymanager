import { identityText, SHOK_URL, type HoopersImport } from "./competition-parsers.ts";

export type ExistingHoopersIdentity = {
  competition_id: string;
  competition_name: string | null;
  date: string | null;
  location: string | null;
  organizer: string | null;
  source_url: string | null;
  source_active?: boolean;
};

const nameKey = (name: string | null) => identityText((name ?? "").replace(/^Hooperstävling\s+/i, ""));
const locationKey = (location: string | null) => identityText((location ?? "")
  .replace(/^(?:måndag|tisdag|onsdag|torsdag|fredag|lördag|söndag)\s+/i, ""));

function matchScore(entry: HoopersImport, existing: ExistingHoopersIdentity): number {
  if (existing.source_url !== SHOK_URL || existing.date !== entry.date) return 0;
  if (entry.competition_id === existing.competition_id) return 1000;
  const name = nameKey(entry.competition_name);
  const oldName = nameKey(existing.competition_name);
  const location = locationKey(entry.location);
  const oldLocation = locationKey(existing.location);
  const sameLocation = Boolean(location) && location === oldLocation;
  const organizer = identityText(entry.organizer);
  const sameOrganizer = Boolean(organizer) && organizer !== "shok" && identityText(existing.organizer) === organizer;
  const brokenOldLocation = !oldLocation || (name !== location && oldLocation === name);
  // Recurring names such as "Trettondagsracet" are not globally unique. A name
  // match also needs location or organizer evidence before reusing a saved ID.
  if (name && name !== location && name === oldName && (sameLocation || (brokenOldLocation && sameOrganizer))) {
    return identityText(existing.competition_name) === identityText(entry.competition_name) ? 110 : 100;
  }
  // The old text parser put the event name in the location column.
  if (name && name !== location && name === oldLocation && sameOrganizer) return 80;
  if (sameLocation && sameOrganizer) return 60;
  return 0;
}

/** Preserve saved IDs only when a legacy row can belong to exactly one event. */
export function reconcileHoopers(
  entries: HoopersImport[], existing: ExistingHoopersIdentity[],
): Array<HoopersImport & { alias_ids: string[] }> {
  const matches = new Map<string, { index: number; score: number }>();
  for (const old of existing) {
    const candidates = entries.map((entry, index) => ({ index, score: matchScore(entry, old) })).filter(item => item.score > 0);
    const highest = Math.max(0, ...candidates.map(item => item.score));
    const strongest = candidates.filter(item => item.score === highest);
    if (strongest.length === 1 && (highest >= 80 || candidates.length === 1)) {
      matches.set(old.competition_id, strongest[0]);
    }
  }
  return entries.map((entry, index) => {
    const candidates = existing.filter(old => matches.get(old.competition_id)?.index === index)
      .sort((a, b) => {
        const scoreA = matches.get(a.competition_id)!.score, scoreB = matches.get(b.competition_id)!.score;
        if (scoreA === 1000 || scoreB === 1000) return scoreB - scoreA;
        return Number(b.source_active !== false) - Number(a.source_active !== false)
          || scoreB - scoreA || a.competition_id.localeCompare(b.competition_id, "sv");
      });
    const competition_id = candidates[0]?.competition_id ?? entry.competition_id;
    return { ...entry, competition_id, alias_ids: candidates.filter(old => old.competition_id !== competition_id).map(old => old.competition_id) };
  });
}
